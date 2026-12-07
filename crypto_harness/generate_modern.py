#!/usr/bin/env python3
"""
Generates modern authenticated-encryption test records for:
  - AES-128-GCM
  - AES-256-GCM
  - ChaCha20-Poly1305

Produces >=100 records per (algorithm, difficulty) across:
  - easy:   16-byte random ASCII/UTF-8 plaintexts
  - medium: 64-byte random ASCII/UTF-8 plaintexts
  - hard:   256-byte random ASCII/UTF-8 plaintexts
  - insane: 1-4 byte plaintexts or pure random binary (hex-encoded in plaintext field)

Every record strictly matches the 6-field master schema:
  id, algorithm, difficulty, key, ciphertext, plaintext
"""

from __future__ import annotations

import base64
import json
import os
import secrets
import string
from typing import Any, Dict, List

from Crypto.Cipher import AES, ChaCha20_Poly1305

HARNESS_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_PATH = os.path.join(HARNESS_DIR, "modern_records.jsonl")

ALGORITHMS = [
    ("AES-128-GCM", 16, 12),
    ("AES-256-GCM", 32, 12),
    ("ChaCha20-Poly1305", 32, 12),
]

DIFFICULTIES = ["easy", "medium", "hard", "insane"]
RECORDS_PER_PAIR = 120  # >=100 per (algorithm, difficulty)

PRINTABLE_POOL = string.ascii_letters + string.digits + " ,.;:!?-_@#/$%"


def _random_text_bytes(length: int) -> bytes:
    return "".join(secrets.choice(PRINTABLE_POOL) for _ in range(length)).encode("utf-8")


def _make_plaintext(difficulty: str, idx: int) -> tuple[bytes, str, str]:
    """Returns (raw_bytes, plaintext_str, encoding_tag)."""
    if difficulty == "easy":
        raw = _random_text_bytes(16)
        return raw, raw.decode("utf-8"), "utf-8"
    if difficulty == "medium":
        raw = _random_text_bytes(64)
        return raw, raw.decode("utf-8"), "utf-8"
    if difficulty == "hard":
        raw = _random_text_bytes(256)
        return raw, raw.decode("utf-8"), "utf-8"
    # insane: half 1-4 byte tiny plaintexts, half pure random binary (8-64 bytes)
    if idx % 2 == 0:
        tiny_len = (idx // 2) % 4 + 1  # 1, 2, 3, or 4 bytes
        raw = _random_text_bytes(tiny_len)
        return raw, raw.decode("utf-8"), "utf-8"
    bin_len = 8 + ((idx * 7) % 57)  # 8..64 random bytes
    raw = secrets.token_bytes(bin_len)
    return raw, raw.hex(), "hex"


def encrypt_modern(algorithm: str, key_bytes: bytes, nonce_bytes: bytes, raw_pt: bytes) -> tuple[bytes, bytes]:
    if algorithm in ("AES-128-GCM", "AES-256-GCM"):
        cipher = AES.new(key_bytes, AES.MODE_GCM, nonce=nonce_bytes)
        ct, tag = cipher.encrypt_and_digest(raw_pt)
        return ct, tag
    if algorithm == "ChaCha20-Poly1305":
        cipher = ChaCha20_Poly1305.new(key=key_bytes, nonce=nonce_bytes)
        ct, tag = cipher.encrypt_and_digest(raw_pt)
        return ct, tag
    raise ValueError(f"Unsupported modern algorithm: {algorithm}")


def decrypt_modern(algorithm: str, key_obj: Dict[str, Any], ciphertext_b64: str) -> str:
    key_bytes = bytes.fromhex(key_obj["key_hex"])
    nonce_bytes = bytes.fromhex(key_obj["nonce_hex"])
    tag_bytes = bytes.fromhex(key_obj["tag_hex"])
    encoding = key_obj.get("plaintext_encoding", "utf-8")

    raw_ct_and_tag = base64.b64decode(ciphertext_b64)
    # Ciphertext stores ct || tag; verify consistency with stored tag_hex
    ct_bytes = raw_ct_and_tag[:-16]
    embedded_tag = raw_ct_and_tag[-16:]
    if embedded_tag != tag_bytes:
        raise ValueError("Embedded auth tag mismatch with key.tag_hex")

    if algorithm in ("AES-128-GCM", "AES-256-GCM"):
        cipher = AES.new(key_bytes, AES.MODE_GCM, nonce=nonce_bytes)
        pt_bytes = cipher.decrypt_and_verify(ct_bytes, tag_bytes)
    elif algorithm == "ChaCha20-Poly1305":
        cipher = ChaCha20_Poly1305.new(key=key_bytes, nonce=nonce_bytes)
        pt_bytes = cipher.decrypt_and_verify(ct_bytes, tag_bytes)
    else:
        raise ValueError(f"Unsupported modern algorithm: {algorithm}")

    if encoding == "hex":
        return pt_bytes.hex()
    return pt_bytes.decode("utf-8")


def generate_all(records_per_pair: int = RECORDS_PER_PAIR) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    for algorithm, key_len, nonce_len in ALGORITHMS:
        slug = algorithm.lower().replace("-", "_")
        for difficulty in DIFFICULTIES:
            for idx in range(records_per_pair):
                key_bytes = secrets.token_bytes(key_len)
                nonce_bytes = secrets.token_bytes(nonce_len)
                raw_pt, pt_str, enc_tag = _make_plaintext(difficulty, idx)

                ct, tag = encrypt_modern(algorithm, key_bytes, nonce_bytes, raw_pt)
                ciphertext_b64 = base64.b64encode(ct + tag).decode("ascii")

                key_obj = {
                    "key_hex": key_bytes.hex(),
                    "nonce_hex": nonce_bytes.hex(),
                    "tag_hex": tag.hex(),
                    "plaintext_encoding": enc_tag,
                }

                # Immediate round-trip sanity check before accepting
                recovered = decrypt_modern(algorithm, key_obj, ciphertext_b64)
                assert recovered == pt_str, f"Round-trip failed for {algorithm}/{difficulty}/{idx}"

                records.append(
                    {
                        "id": f"modern_{slug}_{difficulty}_{idx:04d}",
                        "algorithm": algorithm,
                        "difficulty": difficulty,
                        "key": key_obj,
                        "ciphertext": ciphertext_b64,
                        "plaintext": pt_str,
                    }
                )
    return records


def main() -> int:
    records = generate_all()
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(f"[ok] Generated {len(records)} modern cipher records -> {OUTPUT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
