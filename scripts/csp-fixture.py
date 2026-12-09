"""Loopback-only static Expo fixture serving the exact candidate Vercel headers."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
config = json.loads((ROOT / "vercel.json").read_text())
headers = next(r["headers"] for r in config["headers"] if r["source"] == "/(.*)")

class CandidateHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        for header in headers:
            self.send_header(header["key"], header["value"])
        super().end_headers()

if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 8080), partial(CandidateHandler, directory=str(ROOT / "dist"))) as server:
        server.serve_forever()
