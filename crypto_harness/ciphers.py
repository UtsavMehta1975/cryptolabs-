"""
Unified encrypt/decrypt reference implementations for all 15 harness algorithms:
  Classical (12):
    caesar, rot13, atbash, affine, vigenere, beaufort, gronsfeld, autokey,
    rail_fence, scytale, columnar_transposition, monoalphabetic
  Modern AEAD (3):
    AES-128-GCM, AES-256-GCM, ChaCha20-Poly1305

Used by build_classical.py, generate_modern.py, and verify.py.
"""

from __future__ import annotations

import base64
from typing import Any, Dict

from Crypto.Cipher import AES, ChaCha20_Poly1305

ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
AFFINE_COPRIMES = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25]


def _keyed_alphabet(keyword: str) -> str:
    seen = set()
    out = []
    for ch in keyword.upper() + ALPHABET:
        if "A" <= ch <= "Z" and ch not in seen:
            seen.add(ch)
            out.append(ch)
    return "".join(out)


# ---------------------------------------------------------------------------
# Classical Encrypt / Decrypt
# ---------------------------------------------------------------------------

def encrypt_caesar(text: str, shift: int) -> str:
    s = shift % 26
    out = []
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(chr((ord(ch) - 65 + s) % 26 + 65))
        elif "a" <= ch <= "z":
            out.append(chr((ord(ch) - 97 + s) % 26 + 97))
        else:
            out.append(ch)
    return "".join(out)


def decrypt_caesar(text: str, shift: int) -> str:
    return encrypt_caesar(text, -shift)


def encrypt_atbash(text: str) -> str:
    out = []
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(chr(90 - (ord(ch) - 65)))
        elif "a" <= ch <= "z":
            out.append(chr(122 - (ord(ch) - 97)))
        else:
            out.append(ch)
    return "".join(out)


def encrypt_affine(text: str, a: int, b: int) -> str:
    out = []
    for ch in text:
        if "A" <= ch <= "Z":
            x = ord(ch) - 65
            out.append(chr((a * x + b) % 26 + 65))
        elif "a" <= ch <= "z":
            x = ord(ch) - 97
            out.append(chr((a * x + b) % 26 + 97))
        else:
            out.append(ch)
    return "".join(out)


def decrypt_affine(text: str, a: int, b: int) -> str:
    a_inv = pow(a, -1, 26)
    out = []
    for ch in text:
        if "A" <= ch <= "Z":
            y = ord(ch) - 65
            out.append(chr((a_inv * (y - b)) % 26 + 65))
        elif "a" <= ch <= "z":
            y = ord(ch) - 97
            out.append(chr((a_inv * (y - b)) % 26 + 97))
        else:
            out.append(ch)
    return "".join(out)


def encrypt_vigenere(text: str, keyword: str) -> str:
    k = [ord(c) - 65 for c in keyword.upper() if "A" <= c <= "Z"]
    if not k:
        raise ValueError("Empty Vigenere keyword")
    out = []
    ki = 0
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(chr((ord(ch) - 65 + k[ki % len(k)]) % 26 + 65))
            ki += 1
        elif "a" <= ch <= "z":
            out.append(chr((ord(ch) - 97 + k[ki % len(k)]) % 26 + 97))
            ki += 1
        else:
            out.append(ch)
    return "".join(out)


def decrypt_vigenere(text: str, keyword: str) -> str:
    k = [ord(c) - 65 for c in keyword.upper() if "A" <= c <= "Z"]
    if not k:
        raise ValueError("Empty Vigenere keyword")
    out = []
    ki = 0
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(chr((ord(ch) - 65 - k[ki % len(k)]) % 26 + 65))
            ki += 1
        elif "a" <= ch <= "z":
            out.append(chr((ord(ch) - 97 - k[ki % len(k)]) % 26 + 97))
            ki += 1
        else:
            out.append(ch)
    return "".join(out)


def encrypt_beaufort(text: str, keyword: str) -> str:
    # Beaufort is reciprocal: C = (K - P) mod 26, P = (K - C) mod 26
    k = [ord(c) - 65 for c in keyword.upper() if "A" <= c <= "Z"]
    if not k:
        raise ValueError("Empty Beaufort keyword")
    out = []
    ki = 0
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(chr((k[ki % len(k)] - (ord(ch) - 65)) % 26 + 65))
            ki += 1
        elif "a" <= ch <= "z":
            out.append(chr((k[ki % len(k)] - (ord(ch) - 97)) % 26 + 97))
            ki += 1
        else:
            out.append(ch)
    return "".join(out)


