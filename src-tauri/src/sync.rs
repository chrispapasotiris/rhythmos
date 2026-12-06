//! LAN sync (S1) — local-only peer transfer. NO internet, NO cloud.
//!
//! Threat model: the LAN peer is UNTRUSTED input. Everything it sends is
//! size-capped, schema-checked and decrypted/validated here in native code
//! before the webview ever sees it. The pairing token is a credential, never
//! a key: payload keys derive via PBKDF2(token, salt, 150k) + AES-256-GCM.
//! Listener binds an ephemeral port on the LAN interface (RFC1918 only),
//! single-use token, 10-minute expiry. No secrets are ever logged.

use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use rand::RngCore;
use serde::Serialize;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream, UdpSocket};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

const PREFIX: &str = "RHYTHMOSLINK1.";
const MAX_BODY: usize = 8 * 1024 * 1024; // encrypted request body cap
const MAX_PLAIN: usize = 32 * 1024 * 1024; // decrypted payload cap
const MAX_HEADERS: usize = 8 * 1024;
const TTL_SECS: u64 = 600;
const DISCOVERY_PORT: u16 = 43211;

/// Temporary 8-char code shown next to the QR (same derivation in the UI).
pub fn code_of(token: &str) -> String {
    let s: String = token
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect();
    s.to_uppercase().chars().take(8).collect()
}
const PBKDF2_ROUNDS: u32 = 150_000;

struct Host {
    // kept purely so that host stop/close drops the socket (RAII); never read
    _listener: TcpListener,
    token: String,
    state: String,
    expires: Instant,
    used: bool,
}

static HOST: Mutex<Option<Host>> = Mutex::new(None);
static INCOMING: Mutex<Option<String>> = Mutex::new(None);

