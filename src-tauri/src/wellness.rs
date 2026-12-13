//! Wellness companion hub (AX) — the desktop owns the camera engine; phones
//! are thin remotes. LAN-only (RFC1918 peers), 8-char code auth with per-IP
//! rate limiting, numbers-only payloads (never frames, never landmarks).
//! Discovery: UDP 43212 request/reply, no secrets on the wire.

use crate::sync::{code_of, http_reply, is_rfc1918, lan_ip, read_request};
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use rand::RngCore;
use serde::Serialize;
use std::collections::{HashMap, VecDeque};
use std::net::{TcpListener, TcpStream, UdpSocket};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

const SESSION_TTL_SECS: u64 = 12 * 3600;
const MAX_CMD: usize = 4096;
const MAX_PUBLISH: usize = 64 * 1024;
const EVENT_CAP: usize = 200;
const DISCOVERY_PORT: u16 = 43212;
const PREFIX: &str = "RHYTHMOSWELL1.";
const FAILS_PER_MIN: u32 = 10;

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn host_name() -> String {
    std::env::var("HOSTNAME")
        .or_else(|_| std::env::var("COMPUTERNAME"))
        .unwrap_or_else(|_| "Υπολογιστής".into())
}

struct Hub {
    token: String,
    code: String,
    ip: String,
    port: u16,
    expires: Instant,
    seq: u64,
    state: serde_json::Value,
    events: VecDeque<serde_json::Value>,
    cmds: VecDeque<serde_json::Value>,
    fails: HashMap<String, (u32, Instant)>,
    seen: u64,
    stop: Arc<AtomicBool>,
}

static HUB: Mutex<Option<Hub>> = Mutex::new(None);

#[derive(Serialize)]
pub struct WellnessHostInfo {
    pub url: String,
    pub code: String,
    pub token: String,
    pub envelope: String,
    pub expires: u64,
    pub ip: String,
    pub port: u16,
    pub name: String,
    pub seen: u64,
    pub connected: bool,
}

fn info_of(h: &Hub) -> WellnessHostInfo {
    let exp_ms = now_ms()
        + h.expires
            .saturating_duration_since(Instant::now())
            .as_millis() as u64;
    let env = serde_json::json!({"v":1,"h":format!("{}:{}",h.ip,h.port),"c":h.code,"e":exp_ms});
    WellnessHostInfo {
        url: format!("http://{}:{}", h.ip, h.port),
        code: h.code.clone(),
        token: h.token.clone(),
        envelope: format!("{PREFIX}{}", URL_SAFE_NO_PAD.encode(env.to_string())),
        expires: exp_ms,
        ip: h.ip.clone(),
        port: h.port,
        name: host_name(),
        seen: h.seen,
        connected: h.seen > 0 && now_ms().saturating_sub(h.seen) < 15_000,
    }
}

fn query_of(path: &str, key: &str) -> String {
    let q = path.split_once('?').map(|(_, q)| q).unwrap_or("");
    for pair in q.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == key {
                return v.to_string();
            }
        }
    }
    String::new()
}

fn norm_code(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect::<String>()
        .to_uppercase()
}

/// Returns (code_ok, rate_limited). Updates fail counters on mismatch.
fn auth(h: &mut Hub, peer: &str, code: &str) -> (bool, bool) {
    let entry = h
        .fails
        .entry(peer.to_string())
        .or_insert((0, Instant::now()));
    if entry.1.elapsed() > Duration::from_secs(60) {
        *entry = (0, Instant::now());
    }
    if entry.0 >= FAILS_PER_MIN {
        return (false, true);
    }
    if norm_code(code) == h.code {
        h.fails.remove(peer);
        return (true, false);
    }
    entry.0 += 1;
    (false, false)
}

