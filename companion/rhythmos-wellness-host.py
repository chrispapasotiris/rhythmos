#!/usr/bin/env python3
"""Rhythmos wellness companion — standalone desktop host (NO Rhythmos needed).

Τρέχει στον υπολογιστή και κρατά την κάμερα/μηχανή ORTHO μέσα στον browser.
Το κινητό (Ρυθμός) συνδέεται μέσω LAN και βλέπει ΜΟΝΟ αριθμούς/γεγονότα.
Ίδιο συμβόλαιο με το ενσωματωμένο hub του Ρυθμού (wellness.rs):
  UDP 43212  discovery reply {h,p,name}
  GET  /wellness/state?c=&since=   -> {seq,name,state,events}
  POST /wellness/cmd?c=            -> ουρά εντολών για τη διεπαφή
  POST /wellness/event             -> γεγονότα/δείγματα από τη διεπαφή (localhost)
  GET  /wellness/drain             -> ουρά εντολών για τη διεπαφή (localhost)
  GET  /                           -> host.html (διεπαφή + κάμερα με άδεια browser)

Χρήση:  python3 companion/rhythmos-wellness-host.py [port]
Τυπώνει κωδικό 8 χαρακτήρων· τον βάζεις στο κινητό (μάτι → Σύνδεση).
Μένει headless: καμία διεπαφή/κάμερα μέχρι το μάτι να στείλει open-ui.
"""
import http.server
import json
import os
import pathlib
import secrets
import socket
import socketserver
import string
import sys
import threading
import time
import webbrowser

ROOT = pathlib.Path(__file__).resolve().parent.parent
UI = ROOT / "ui"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 43210
CODE = "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(8))
NAME = socket.gethostname() or "Υπολογιστής"

LOCK = threading.Lock()
SEQ = 0
STATE = {"cam": False, "run": False, "phase": "waiting", "posture": None, "bpm": None, "doseMin": 0}
EVENTS = []          # ring 200
CMDS = []            # queue for the interface
FAILS = {}           # ip -> [timestamps]
OPENED = False       # η διεπαφή ανοίγει ΜΟΝΟ με ρητή ενέργεια (μάτι / χειροκίνητο URL)


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


IP = lan_ip()


def rfc1918(ip):
    if ip.startswith("127."):
        return True
    if ip.startswith("10."):
        return True
    if ip.startswith("192.168."):
        return True
    if ip.startswith("172."):
        try:
            second = int(ip.split(".")[1])
            return 16 <= second <= 31
        except (IndexError, ValueError):
            return False
    return False


def norm(c):
    return "".join(ch for ch in (c or "") if ch.isalnum()).upper()