#[derive(Serialize)]
pub struct HostInfo {
    pub url: String,
    pub token: String,
    pub expires: u64,
    pub envelope: String,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn is_rfc1918(ip: &str) -> bool {
    let o: Vec<u32> = ip.split('.').filter_map(|x| x.parse().ok()).collect();
    if o.len() != 4 || o.iter().any(|&x| x > 255) {
        return false;
    }
    o[0] == 10 || (o[0] == 172 && (16..=31).contains(&o[1])) || (o[0] == 192 && o[1] == 168)
}

/// LAN address without sending any packet (UDP "connect" only picks a route).
fn lan_ip() -> Result<String, String> {
    let s = UdpSocket::bind("0.0.0.0:0").map_err(|e| format!("bind: {e}"))?;
    s.connect("8.8.8.8:80").map_err(|e| format!("route: {e}"))?;
    let ip = s
        .local_addr()
        .map_err(|e| format!("addr: {e}"))?
        .ip()
        .to_string();
    if !is_rfc1918(&ip) {
        return Err("Το δίκτυο δεν είναι τοπικό (RFC1918). Άλλαξε ρόλο ή δίκτυο.".into());
    }
    Ok(ip)
}

fn derive_key(token: &str, salt: &[u8]) -> [u8; 32] {
    let mut k = [0u8; 32];
    pbkdf2::pbkdf2_hmac::<sha2::Sha256>(token.as_bytes(), salt, PBKDF2_ROUNDS, &mut k);
    k
}

fn seal(key: &[u8; 32], plain: &[u8]) -> Result<(Vec<u8>, Vec<u8>), String> {
    let mut n = vec![0u8; 12];
    rand::thread_rng().fill_bytes(&mut n);
    let cipher = Aes256Gcm::new(key.into());
    let ct = cipher
        .encrypt(Nonce::from_slice(&n), plain)
        .map_err(|_| "seal failed".to_string())?;
    Ok((n, ct))
}

fn open(key: &[u8; 32], nonce: &[u8], ct: &[u8]) -> Result<Vec<u8>, String> {
    if nonce.len() != 12 {
        return Err("bad nonce".into());
    }
    if ct.len() > MAX_PLAIN + 16 {
        return Err("oversize".into());
    }
    let cipher = Aes256Gcm::new(key.into());
    cipher
        .decrypt(Nonce::from_slice(nonce), ct)
        .map_err(|_| "decrypt failed".to_string())
}

fn b64d(s: &str) -> Result<Vec<u8>, String> {
    STANDARD.decode(s).map_err(|_| "bad base64".to_string())
}

fn http_reply(stream: &mut TcpStream, status: &str, body: &str) {
    let _ = stream.set_write_timeout(Some(Duration::from_secs(10)));
    let _ = write!(
        stream,
        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.flush();
}

fn read_request(stream: &mut TcpStream) -> Result<(String, Vec<u8>), (String, String)> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));
    let mut buf: Vec<u8> = Vec::new();
    let mut chunk = [0u8; 4096];
    let header_end;
    loop {
        if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
            header_end = pos + 4;
            break;
        }
        if buf.len() > MAX_HEADERS {
            return Err((
                "431 Request Header Fields Too Large".into(),
                "{\"error\":\"headers\"}".into(),
            ));
        }
        match stream.read(&mut chunk) {
            Ok(0) => return Err(("400 Bad Request".into(), "{\"error\":\"eof\"}".into())),
            Ok(n) => buf.extend_from_slice(&chunk[..n]),
            Err(_) => return Err(("400 Bad Request".into(), "{\"error\":\"read\"}".into())),
        }
    }
    let head = String::from_utf8_lossy(&buf[..header_end]).to_string();
    let mut lines = head.split("\r\n");
    let request_line = lines.next().unwrap_or("").to_string();
    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let path = parts.next().unwrap_or("").to_string();
    if method != "POST" {
        return Err((
            "405 Method Not Allowed".into(),
            "{\"error\":\"method\"}".into(),
        ));
    }
    let mut len: Option<usize> = None;
    for l in lines {
        if let Some((k, v)) = l.split_once(':') {
            if k.trim().eq_ignore_ascii_case("content-length") {
                len = v.trim().parse().ok();
            }
        }
    }
    let len = len.ok_or_else(|| {
        (
            "411 Length Required".into(),
            "{\"error\":\"length\"}".to_string(),
        )
    })?;
    if len > MAX_BODY {
        return Err((
            "413 Payload Too Large".into(),
            "{\"error\":\"oversize\"}".into(),
        ));
    }
    let mut body = buf[header_end..].to_vec();
    while body.len() < len {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => body.extend_from_slice(&chunk[..n]),
            Err(_) => break,
        }
        if body.len() > MAX_BODY {
            return Err((
                "413 Payload Too Large".into(),
                "{\"error\":\"oversize\"}".into(),
            ));
        }
    }
    if body.len() != len {
        return Err(("400 Bad Request".into(), "{\"error\":\"body\"}".into()));
    }
    Ok((path, body))
}

