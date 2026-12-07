"""
Zero-dependency local development HTTP server for MagicChef's Python backend.

Run locally with:
    python3 backend/dev_server.py

Serves the exact same Vercel handler (`api/index.py` -> `backend/calculator.py`)
on http://127.0.0.1:4000, which Vite proxies automatically from `/api/*`.
"""

from __future__ import annotations

import os
import sys
from http.server import ThreadingHTTPServer

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from api.index import handler  # noqa: E402


def main() -> None:
    port = int(os.environ.get("PORT", "4000"))
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    print(f"गुप्तLEKH Python backend listening on http://127.0.0.1:{port}/api")
    print("Calculation file: backend/calculator.py")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Python backend...")
        server.server_close()


if __name__ == "__main__":
    main()
