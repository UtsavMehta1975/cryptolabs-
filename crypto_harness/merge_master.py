#!/usr/bin/env python3
"""
Merges `classical_records.jsonl` and `modern_records.jsonl` into
`master_test_set.jsonl`, enforcing exact 6-field schema and unique IDs.
"""

from __future__ import annotations

import json
import os
import sys

HARNESS_DIR = os.path.dirname(os.path.abspath(__file__))
CLASSICAL_PATH = os.path.join(HARNESS_DIR, "classical_records.jsonl")
MODERN_PATH = os.path.join(HARNESS_DIR, "modern_records.jsonl")
MASTER_PATH = os.path.join(HARNESS_DIR, "master_test_set.jsonl")

REQUIRED_FIELDS = ("id", "algorithm", "difficulty", "key", "ciphertext", "plaintext")


def main() -> int:
    seen_ids = set()
    total = 0

    with open(MASTER_PATH, "w", encoding="utf-8") as out:
        for src_path in (CLASSICAL_PATH, MODERN_PATH):
            if not os.path.exists(src_path):
                print(f"[error] Missing source file: {src_path}", file=sys.stderr)
                return 1
            with open(src_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    rec = json.loads(line)
                    # Enforce exact 6-field schema
                    clean = {k: rec[k] for k in REQUIRED_FIELDS}
                    rid = clean["id"]
                    if rid in seen_ids:
                        rid = f"{rid}_{total}"
                        clean["id"] = rid
                    seen_ids.add(rid)
                    out.write(json.dumps(clean, ensure_ascii=False) + "\n")
                    total += 1

    print(f"[ok] Merged {total} records -> {MASTER_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