fn serve_one(mut stream: TcpStream) {
    let (token, state) = {
        let g = HOST.lock().unwrap();
        match g.as_ref() {
            Some(h) if !h.used && h.expires > Instant::now() => (h.token.clone(), h.state.clone()),
            _ => {
                http_reply(&mut stream, "410 Gone", "{\"error\":\"expired-or-used\"}");
                return;
            }
        }
    };
    let (path, body) = match read_request(&mut stream) {
        Ok(v) => v,
        Err((status, msg)) => {
            http_reply(&mut stream, &status, &msg);
            return;
        }
    };
    if path != format!("/sync/{token}") {
        http_reply(&mut stream, "403 Forbidden", "{\"error\":\"token\"}");
        return;
    }
    let v: serde_json::Value = match serde_json::from_slice(&body) {
        Ok(v) => v,
        Err(_) => {
            http_reply(&mut stream, "400 Bad Request", "{\"error\":\"json\"}");
            return;
        }
    };
    let (salt, nonce, ct) = match (
        v.get("salt").and_then(|x| x.as_str()).map(b64d),
        v.get("nonce").and_then(|x| x.as_str()).map(b64d),
        v.get("ct").and_then(|x| x.as_str()).map(b64d),
    ) {
        (Some(Ok(s)), Some(Ok(n)), Some(Ok(c))) => (s, n, c),
        _ => {
            http_reply(&mut stream, "400 Bad Request", "{\"error\":\"envelope\"}");
            return;
        }
    };
    if salt.len() < 16 || salt.len() > 64 {
        http_reply(&mut stream, "400 Bad Request", "{\"error\":\"salt\"}");
        return;
    }
    let key = derive_key(&token, &salt);
    let plain = match open(&key, &nonce, &ct) {
        Ok(p) => p,
        Err(_) => {
            http_reply(&mut stream, "400 Bad Request", "{\"error\":\"decrypt\"}");
            return;
        }
    };
    let incoming = match String::from_utf8(plain) {
        Ok(s) => s,
        Err(_) => {
            http_reply(&mut stream, "400 Bad Request", "{\"error\":\"utf8\"}");
            return;
        }
    };
    if serde_json::from_str::<serde_json::Value>(&incoming).is_err() {
        http_reply(&mut stream, "400 Bad Request", "{\"error\":\"state-json\"}");
        return;
    }
    let reply_plain = if incoming == state {
        "{\"IDENTICAL\":true}".to_string()
    } else {
        serde_json::json!({ "state": serde_json::from_str::<serde_json::Value>(&state).unwrap() })
            .to_string()
    };
    let (n2, ct2) = match seal(&key, reply_plain.as_bytes()) {
        Ok(v) => v,
        Err(_) => {
            http_reply(
                &mut stream,
                "500 Internal Server Error",
                "{\"error\":\"seal\"}",
            );
            return;
        }
    };
    let reply = serde_json::json!({
        "nonce": STANDARD.encode(n2),
        "ct": STANDARD.encode(ct2),
    })
    .to_string();
    http_reply(&mut stream, "200 OK", &reply);
    *INCOMING.lock().unwrap() = Some(incoming);
    if let Some(h) = HOST.lock().unwrap().as_mut() {
        h.used = true; // single-use: token dies after one successful exchange
    }
}

