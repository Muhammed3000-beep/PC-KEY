#!/usr/bin/env python3
"""BOS local QR approval bridge. Serves the HTML UI and a short-lived LAN approval API."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import json, secrets, socket, time

ROOT = Path(__file__).resolve().parent
CONFIG = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
HOST = CONFIG.get("host", "0.0.0.0")
PORT = int(CONFIG.get("port", 8765))
TTL = int(CONFIG.get("session_ttl_seconds", 150))
SESSIONS = {}
UNLOCKED = False


def lan_ip():
    """Find the outbound LAN address without sending application data."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("192.0.2.1", 80))
        ip = sock.getsockname()[0]
        return ip if not ip.startswith("127.") else None
    except OSError:
        return None
    finally:
        sock.close()


class BOSHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):
        # Do not log query strings containing temporary session tokens.
        if self.path.startswith("/api/"):
            return
        super().log_message(fmt, *args)

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        global UNLOCKED
        parsed = urlparse(self.path)
        if parsed.path == "/index1.html" and not UNLOCKED:
            self.send_response(302)
            self.send_header("Location", "/index.html")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        if parsed.path == "/api/status":
            token = parse_qs(parsed.query).get("token", [""])[0]
            session = SESSIONS.get(token)
            if not session or session["expires"] < time.time():
                SESSIONS.pop(token, None)
                return self.send_json(200, {"state": "expired"})
            if session["approved"] and self.client_address[0] in ("127.0.0.1", "::1"):
                UNLOCKED = True
            return self.send_json(200, {"state": "approved" if session["approved"] else "pending"})
        if parsed.path.startswith("/api/"):
            return self.send_json(404, {"error": "not_found"})
        return super().do_GET()

    def do_POST(self):
        global UNLOCKED
        parsed = urlparse(self.path)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size > 4096:
                return self.send_json(413, {"error": "request_too_large"})
            raw = self.rfile.read(size)
            payload = json.loads(raw.decode("utf-8") or "{}")
        except (ValueError, UnicodeDecodeError, json.JSONDecodeError):
            return self.send_json(400, {"error": "invalid_json"})

        if parsed.path == "/api/lock":
            UNLOCKED = False
            SESSIONS.clear()
            return self.send_json(200, {"state": "locked"})

        if parsed.path == "/api/start":
            # A new session invalidates all older pending sessions.
            UNLOCKED = False
            SESSIONS.clear()
            token = secrets.token_urlsafe(32)
            SESSIONS[token] = {"approved": False, "expires": time.time() + TTL}
            ip = lan_ip()
            if not ip:
                return self.send_json(503, {"error": "lan_ip_unavailable", "message": "Bilgisayarın yerel ağ IP adresi bulunamadı. Wi-Fi bağlantısını kontrol et."})
            phone_url = f"http://{ip}:{PORT}/phone.html?token={token}"
            return self.send_json(200, {"token": token, "phoneUrl": phone_url, "expiresIn": TTL})

        if parsed.path == "/api/approve":
            token = str(payload.get("token", ""))
            session = SESSIONS.get(token)
            if not session or session["expires"] < time.time():
                SESSIONS.pop(token, None)
                return self.send_json(410, {"error": "expired", "message": "Bu QR kodun süresi dolmuş. Bilgisayardan yeni QR oluştur."})
            session["approved"] = True
            return self.send_json(200, {"state": "approved", "message": "BOS girişi onaylandı."})

        return self.send_json(404, {"error": "not_found"})


def main():
    server = ThreadingHTTPServer((HOST, PORT), BOSHandler)
    print("BOS hazır.")
    print(f"Bilgisayarda aç: http://127.0.0.1:{PORT}/index.html")
    ip = lan_ip()
    print(f"Telefon bağlantısı: aynı Wi-Fi ağında gerekli. Bilgisayar IP: {ip or 'bulunamadı'}")
    print("Durdurmak için Ctrl+C.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBOS sunucusu kapatılıyor...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