def encrypt_gronsfeld(text: str, digits: str) -> str:
    shifts = [int(c) for c in str(digits) if c.isdigit()]
    if not shifts:
        raise ValueError("Empty Gronsfeld key")
    out = []
    ki = 0
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(chr((ord(ch) - 65 + shifts[ki % len(shifts)]) % 26 + 65))
            ki += 1
        elif "a" <= ch <= "z":
            out.append(chr((ord(ch) - 97 + shifts[ki % len(shifts)]) % 26 + 97))
            ki += 1
        else:
            out.append(ch)
    return "".join(out)


def decrypt_gronsfeld(text: str, digits: str) -> str:
    shifts = [int(c) for c in str(digits) if c.isdigit()]
    if not shifts:
        raise ValueError("Empty Gronsfeld key")
    out = []
    ki = 0
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(chr((ord(ch) - 65 - shifts[ki % len(shifts)]) % 26 + 65))
            ki += 1
        elif "a" <= ch <= "z":
            out.append(chr((ord(ch) - 97 - shifts[ki % len(shifts)]) % 26 + 97))
            ki += 1
        else:
            out.append(ch)
    return "".join(out)


def encrypt_autokey(text: str, keyword: str) -> str:
    key_stream = [ord(c) - 65 for c in keyword.upper() if "A" <= c <= "Z"]
    if not key_stream:
        raise ValueError("Empty Autokey keyword")
    out = []
    ki = 0
    for ch in text:
        if "A" <= ch <= "Z":
            p = ord(ch) - 65
            k = key_stream[ki]
            out.append(chr((p + k) % 26 + 65))
            key_stream.append(p)
            ki += 1
        elif "a" <= ch <= "z":
            p = ord(ch) - 97
            k = key_stream[ki]
            out.append(chr((p + k) % 26 + 97))
            key_stream.append(p)
            ki += 1
        else:
            out.append(ch)
    return "".join(out)


def decrypt_autokey(text: str, keyword: str) -> str:
    key_stream = [ord(c) - 65 for c in keyword.upper() if "A" <= c <= "Z"]
    if not key_stream:
        raise ValueError("Empty Autokey keyword")
    out = []
    ki = 0
    for ch in text:
        if "A" <= ch <= "Z":
            c = ord(ch) - 65
            k = key_stream[ki]
            p = (c - k) % 26
            out.append(chr(p + 65))
            key_stream.append(p)
            ki += 1
        elif "a" <= ch <= "z":
            c = ord(ch) - 97
            k = key_stream[ki]
            p = (c - k) % 26
            out.append(chr(p + 97))
            key_stream.append(p)
            ki += 1
        else:
            out.append(ch)
    return "".join(out)


def encrypt_rail_fence(text: str, rails: int) -> str:
    if rails <= 1 or rails >= len(text):
        return text
    fence = [[] for _ in range(rails)]
    rail, step = 0, 1
    for ch in text:
        fence[rail].append(ch)
        if rail == 0:
            step = 1
        elif rail == rails - 1:
            step = -1
        rail += step
    return "".join("".join(row) for row in fence)


def decrypt_rail_fence(text: str, rails: int) -> str:
    n = len(text)
    if rails <= 1 or rails >= n:
        return text
    pattern = []
    rail, step = 0, 1
    for _ in range(n):
        pattern.append(rail)
        if rail == 0:
            step = 1
        elif rail == rails - 1:
            step = -1
        rail += step
    counts = [pattern.count(r) for r in range(rails)]
    rows = []
    idx = 0
    for c in counts:
        rows.append(list(text[idx : idx + c]))
        idx += c
    row_pos = [0] * rails
    out = []
    for r in pattern:
        out.append(rows[r][row_pos[r]])
        row_pos[r] += 1
    return "".join(out)


def encrypt_scytale(text: str, rows: int) -> str:
    # Matches Cipher Corpus convention: fill `rows` rows sequentially (width = ceil(n / rows)),
    # then read column-by-column.
    n = len(text)
    if rows <= 1 or rows >= n:
        return text
    cols = (n + rows - 1) // rows
    out = []
    for c in range(cols):
        for r in range(rows):
            pos = r * cols + c
            if pos < n:
                out.append(text[pos])
    return "".join(out)