#[tauri::command]
pub fn sync_host_start(state_json: String) -> Result<HostInfo, String> {
    if state_json.len() > MAX_BODY {
        return Err("Το state ξεπερνά το όριο των 8 MB.".into());
    }
    serde_json::from_str::<serde_json::Value>(&state_json)
        .map_err(|_| "Μη έγκυρο state JSON.".to_string())?;
    let ip = lan_ip()?;
    let listener = TcpListener::bind(("0.0.0.0", 0)).map_err(|e| format!("bind: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("addr: {e}"))?
        .port();
    let mut tb = [0u8; 24];
    rand::thread_rng().fill_bytes(&mut tb);
    let token = URL_SAFE_NO_PAD.encode(tb);
    let expires = now_ms() + TTL_SECS * 1000;
    let envelope = format!(
        "{PREFIX}{}",
        URL_SAFE_NO_PAD
            .encode(serde_json::json!({"v":1,"h":ip,"p":port,"t":token,"e":expires}).to_string())
    );
    let worker = listener.try_clone().map_err(|e| format!("clone: {e}"))?;
    {
        let mut g = HOST.lock().unwrap();
        *g = Some(Host {
            _listener: listener,
            token: token.clone(),
            state: state_json,
            expires: Instant::now() + Duration::from_secs(TTL_SECS),
            used: false,
        });
    }
    std::thread::spawn(move || {
        let _ = worker.set_nonblocking(true);
        loop {
            {
                let g = HOST.lock().unwrap();
                match g.as_ref() {
                    Some(h) if !h.used && h.expires > Instant::now() => {}
                    _ => break,
                }
            }
            match worker.accept() {
                Ok((stream, peer)) => {
                    // brief: source host must be RFC1918 (local-only service)
                    if !is_rfc1918(&peer.ip().to_string()) {
                        let mut s = stream;
                        http_reply(&mut s, "403 Forbidden", "{\"error\":\"non-local-peer\"}");
                        continue;
                    }
                    serve_one(stream);
                    break; // single-use listener
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(50));
                }
                Err(_) => break,
            }
        }
    });
    // LAN discovery (UDP, local-only): replies to the temporary 8-char code so
    // the other device can connect without scanning the QR. QR path unaffected
    // if the port is unavailable.
    let udp_env = envelope.clone();
    let udp_token = token.clone();
    std::thread::spawn(move || {
        let sock = match std::net::UdpSocket::bind(("0.0.0.0", DISCOVERY_PORT)) {
            Ok(s) => s,
            Err(_) => return,
        };
        let _ = sock.set_read_timeout(Some(Duration::from_millis(400)));
        let mut buf = [0u8; 512];
        loop {
            {
                let g = HOST.lock().unwrap();
                match g.as_ref() {
                    Some(h) if h.token == udp_token && !h.used && h.expires > Instant::now() => {}
                    _ => break,
                }
            }
            let (n, peer) = match sock.recv_from(&mut buf) {
                Ok(x) => x,
                Err(_) => continue,
            };
            if !is_rfc1918(&peer.ip().to_string()) {
                continue;
            }
            let msg = match std::str::from_utf8(&buf[..n]) {
                Ok(s) => s,
                Err(_) => continue,
            };
            let v: serde_json::Value = match serde_json::from_str(msg) {
                Ok(v) => v,
                Err(_) => continue,
            };
            if v.get("c").and_then(|x| x.as_str()) != Some(code_of(&udp_token).as_str()) {
                continue;
            }
            let _ = sock.send_to(udp_env.as_bytes(), peer);
        }
    });
    Ok(HostInfo {
        url: format!("http://{ip}:{port}/sync/{token}"),
        token,
        expires,
        envelope,
    })
}

#[tauri::command]
pub fn sync_host_take() -> Result<Option<String>, String> {
    Ok(INCOMING.lock().unwrap().take())
}

#[tauri::command]
pub fn sync_host_stop() -> Result<(), String> {
    *HOST.lock().unwrap() = None;
    *INCOMING.lock().unwrap() = None;
    Ok(())
}

fn parse_envelope(env: &str) -> Result<(String, u16, String), String> {
    if !env.starts_with(PREFIX) || env.len() > 2048 {
        return Err("Μη έγκυρο QR envelope.".into());
    }
    let raw = URL_SAFE_NO_PAD
        .decode(&env[PREFIX.len()..])
        .map_err(|_| "Μη έγκυρο QR envelope.".to_string())?;
    let v: serde_json::Value =
        serde_json::from_slice(&raw).map_err(|_| "Μη έγκυρο QR envelope.".to_string())?;
    if v.get("v").and_then(|x| x.as_u64()) != Some(1) {
        return Err("Ασυμβίβαστη έκδοση sync.".into());
    }
    let h = v
        .get("h")
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();
    if !is_rfc1918(&h) {
        return Err("Μη τοπική διεύθυνση — απορρίφθηκε.".into());
    }
    let p = v.get("p").and_then(|x| x.as_u64()).unwrap_or(0);
    if !(1024..=65535).contains(&p) {
        return Err("Μη έγκυρη θύρα.".into());
    }
    let t = v
        .get("t")
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();
    if t.len() < 32
        || t.len() > 128
        || !t
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
    {
        return Err("Μη έγκυρο token.".into());
    }
    let e = v.get("e").and_then(|x| x.as_u64()).unwrap_or(0);
    let now = now_ms();
    if e <= now || e.saturating_sub(now) > TTL_SECS * 1000 + 5000 {
        return Err("Το QR έληξε — ζήτησε νέο από την άλλη συσκευή.".into());
    }
    Ok((h, p as u16, t))
}

#[tauri::command]
pub fn sync_client_push(envelope: String, state_json: String) -> Result<String, String> {
    let (h, p, t) = parse_envelope(&envelope)?;
    if state_json.len() > MAX_BODY {
        return Err("Το state ξεπερνά το όριο των 8 MB.".into());
    }
    serde_json::from_str::<serde_json::Value>(&state_json)
        .map_err(|_| "Μη έγκυρο state JSON.".to_string())?;
    let mut salt = [0u8; 16];
    rand::thread_rng().fill_bytes(&mut salt);
    let key = derive_key(&t, &salt);
    let (nonce, ct) = seal(&key, state_json.as_bytes())?;
    let body = serde_json::json!({
        "salt": STANDARD.encode(salt),
        "nonce": STANDARD.encode(nonce),
        "ct": STANDARD.encode(ct),
    })
    .to_string();
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| format!("client: {e}"))?;
    let resp = client
        .post(format!("http://{h}:{p}/sync/{t}"))
        .header("Content-Type", "application/json")
        .body(body)
        .send()
        .map_err(|e| format!("Σύνδεση απέτυχε ({e}). Αν μπλοκάρει firewall, άλλαξε ρόλο."))?;
    if !resp.status().is_success() {
        return Err(format!(
            "Ο peer απάντησε HTTP {} — δοκίμασε νέο QR.",
            resp.status().as_u16()
        ));
    }
    let txt = resp.text().map_err(|e| format!("read: {e}"))?;
    if txt.len() > MAX_BODY {
        return Err("oversize".into());
    }
    let v: serde_json::Value =
        serde_json::from_str(&txt).map_err(|_| "Μη έγκυρη απόκριση peer.".to_string())?;
    let nonce = b64d(v.get("nonce").and_then(|x| x.as_str()).unwrap_or(""))?;
    let ct = b64d(v.get("ct").and_then(|x| x.as_str()).unwrap_or(""))?;
    let plain = open(&key, &nonce, &ct)?;
    String::from_utf8(plain).map_err(|_| "Μη έγκυρη απόκριση peer.".to_string())
}