fn serve(mut stream: TcpStream) {
    let peer = match stream.peer_addr() {
        Ok(a) => a.ip().to_string(),
        Err(_) => return,
    };
    if !is_rfc1918(&peer) {
        http_reply(&mut stream, "403 Forbidden", "{\"error\":\"non-local\"}");
        return;
    }
    let (path, body) = match read_request(&mut stream) {
        Ok(v) => v,
        Err((status, msg)) => {
            http_reply(&mut stream, &status, &msg);
            return;
        }
    };
    let route = path.split('?').next().unwrap_or("");
    let mut g = match HUB.lock() {
        Ok(g) => g,
        Err(_) => return,
    };
    let h = match g.as_mut() {
        Some(h) if h.expires > Instant::now() => h,
        _ => {
            http_reply(&mut stream, "410 Gone", "{\"error\":\"no-session\"}");
            return;
        }
    };
    let (ok, limited) = auth(h, &peer, &query_of(&path, "c"));
    if limited {
        http_reply(&mut stream, "429 Too Many Requests", "{\"error\":\"rate\"}");
        return;
    }
    if !ok {
        http_reply(&mut stream, "403 Forbidden", "{\"error\":\"code\"}");
        return;
    }
    h.seen = now_ms();
    match route {
        "/wellness/ping" => {
            let reply =
                serde_json::json!({"ok":true,"app":"rhythmos-wellness","v":1,"name":host_name()});
            http_reply(&mut stream, "200 OK", &reply.to_string());
        }
        "/wellness/state" => {
            let since: u64 = query_of(&path, "since").parse().unwrap_or(0);
            let evs: Vec<serde_json::Value> = h
                .events
                .iter()
                .filter(|e| e.get("seq").and_then(|s| s.as_u64()).unwrap_or(0) > since)
                .cloned()
                .collect();
            let reply = serde_json::json!({"v":1,"seq":h.seq,"state":h.state,"events":evs,"name":host_name()});
            http_reply(&mut stream, "200 OK", &reply.to_string());
        }
        "/wellness/cmd" => {
            if body.len() > MAX_CMD {
                http_reply(
                    &mut stream,
                    "413 Payload Too Large",
                    "{\"error\":\"oversize\"}",
                );
                return;
            }
            match serde_json::from_slice::<serde_json::Value>(&body) {
                Ok(v) if v.is_object() => {
                    h.cmds.push_back(v);
                    let n = h.cmds.len();
                    http_reply(
                        &mut stream,
                        "200 OK",
                        &format!("{{\"ok\":true,\"queued\":{n}}}"),
                    );
                }
                _ => http_reply(&mut stream, "400 Bad Request", "{\"error\":\"json\"}"),
            }
        }
        _ => http_reply(&mut stream, "404 Not Found", "{\"error\":\"route\"}"),
    }
}

fn hub_thread(listener: TcpListener, stop: Arc<AtomicBool>) {
    let _ = listener.set_nonblocking(true);
    let udp = UdpSocket::bind(("0.0.0.0", DISCOVERY_PORT)).ok();
    if let Some(u) = udp.as_ref() {
        let _ = u.set_nonblocking(true);
    }
    let mut buf = [0u8; 512];
    while !stop.load(Ordering::Relaxed) {
        match listener.accept() {
            Ok((s, _)) => serve(s),
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {}
            Err(_) => break,
        }
        if let Some(u) = udp.as_ref() {
            if let Ok((n, from)) = u.recv_from(&mut buf) {
                let txt = String::from_utf8_lossy(&buf[..n]).to_string();
                if txt.contains("rhythmos-wellness-discover") && is_rfc1918(&from.ip().to_string())
                {
                    let g = HUB.lock().ok();
                    if let Some(Some(h)) = g.as_deref() {
                        let reply = serde_json::json!({"app":"rhythmos-wellness","h":h.ip,"p":h.port,"name":host_name()});
                        let _ = u.send_to(reply.to_string().as_bytes(), from);
                    }
                }
            }
        }
        std::thread::sleep(Duration::from_millis(80));
    }
}

#[tauri::command]
pub fn wellness_host_start() -> Result<WellnessHostInfo, String> {
    let mut g = HUB.lock().map_err(|_| "lock".to_string())?;
    if let Some(h) = g.as_ref() {
        if h.expires > Instant::now() {
            return Ok(info_of(h));
        }
    }
    let ip = lan_ip()?;
    let listener = TcpListener::bind((ip.as_str(), 0)).map_err(|e| format!("bind: {e}"))?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let mut raw = [0u8; 24];
    rand::thread_rng().fill_bytes(&mut raw);
    let token = URL_SAFE_NO_PAD.encode(raw);
    let code = code_of(&token);
    let stop = Arc::new(AtomicBool::new(false));
    let stop2 = stop.clone();
    std::thread::spawn(move || hub_thread(listener, stop2));
    let h = Hub {
        token,
        code,
        ip,
        port,
        expires: Instant::now() + Duration::from_secs(SESSION_TTL_SECS),
        seq: 0,
        state: serde_json::json!({}),
        events: VecDeque::new(),
        cmds: VecDeque::new(),
        fails: HashMap::new(),
        seen: 0,
        stop,
    };
    let info = info_of(&h);
    *g = Some(h);
    Ok(info)
}

#[tauri::command]
pub fn wellness_host_stop() -> Result<(), String> {
    let mut g = HUB.lock().map_err(|_| "lock".to_string())?;
    if let Some(h) = g.as_ref() {
        h.stop.store(true, Ordering::Relaxed);
    }
    *g = None;
    Ok(())
}

#[tauri::command]
pub fn wellness_host_info() -> Option<WellnessHostInfo> {
    let g = HUB.lock().ok()?;
    let h = g.as_ref()?;
    if h.expires <= Instant::now() {
        return None;
    }
    Some(info_of(h))
}

