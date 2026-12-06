# LAN Sync — protocol & platform notes (S1/S2)

Local-only device-to-device sync. **No internet, no cloud, no accounts.**
The LAN peer is treated as untrusted input; all validation/crypto happens in
native Rust (`src-tauri/src/sync.rs`) before the webview sees anything.

## Wire protocol
- Pairing QR payload: `RHYTHMOSLINK1.<base64url(JSON {v:1,h,p,t,e})>`
  - `h`: host LAN IPv4, **RFC1918 only** (10/8, 172.16/12, 192.168/16), enforced both sides.
  - `p`: ephemeral port (1024–65535) bound by the Rust listener on `0.0.0.0`.
  - `t`: single-use high-entropy token (24 random bytes, base64url, 32 chars).
  - `e`: expiry ms, TTL 10 min; expired QR rejected on parse and on serve.
- Transfer: `POST /sync/<token>` with JSON `{salt, nonce, ct}` (base64 std).
  - Key = PBKDF2-HMAC-SHA256(token, salt(16B), 150 000 rounds, 32B).
    The token is a *pairing credential*, never the key itself.
  - Payload = AES-256-GCM (12B nonce). Caps: ≤8 MB request body, ≤32 MB decrypted.
  - Response: sealed `{nonce, ct}` containing `{"identical":true}` when the peer
    state is byte-identical, else `{"state": <host state>}`.
  - Single-use: token + listener die after one successful exchange; host also
    stores the incoming state (`sync_host_take`) so **both sides merge**.
- Merge (JS, `ui/js/48-sync-core.js`): record-level newest-wins by `updatedAt`,
  tombstones (`deleted{id:ts}`) survive and suppress resurrection unless a
  newer edit exists; logs union-deduped (append-only); dailyPlans per-key
  newest; settings/pomodoro/monthly taken from newer `metaUpdatedAt`;
  **active running session never blind-merged** (local wins).
  Migration stamps `updatedAt` lazily via shadow-diff on every `saveState`.

## Deliberate deviation from the Orbit brief
The QR carries **only the pairing envelope** (~150 chars → one QR, ECC H with
M fallback, quiet zone 4, rendered ≥320 px). The payload travels encrypted
over the LAN POST, never inside QR images — therefore QR chunking /
pause/next / reassembly-timeout machinery is unnecessary and omitted.
jsQR runs with `attemptBoth` at ~10 fps; torch toggle and photo-file fallback
included; focus distance hint 30–90 cm.

## Roles & fallbacks
Both roles (show QR / scan QR) on every native platform. Browser builds cannot
host (no native listener) — the UI says so and offers role swap. Firewall /
AP-isolation / guest-network failures surface a Greek message suggesting
«άλλαξε ρόλο» or another network. Hotspot works if clients are not isolated.

## Platform configuration (apply when generating mobile builds)
Android `AndroidManifest.xml`:
```xml
<uses-permission android:name="android.permission.INTERNET"/>
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE"/>
<uses-permission android:name="android.permission.WAKE_LOCK"/>
<application android:usesCleartextTraffic="true" ...>
```
(cleartext is acceptable here ONLY because traffic is LAN-http to RFC1918
hosts validated in Rust; alternatively a network-security-config pinning
10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16.) Doze/screen-off: keep the screen
on during an active transfer; if the OS sleeps the radio, retry with a new QR.
iOS `Info.plist`:
```xml
<key>NSLocalNetworkUsageDescription</key>
<string>Συγχρονισμός με άλλη συσκευή στο ίδιο τοπικό δίκτυο.</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
```

## Testing matrix
Automated (node, `tests/ui/run.mjs` §7): newest-wins, tombstone suppression,
resurrection-after-tombstone, logs union/dedupe, identical-idempotence,
envelope roundtrip, public-IP reject, expired reject, bad-token reject,
garbage/oversize reject, migration stamping.
Manual two-device checklist (same Wi‑Fi): host→scan both directions;
identical-data toast; expired QR; reused QR (second scan must fail);
oversize state; non-RFC1918 network; camera permission denial → photo
fallback / role swap; AP-isolation & hotspot behaviour; verify no token or
payload appears in logs (Rust module prints nothing).