/// Resolve a typed temporary code to a pairing envelope via LAN UDP broadcast.
/// LAN-only: replies from non-RFC1918 peers are ignored, and the envelope's
/// host IP must equal the UDP source IP (binds reply to sender).
#[tauri::command]
pub fn sync_resolve_code(code: String) -> Result<String, String> {
    let norm: String = code
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect::<String>()
        .to_uppercase();
    if norm.len() != 8 {
        return Err("Ο κωδικός πρέπει να είναι 8 χαρακτήρες (π.χ. CXX2-BD9N).".into());
    }
    let sock = std::net::UdpSocket::bind(("0.0.0.0", 0)).map_err(|e| format!("udp: {e}"))?;
    sock.set_broadcast(true)
        .map_err(|e| format!("broadcast: {e}"))?;
    let _ = sock.set_read_timeout(Some(Duration::from_millis(2500)));
    let req = serde_json::json!({ "c": norm }).to_string();
    sock.send_to(req.as_bytes(), ("255.255.255.255", DISCOVERY_PORT))
        .map_err(|e| format!("send: {e}"))?;
    let deadline = Instant::now() + Duration::from_millis(2600);
    let mut buf = [0u8; 4096];
    while Instant::now() < deadline {
        let (n, peer) = match sock.recv_from(&mut buf) {
            Ok(x) => x,
            Err(_) => break,
        };
        if !is_rfc1918(&peer.ip().to_string()) {
            continue;
        }
        let txt = match std::str::from_utf8(&buf[..n]) {
            Ok(s) => s.to_string(),
            Err(_) => continue,
        };
        if !txt.starts_with(PREFIX) {
            continue;
        }
        let raw = URL_SAFE_NO_PAD
            .decode(&txt[PREFIX.len()..])
            .map_err(|_| "μη έγκυρο envelope".to_string())?;
        let v: serde_json::Value =
            serde_json::from_slice(&raw).map_err(|_| "μη έγκυρο envelope".to_string())?;
        let h = v.get("h").and_then(|x| x.as_str()).unwrap_or("");
        let hip = h.rsplit_once(':').map(|(a, _)| a).unwrap_or(h);
        if hip != peer.ip().to_string() {
            continue;
        }
        return Ok(txt);
    }
    Err(
        "Δεν βρέθηκε συσκευή με αυτόν τον κωδικό στο LAN. Έλεγξε ίδιο Wi‑Fi ή σκάναρε το QR."
            .into(),
    )
}