#[tauri::command]
pub fn wellness_publish(json: String) -> Result<(), String> {
    if json.len() > MAX_PUBLISH {
        return Err("Το πακέτο ευεξίας είναι υπερβολικά μεγάλο.".into());
    }
    let v: serde_json::Value = serde_json::from_str(&json).map_err(|_| "json".to_string())?;
    let mut g = HUB.lock().map_err(|_| "lock".to_string())?;
    let h = g
        .as_mut()
        .ok_or("Δεν υπάρχει ενεργή συνεδρία ευεξίας στον υπολογιστή.")?;
    if let Some(st) = v.get("state") {
        h.state = st.clone();
    }
    if let Some(ev) = v.get("event") {
        h.seq += 1;
        let mut e = ev.clone();
        if let Some(o) = e.as_object_mut() {
            o.insert("seq".into(), serde_json::json!(h.seq));
        }
        h.events.push_back(e);
        while h.events.len() > EVENT_CAP {
            h.events.pop_front();
        }
    }
    Ok(())
}

#[tauri::command]
pub fn wellness_drain_cmds() -> Vec<String> {
    let mut g = match HUB.lock() {
        Ok(g) => g,
        Err(_) => return Vec::new(),
    };
    match g.as_mut() {
        Some(h) => h.cmds.drain(..).map(|v| v.to_string()).collect(),
        None => Vec::new(),
    }
}

#[derive(Serialize)]
pub struct Discovery {
    pub h: String,
    pub p: u16,
    pub name: String,
}

#[tauri::command]
pub fn wellness_remote_discover() -> Vec<Discovery> {
    let sock = match UdpSocket::bind(("0.0.0.0", 0)) {
        Ok(s) => s,
        Err(_) => return Vec::new(),
    };
    let _ = sock.set_broadcast(true);
    let _ = sock.set_read_timeout(Some(Duration::from_millis(300)));
    let _ = sock.send_to(
        b"{\"app\":\"rhythmos-wellness-discover\"}",
        ("255.255.255.255", DISCOVERY_PORT),
    );
    let deadline = Instant::now() + Duration::from_millis(2500);
    let mut out: Vec<Discovery> = Vec::new();
    let mut buf = [0u8; 512];
    while Instant::now() < deadline {
        let (n, from) = match sock.recv_from(&mut buf) {
            Ok(v) => v,
            Err(_) => continue,
        };
        if !is_rfc1918(&from.ip().to_string()) {
            continue;
        }
        let v: serde_json::Value = match serde_json::from_slice(&buf[..n]) {
            Ok(v) => v,
            Err(_) => continue,
        };
        if v.get("app").and_then(|x| x.as_str()) != Some("rhythmos-wellness") {
            continue;
        }
        let h = v
            .get("h")
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .to_string();
        let p = u16::try_from(v.get("p").and_then(|x| x.as_u64()).unwrap_or(0)).unwrap_or(0);
        if !is_rfc1918(&h) || p < 1024 {
            continue;
        }
        let name = v
            .get("name")
            .and_then(|x| x.as_str())
            .unwrap_or("Υπολογιστής")
            .to_string();
        if !out.iter().any(|d| d.h == h && d.p == p) {
            out.push(Discovery { h, p, name });
        }
    }
    out
}

fn valid_peer(h: &str, p: u16, c: &str) -> Result<String, String> {
    if !is_rfc1918(h) {
        return Err("Μόνο τοπικό δίκτυο (RFC1918) επιτρέπεται.".into());
    }
    if p < 1024 {
        return Err("Μη έγκυρη θύρα.".into());
    }
    let code = norm_code(c);
    if code.len() != 8 {
        return Err("Ο κωδικός σύνδεσης έχει 8 χαρακτήρες.".into());
    }
    Ok(code)
}

fn client() -> Result<reqwest::blocking::Client, String> {
    reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(4))
        .build()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn wellness_remote_poll(h: String, p: u16, c: String, since: u64) -> Result<String, String> {
    let code = valid_peer(&h, p, &c)?;
    let url = format!("http://{h}:{p}/wellness/state?c={code}&since={since}");
    let resp = client()?.get(&url).send().map_err(|_| {
        "Δεν απαντά ο υπολογιστής. Έλεγξε ότι είναι ανοιχτός και στο ίδιο δίκτυο.".to_string()
    })?;
    if !resp.status().is_success() {
        return Err(format!(
            "Ο υπολογιστής απάντησε {}.",
            resp.status().as_u16()
        ));
    }
    resp.text().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn wellness_remote_cmd(h: String, p: u16, c: String, json: String) -> Result<String, String> {
    let code = valid_peer(&h, p, &c)?;
    if json.len() > MAX_CMD {
        return Err("Η εντολή είναι υπερβολικά μεγάλη.".into());
    }
    let url = format!("http://{h}:{p}/wellness/cmd?c={code}");
    let resp = client()?
        .post(&url)
        .header("Content-Type", "application/json")
        .body(json)
        .send()
        .map_err(|_| "Δεν απαντά ο υπολογιστής.".to_string())?;
    if !resp.status().is_success() {
        return Err(format!(
            "Ο υπολογιστής απάντησε {}.",
            resp.status().as_u16()
        ));
    }
    resp.text().map_err(|e| e.to_string())
}
