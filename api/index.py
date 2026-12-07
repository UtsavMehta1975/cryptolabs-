"""
Vercel Python Serverless API Entrypoint (`api/index.py`).

All HTTP routes under `/api/*` are rewritten here via `vercel.json` and
delegated strictly to the single calculation module `backend/calculator.py`.
"""

from __future__ import annotations

import json
import os
import sys
import traceback
from http.server import BaseHTTPRequestHandler
from typing import Any, Dict, Tuple
from urllib.parse import urlparse

# Ensure repo root is importable on Vercel & locally
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.calculator import (  # noqa: E402
    classify_input,
    decode_input,
    execute_recipe_calculation,
    get_diagnostics,
    get_operations,
    run_magic_calculation,
)


def handle_api_request(
    method: str, path: str, body: Dict[str, Any]
) -> Tuple[int, Dict[str, Any] | list]:
    """Pure router shared by Vercel serverless handler and local dev server."""
    clean_path = urlparse(path).path.rstrip("/") or "/api"

    if method == "GET":
        if clean_path in ("/api", "/api/health"):
            return 200, get_diagnostics()
        if clean_path == "/api/operations":
            return 200, get_operations()
        return 404, {"error": f"Unknown GET endpoint: {clean_path}"}

    if method == "POST":
        if clean_path == "/api/classify":
            data = body.get("input")
            if not isinstance(data, str):
                return 400, {"error": 'Request body must include string field "input".'}
            return 200, classify_input(
                data=data,
                key=body.get("key"),
                iv=body.get("iv"),
                nonce=body.get("nonce"),
                aad=body.get("aad") or "",
            )

        if clean_path == "/api/decode":
            data = body.get("input")
            if not isinstance(data, str):
                return 400, {"error": 'Request body must include string field "input".'}
            depth = int(body.get("depth") or 3)
            return 200, decode_input(
                data=data,
                key=body.get("key"),
                iv=body.get("iv"),
                nonce=body.get("nonce"),
                aad=body.get("aad") or "",
                depth=depth,
            )

        if clean_path == "/api/magic":
            data = body.get("input")
            if not isinstance(data, str):
                return 400, {"error": 'Request body must include string field "input".'}
            return 200, run_magic_calculation(body)

        if clean_path == "/api/execute":
            data = body.get("input")
            recipe = body.get("recipe")
            if not isinstance(data, str) or not isinstance(recipe, dict):
                return 400, {
                    "error": 'Request body must include "input" (string) and "recipe" (object).'
                }
            return 200, execute_recipe_calculation(
                data=data,
                recipe=recipe,
                key=body.get("key"),
                iv=body.get("iv"),
                nonce=body.get("nonce"),
                aad=body.get("aad") or "",
            )

        return 404, {"error": f"Unknown POST endpoint: {clean_path}"}

    return 405, {"error": f"Method not allowed: {method}"}


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, payload: Any) -> None:
        encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:  # noqa: N802
        try:
            status, payload = handle_api_request("GET", self.path, {})
            self._send_json(status, payload)
        except Exception as exc:
            self._send_json(
                500,
                {
                    "error": str(exc),
                    "traceback": traceback.format_exc(),
                },
            )

    def do_POST(self) -> None:  # noqa: N802
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(content_length) if content_length > 0 else b"{}"
            body = json.loads(raw_body.decode("utf-8") or "{}")
            if not isinstance(body, dict):
                self._send_json(400, {"error": "JSON body must be an object."})
                return
            status, payload = handle_api_request("POST", self.path, body)
            self._send_json(status, payload)
        except json.JSONDecodeError as exc:
            self._send_json(400, {"error": f"Invalid JSON payload: {exc}"})
        except Exception as exc:
            self._send_json(
                500,
                {
                    "error": str(exc),
                    "traceback": traceback.format_exc(),
                },
            )