class Hub(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype="application/json; charset=utf-8"):
        raw = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _peer_ok(self):
        ip = self.client_address[0]
        if not rfc1918(ip):
            self._send(403, {"error": "lan-only"})
            return False
        now = time.time()
        fails = [t for t in FAILS.get(ip, []) if now - t < 60]
        FAILS[ip] = fails
        if len(fails) >= 10:
            self._send(429, {"error": "rate"})
            return False
        q = self.path.split("?", 1)[1] if "?" in self.path else ""
        params = dict(p.split("=", 1) for p in q.split("&") if "=" in p)
        if norm(params.get("c", "")) != CODE:
            FAILS.setdefault(ip, []).append(now)
            self._send(403, {"error": "forbidden"})
            return False
        return True

    def do_GET(self):
        global SEQ
        path = self.path.split("?", 1)[0]
        if path == "/wellness/state":
            if not self._peer_ok():
                return
            q = self.path.split("?", 1)[1] if "?" in self.path else ""
            params = dict(p.split("=", 1) for p in q.split("&") if "=" in p)
            since = int(params.get("since", "0") or 0)
            with LOCK:
                evs = [e for e in EVENTS if e["seq"] > since]
                out = {"seq": SEQ, "name": NAME, "state": STATE, "events": evs}
            self._send(200, out)
            return
        if path == "/wellness/drain":
            if not self.client_address[0].startswith("127."):
                self._send(403, {"error": "local-only"})
                return
            with LOCK:
                out = CMDS[:]
                CMDS.clear()
            self._send(200, out)
            return
        if path == "/" or path == "/host.html":
            self._send(200, (ROOT / "companion" / "host.html").read_bytes(), "text/html; charset=utf-8")
            return
        if path.startswith("/wellness/"):
            rel = path[len("/wellness/"):]
            f = (UI / "wellness" / rel).resolve()
            base = (UI / "wellness").resolve()
            if not str(f).startswith(str(base)) or not f.is_file():
                self._send(404, {"error": "not-found"})
                return
            ctype = {
                ".html": "text/html; charset=utf-8",
                ".js": "text/javascript; charset=utf-8",
                ".css": "text/css; charset=utf-8",
                ".wasm": "application/wasm",
                ".task": "application/octet-stream",
                ".png": "image/png",
                ".svg": "image/svg+xml",
            }.get(f.suffix, "application/octet-stream")
            self._send(200, f.read_bytes(), ctype)
            return
        self._send(404, {"error": "not-found"})

    def do_POST(self):
        global SEQ
        path = self.path.split("?", 1)[0]
        n = int(self.headers.get("Content-Length", "0") or 0)
        if n > 65536:
            self._send(413, {"error": "too-big"})
            return
        raw = self.rfile.read(n) if n else b"{}"
        try:
            v = json.loads(raw.decode("utf-8") or "{}")
        except ValueError:
            self._send(400, {"error": "bad-json"})
            return
        if path == "/wellness/cmd":
            if not self._peer_ok():
                return
            if v.get("cmd") == "open-ui":
                global OPENED
                if not OPENED:
                    OPENED = True
                    threading.Thread(target=lambda: webbrowser.open(f"http://127.0.0.1:{PORT}/"), daemon=True).start()
                else:
                    with LOCK:
                        CMDS.append({"cmd": "resume"})
            with LOCK:
                CMDS.append(v)
                if len(CMDS) > 64:
                    del CMDS[: len(CMDS) - 64]
            self._send(200, {"ok": True})
            return
        if path == "/wellness/event":
            if not self.client_address[0].startswith("127."):
                self._send(403, {"error": "local-only"})
                return
            with LOCK:
                if "state" in v and isinstance(v["state"], dict):
                    STATE.update(v["state"])
                if "event" in v and isinstance(v["event"], dict):
                    SEQ += 1
                    e = dict(v["event"])
                    e["seq"] = SEQ
                    e["ts"] = int(time.time() * 1000)
                    EVENTS.append(e)
                    if len(EVENTS) > 200:
                        del EVENTS[: len(EVENTS) - 200]
            self._send(200, {"ok": True})
            return
        self._send(404, {"error": "not-found"})


def discovery():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        s.bind(("0.0.0.0", 43212))
    except OSError:
        print("companion: UDP 43212 κατειλημμένο — τρέχει ήδη άλλος hub; η αναζήτηση θα βρει εκείνον.")
        return
    while True:
        try:
            data, addr = s.recvfrom(2048)
        except OSError:
            return
        if b"rhythmos-wellness-discover" not in data or not rfc1918(addr[0]):
            continue
        reply = json.dumps({"h": IP, "p": PORT, "name": NAME + " (companion)"}).encode("utf-8")
        try:
            s.sendto(reply, addr)
        except OSError:
            pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    import functools
    print=functools.partial(__builtins__["print"] if isinstance(__builtins__,dict) else __builtins__.print, flush=True)
    threading.Thread(target=discovery, daemon=True).start()
    srv = Server(("0.0.0.0", PORT), Hub)
    print("=" * 62)
    print("  RHYTHMOS WELLNESS COMPANION — standalone (χωρίς Ρυθμό)")
    print(f"  Διεπαφή:  http://127.0.0.1:{PORT}/   (κάμερα με άδεια browser)")
    print(f"  LAN:      http://{IP}:{PORT}/")
    print(f"  ΚΩΔΙΚΟΣ ΓΙΑ ΤΟ ΚΙΝΗΤΟ:  {CODE}")
    print("  Στο κινητό: γρανάζι → Ευεξία → μάτι → Σύνδεση & άνοιγμα.")
    print("  Headless: η διεπαφή/κάμερα ανοίγουν ΜΟΝΟ με το μάτι (ή δικό σου άνοιγμα του URL).")
    print("=" * 62)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\ncompanion: τερματισμός — οι grants του κινητού λήγουν με το κλείσιμο.")


if __name__ == "__main__":
    main()
