#!/usr/bin/env python3
"""Temporary password-protected website preview for GitHub Codespaces."""
import base64
import hmac
import secrets
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parent
PASSWORD = secrets.token_urlsafe(18)
EXPECTED = b"Basic " + base64.b64encode(("dad:" + PASSWORD).encode("ascii"))
ALLOWED = {".html", ".css", ".js", ".jpg", ".jpeg", ".png", ".webp", ".gif",
           ".svg", ".ttf", ".woff", ".woff2", ".ico", ".pdf", ".txt", ".xml"}

class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def authorized(self):
        supplied = self.headers.get("Authorization", "").encode("utf-8")
        if hmac.compare_digest(supplied, EXPECTED):
            return True
        self.send_response(401)
        self.send_header("WWW-Authenticate", 'Basic realm="David Hocking private preview"')
        self.send_header("Content-Length", "0")
        self.end_headers()
        return False

    def send_head(self):
        if not self.authorized():
            return None
        path = unquote(urlsplit(self.path).path)
        name = "index.html" if path == "/" else path.lstrip("/")
        candidate = ROOT / name
        if (not name or "/" in name or "\\" in name or name.startswith(".")
                or candidate.suffix.lower() not in ALLOWED
                or candidate.is_symlink() or not candidate.is_file()):
            self.send_error(404)
            return None
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)
        return None

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        super().end_headers()

if __name__ == "__main__":
    with ThreadingHTTPServer(("0.0.0.0", 8001), PreviewHandler) as server:
        print("Password-protected preview: http://localhost:8001", flush=True)
        print("Username: dad", flush=True)
        print("Password: " + PASSWORD, flush=True)
        print("Keep this process running. Restarting creates a new password.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
