"""CAL Basketball V2 Çok Sayfalı 3B Site Taslağı — Yerel Önizleme Sunucusu (Port 8776)."""
from __future__ import annotations

import http.client
import http.server
import mimetypes
import socketserver
from pathlib import Path

PORT = 8776
ROOT = Path(__file__).resolve().parent

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("font/woff2", ".woff2")


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


class DraftHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self) -> None:
        if self.path.split("?", 1)[0] == "/api/data.json":
            try:
                conn = http.client.HTTPConnection("127.0.0.1", 8770, timeout=0.8)
                conn.request("GET", "/api/data.json")
                resp = conn.getresponse()
                if resp.status == 200:
                    payload = resp.read()
                    conn.close()
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json; charset=utf-8")
                    self.send_header("Content-Length", str(len(payload)))
                    self.end_headers()
                    self.wfile.write(payload)
                    return
                conn.close()
            except OSError:
                pass
            self.send_response(404)
            self.end_headers()
            return
        super().do_GET()


def main() -> None:
    with ThreadingHTTPServer(("127.0.0.1", PORT), DraftHandler) as httpd:
        print(f"V2 Cok Sayfali 3B Site hazir: http://127.0.0.1:{PORT}")
        print("Kapatmak icin Ctrl+C")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