def decrypt_scytale(text: str, rows: int) -> str:
    n = len(text)
    if rows <= 1 or rows >= n:
        return text
    cols = (n + rows - 1) // rows
    out = [""] * n
    idx = 0
    for c in range(cols):
        for r in range(rows):
            pos = r * cols + c
            if pos < n:
                out[pos] = text[idx]
                idx += 1
    return "".join(out)


def encrypt_columnar(text: str, keyword: str) -> str:
    k = keyword.upper()
    width = len(k)
    if width <= 1:
        return text
    order = sorted(range(width), key=lambda i: (k[i], i))
    out = []
    for col in order:
        out.append(text[col::width])
    return "".join(out)


def decrypt_columnar(text: str, keyword: str) -> str:
    k = keyword.upper()
    width = len(k)
    n = len(text)
    if width <= 1 or n == 0:
        return text
    order = sorted(range(width), key=lambda i: (k[i], i))
    base_len = n // width
    extra = n % width
    cols_data: Dict[int, str] = {}
    idx = 0
    for col in order:
        col_len = base_len + (1 if col < extra else 0)
        cols_data[col] = text[idx : idx + col_len]
        idx += col_len
    out = []
    rows = base_len + (1 if extra else 0)
    for r in range(rows):
        for col in range(width):
            if r < len(cols_data[col]):
                out.append(cols_data[col][r])
    return "".join(out)


def encrypt_monoalphabetic(text: str, mapping_alpha: str) -> str:
    sub = mapping_alpha.upper()
    if len(sub) != 26 or len(set(sub)) != 26:
        raise ValueError("Monoalphabetic substitution alphabet must have 26 unique letters")
    out = []
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(sub[ord(ch) - 65])
        elif "a" <= ch <= "z":
            out.append(sub[ord(ch) - 97].lower())
        else:
            out.append(ch)
    return "".join(out)


def decrypt_monoalphabetic(text: str, mapping_alpha: str) -> str:
    sub = mapping_alpha.upper()
    inv = {sub[i]: ALPHABET[i] for i in range(26)}
    out = []
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(inv[ch])
        elif "a" <= ch <= "z":
            out.append(inv[ch.upper()].lower())
        else:
            out.append(ch)
    return "".join(out)


# ---------------------------------------------------------------------------
# Unified Dispatch: decrypt(algorithm, key, ciphertext) & encrypt(...)
# ---------------------------------------------------------------------------

def _resolve_mono_alpha(key: Any) -> str:
    if isinstance(key, dict):
        if "alphabet" in key and key["alphabet"]:
            return str(key["alphabet"]).upper()
        if "value" in key and key["value"]:
            val = str(key["value"]).upper()
            return val if len(val) == 26 and len(set(val)) == 26 else _keyed_alphabet(val)
        if "keyword" in key and key["keyword"]:
            return _keyed_alphabet(str(key["keyword"]))
    if isinstance(key, str):
        val = key.upper()
        return val if len(val) == 26 and len(set(val)) == 26 else _keyed_alphabet(val)
    raise ValueError(f"Unsupported monoalphabetic key: {key!r}")


def encrypt_record(algorithm: str, key: Any, plaintext: str) -> str:
    if algorithm == "caesar":
        shift = int(key["shift"] if isinstance(key, dict) and "shift" in key else key["value"] if isinstance(key, dict) else key)
        return encrypt_caesar(plaintext, shift)
    if algorithm == "rot13":
        return encrypt_caesar(plaintext, 13)
    if algorithm == "atbash":
        return encrypt_atbash(plaintext)
    if algorithm == "affine":
        return encrypt_affine(plaintext, int(key["a"]), int(key["b"]))
    if algorithm == "vigenere":
        kw = str(key["keyword"] if isinstance(key, dict) and "keyword" in key else key["value"] if isinstance(key, dict) else key)
        return encrypt_vigenere(plaintext, kw)
    if algorithm == "beaufort":
        kw = str(key["keyword"] if isinstance(key, dict) and "keyword" in key else key["value"] if isinstance(key, dict) else key)
        return encrypt_beaufort(plaintext, kw)
    if algorithm == "gronsfeld":
        digits = str(key["digits"] if isinstance(key, dict) and "digits" in key else key["value"] if isinstance(key, dict) else key)
        return encrypt_gronsfeld(plaintext, digits)
    if algorithm == "autokey":
        kw = str(key["keyword"] if isinstance(key, dict) and "keyword" in key else key["value"] if isinstance(key, dict) else key)
        return encrypt_autokey(plaintext, kw)
    if algorithm == "rail_fence":
        rails = int(key["rails"] if isinstance(key, dict) and "rails" in key else key["value"] if isinstance(key, dict) else key)
        return encrypt_rail_fence(plaintext, rails)
    if algorithm == "scytale":
        rows = int(key["rows"] if isinstance(key, dict) and "rows" in key else key["value"] if isinstance(key, dict) else key)
        return encrypt_scytale(plaintext, rows)
    if algorithm == "columnar_transposition":
        kw = str(key["keyword"] if isinstance(key, dict) and "keyword" in key else key["value"] if isinstance(key, dict) else key)
        return encrypt_columnar(plaintext, kw)
    if algorithm == "monoalphabetic":
        return encrypt_monoalphabetic(plaintext, _resolve_mono_alpha(key))
    raise ValueError(f"Unsupported algorithm for encrypt_record: {algorithm}")


