"""CAL Basketball Arena Tasarımı — Yerel Önizleme Sunucusu (Port 8777).

Bu klasördeki statik dosyaları sunar; /api/ isteklerini ana uygulamaya (127.0.0.1:8770) iletir.
Ana uygulama kapalıysa sayfalar "Sayfa yüklenemedi" gösterir: klasörde veri kopyası tutulmaz.
"""
from __future__ import annotations

import http.client
import http.server
import mimetypes
import socketserver
from pathlib import Path

PORT = 8777
APP = ("127.0.0.1", 8770)
ROOT = Path(__file__).resolve().parent

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("font/woff2", ".woff2")


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


class ArenaHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def proxy(self) -> None:
        """İsteği ana uygulamaya iletir (gelecek maç oluşturma ve silme dahil)."""
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None
        headers = {"Content-Type": self.headers["Content-Type"]} if self.headers.get("Content-Type") else {}
        try:
            conn = http.client.HTTPConnection(*APP, timeout=5)
            conn.request(self.command, self.path, body=body, headers=headers)
            resp = conn.getresponse()
            payload = resp.read()
            conn.close()
        except OSError:
            self.send_error(502, "Ana uygulama (127.0.0.1:8770) acik degil")
            return
        self.send_response(resp.status)
        self.send_header("Content-Type", resp.getheader("Content-Type") or "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self) -> None:
        if self.path.startswith("/api/"):
            self.proxy()
        else:
            super().do_GET()

    def do_POST(self) -> None:
        self.proxy() if self.path.startswith("/api/") else self.send_error(405)

    do_PUT = do_POST
    do_DELETE = do_POST


def main() -> None:
    with ThreadingHTTPServer(("127.0.0.1", PORT), ArenaHandler) as httpd:
        print(f"Arena tasarimi hazir: http://127.0.0.1:{PORT}")
        print("Kapatmak icin Ctrl+C")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
