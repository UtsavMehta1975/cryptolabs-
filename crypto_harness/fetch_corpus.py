#!/usr/bin/env python3
"""
Downloads Cipher Corpus v0.6 (`all.jsonl`, `stats.json`, `cipher-corpus.schema.json`)
from Zenodo DOI 10.5281/zenodo.23297920 into `crypto_harness/raw/`.

Implements 5x retry with exponential backoff per GOAL.md.
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.request

HARNESS_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(HARNESS_DIR, "raw")

ZENODO_FILES = {
    "stats.json": "https://zenodo.org/api/records/23297920/files/stats.json/content",
    "cipher-corpus.schema.json": "https://zenodo.org/api/records/23297920/files/cipher-corpus.schema.json/content",
    "all.jsonl": "https://zenodo.org/api/records/23297920/files/all.jsonl/content",
}


def download_with_backoff(url: str, dest: str, max_retries: int = 5) -> bool:
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        print(f"[cache] {os.path.basename(dest)} already present ({os.path.getsize(dest):,} bytes)")
        return True

    tmp_dest = dest + ".part"
    for attempt in range(1, max_retries + 1):
        try:
            print(f"[download] ({attempt}/{max_retries}) {url} -> {dest}")
            req = urllib.request.Request(url, headers={"User-Agent": "guptlekh-harness/1.0"})
            with urllib.request.urlopen(req, timeout=180) as resp, open(tmp_dest, "wb") as out:
                total = int(resp.headers.get("Content-Length") or 0)
                downloaded = 0
                chunk_size = 1024 * 256
                last_pct = -1
                while True:
                    chunk = resp.read(chunk_size)
                    if not chunk:
                        break
                    out.write(chunk)
                    downloaded += len(chunk)
                    if total > 0:
                        pct = int(downloaded * 100 / total)
                        if pct // 20 != last_pct // 20:
                            last_pct = pct
                            print(f"  ... {pct}% ({downloaded:,}/{total:,} bytes)", flush=True)
            os.replace(tmp_dest, dest)
            print(f"[ok] Saved {dest} ({os.path.getsize(dest):,} bytes)")
            return True
        except Exception as exc:
            wait = 2 ** (attempt - 1)
            print(f"[warn] Attempt {attempt} failed: {exc}", file=sys.stderr)
            if os.path.exists(tmp_dest):
                try:
                    os.remove(tmp_dest)
                except OSError:
                    pass
            if attempt < max_retries:
                print(f"[retry] Backing off {wait}s...", file=sys.stderr)
                time.sleep(wait)
    return False


def main() -> int:
    os.makedirs(RAW_DIR, exist_ok=True)
    status = {}
    for filename, url in ZENODO_FILES.items():
        dest = os.path.join(RAW_DIR, filename)
        ok = download_with_backoff(url, dest)
        status[filename] = ok

    manifest_path = os.path.join(RAW_DIR, "download_status.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(status, f, indent=2)

    if not status.get("all.jsonl"):
        print("[fallback] Failed to download all.jsonl after 5 retries; downstream will use synthetic classical data.", file=sys.stderr)
        return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