def decrypt_record(algorithm: str, key: Any, ciphertext: str) -> str:
    if algorithm == "caesar":
        shift = int(key["shift"] if isinstance(key, dict) and "shift" in key else key["value"] if isinstance(key, dict) else key)
        return decrypt_caesar(ciphertext, shift)
    if algorithm == "rot13":
        return decrypt_caesar(ciphertext, 13)
    if algorithm == "atbash":
        return encrypt_atbash(ciphertext)
    if algorithm == "affine":
        return decrypt_affine(ciphertext, int(key["a"]), int(key["b"]))
    if algorithm == "vigenere":
        kw = str(key["keyword"] if isinstance(key, dict) and "keyword" in key else key["value"] if isinstance(key, dict) else key)
        return decrypt_vigenere(ciphertext, kw)
    if algorithm == "beaufort":
        kw = str(key["keyword"] if isinstance(key, dict) and "keyword" in key else key["value"] if isinstance(key, dict) else key)
        return encrypt_beaufort(ciphertext, kw)
    if algorithm == "gronsfeld":
        digits = str(key["digits"] if isinstance(key, dict) and "digits" in key else key["value"] if isinstance(key, dict) else key)
        return decrypt_gronsfeld(ciphertext, digits)
    if algorithm == "autokey":
        kw = str(key["keyword"] if isinstance(key, dict) and "keyword" in key else key["value"] if isinstance(key, dict) else key)
        return decrypt_autokey(ciphertext, kw)
    if algorithm == "rail_fence":
        rails = int(key["rails"] if isinstance(key, dict) and "rails" in key else key["value"] if isinstance(key, dict) else key)
        return decrypt_rail_fence(ciphertext, rails)
    if algorithm == "scytale":
        rows = int(key["rows"] if isinstance(key, dict) and "rows" in key else key["value"] if isinstance(key, dict) else key)
        return decrypt_scytale(ciphertext, rows)
    if algorithm == "columnar_transposition":
        kw = str(key["keyword"] if isinstance(key, dict) and "keyword" in key else key["value"] if isinstance(key, dict) else key)
        return decrypt_columnar(ciphertext, kw)
    if algorithm == "monoalphabetic":
        return decrypt_monoalphabetic(ciphertext, _resolve_mono_alpha(key))

    # Modern AEAD ciphers
    if algorithm in ("AES-128-GCM", "AES-256-GCM", "ChaCha20-Poly1305"):
        key_bytes = bytes.fromhex(key["key_hex"])
        nonce_bytes = bytes.fromhex(key["nonce_hex"])
        tag_bytes = bytes.fromhex(key["tag_hex"])
        encoding = key.get("plaintext_encoding", "utf-8")

        raw = base64.b64decode(ciphertext)
        ct_bytes = raw[:-16]
        if raw[-16:] != tag_bytes:
            raise ValueError("Tag mismatch in AEAD ciphertext")

        if algorithm in ("AES-128-GCM", "AES-256-GCM"):
            cipher = AES.new(key_bytes, AES.MODE_GCM, nonce=nonce_bytes)
            pt_bytes = cipher.decrypt_and_verify(ct_bytes, tag_bytes)
        else:
            cipher = ChaCha20_Poly1305.new(key=key_bytes, nonce=nonce_bytes)
            pt_bytes = cipher.decrypt_and_verify(ct_bytes, tag_bytes)

        return pt_bytes.hex() if encoding == "hex" else pt_bytes.decode("utf-8")

    raise ValueError(f"Unsupported algorithm: {algorithm}")
