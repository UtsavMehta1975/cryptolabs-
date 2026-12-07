"""
===============================================================================
SINGLE CALCULATION FILE — `backend/calculator.py`
===============================================================================
Contains the exact `CyberChefUniversalClassifier` script provided by the user,
plus the thin API adapter functions used by Vercel (`api/index.py`) and local
dev (`backend/dev_server.py`).
===============================================================================
"""

from __future__ import annotations

import base64
import binascii  # noqa: F401
import html
import json
import math
import platform
import re
import time
import urllib.parse
import zlib
from typing import Any, Dict, List, Optional, Tuple


class CyberChefUniversalClassifier:
    def __init__(self):
        self.common_words = {
            "the", "and", "this", "that", "is", "cipher", "secret",
            "hello", "for", "with", "you", "meeting", "will", "take",
            "place", "at", "midnight",
        }
        self.common_bigrams = {
            "TH", "HE", "IN", "ER", "AN", "RE", "ND", "AT", "ON", "NT", "HA", "ES",
        }

    def identify(self, data: str, key: str = None) -> str:
        cleaned_data = data.strip()

        # 1. Hash Identification (checked before Base64/Hex so digests aren't misread)
        hash_type = self._identify_hash(cleaned_data)
        if hash_type:
            return f"This is a Hash ({hash_type})"

        # 2. Keyed Classical Ciphers (Playfair & Vigenère) when user supplies a key
        if key and key.strip():
            cleaned_key = "".join([c for c in key if c.isalpha()])
            if cleaned_key:
                vig_dec = self._decrypt_vigenere(cleaned_data, cleaned_key)
                if self._is_playfair_candidate(cleaned_data):
                    pf_dec = self._decrypt_playfair(cleaned_data, cleaned_key)
                    if pf_dec and self._looks_like_english(pf_dec) and not self._looks_like_english(vig_dec):
                        return f"This is Playfair cipher (Decrypted: {pf_dec}, Key: {key})"

                if self._looks_like_english(vig_dec):
                    return f"This is Vigenere cipher (Decrypted: {vig_dec}, Key: {key})"

                if self._is_playfair_candidate(cleaned_data):
                    pf_dec = self._decrypt_playfair(cleaned_data, cleaned_key)
                    if pf_dec and self._bigram_score(pf_dec) > self._bigram_score(vig_dec):
                        return f"This is Playfair cipher candidate (Decrypted: {pf_dec}, Key: {key})"

                return f"This is Vigenere cipher candidate (Decrypted: {vig_dec}, Key: {key})"

        # 3. Strict Universal Base64 Detection & Decoding (rejects binary/control-byte garbage)
        if self._is_base64(cleaned_data):
            try:
                compact_b64 = re.sub(r"[\r\n\s]+", "", cleaned_data)
                padded_data = compact_b64 + "=" * (-len(compact_b64) % 4)
                decoded_bytes = base64.b64decode(padded_data, validate=True)
                decoded_str = decoded_bytes.decode("utf-8")

                if decoded_str and all(c.isprintable() or c in "\t\n\r" for c in decoded_str):
                    return f"This is Base64 (Decoded: {decoded_str})"
            except Exception:
                pass

        # 4. Universal Hex / Hexadecimal Detection
        if self._is_hex(cleaned_data):
            try:
                hex_clean = cleaned_data.replace(" ", "").replace("0x", "")
                decoded_hex = bytes.fromhex(hex_clean).decode("utf-8", errors="ignore")
                return f"This is Hex encoding (Decoded: {decoded_hex})"
            except Exception:
                return "This is Hex / Hexadecimal encoding"

        # 5. URL Encoding Detection
        if "%" in cleaned_data:
            decoded_url = urllib.parse.unquote(cleaned_data)
            if decoded_url != cleaned_data:
                return f"This is URL encoding (Decoded: {decoded_url})"

        # 6. Caesar Cipher Brute-Force Detection
        caesar_match = self._check_caesar(cleaned_data)
        if caesar_match:
            shift, sample_text = caesar_match
            return f"This is Caesar cipher (Shift: {shift}, Sample Decryption: {sample_text})"

        # 7. Keyless Playfair Structural Detection
        if self._is_playfair_candidate(cleaned_data, strict=True):
            return "This is likely a Playfair cipher (key required for decryption)"

        return f"Generic text or unrecognized cipher pattern: {data}"

    def _is_playfair_candidate(self, data: str, strict: bool = False) -> bool:
        letters = [c.upper() for c in data if c.isalpha()]
        if any(not (c.isalpha() or c.isspace()) for c in data):
            return False
        if len(letters) < (8 if strict else 4) or len(letters) % 2 != 0:
            return False
        if "J" in letters:
            return False
        for i in range(0, len(letters), 2):
            if letters[i] == letters[i + 1]:
                return False
        return True

    def _build_playfair_matrix(self, key: str):
        clean_key = key.upper().replace("J", "I")
        seen = []
        for ch in clean_key:
            if ch.isalpha() and ch not in seen:
                seen.append(ch)
        for ch in "ABCDEFGHIKLMNOPQRSTUVWXYZ":
            if ch not in seen:
                seen.append(ch)
        grid = [seen[i : i + 5] for i in range(0, 25, 5)]
        pos = {grid[r][c]: (r, c) for r in range(5) for c in range(5)}
        return grid, pos

    def _decrypt_playfair(self, data: str, key: str) -> str:
        letters = [c.upper().replace("J", "I") for c in data if c.isalpha()]
        if len(letters) % 2 != 0 or not letters:
            return ""
        grid, pos = self._build_playfair_matrix(key)
        out = []
        for i in range(0, len(letters), 2):
            a, b = letters[i], letters[i + 1]
            r1, c1 = pos[a]
            r2, c2 = pos[b]
            if r1 == r2:
                out.append(grid[r1][(c1 - 1) % 5])
                out.append(grid[r2][(c2 - 1) % 5])
            elif c1 == c2:
                out.append(grid[(r1 - 1) % 5][c1])
                out.append(grid[(r2 - 1) % 5][c2])
            else:
                out.append(grid[r1][c2])
                out.append(grid[r2][c1])
        return "".join(out)

    def _bigram_score(self, text: str) -> int:
        upper = "".join(c.upper() for c in text if c.isalpha())
        if len(upper) < 2:
            return 0
        return sum(1 for i in range(len(upper) - 1) if upper[i : i + 2] in self.common_bigrams)

    def _looks_like_english(self, text: str) -> bool:
        lower = text.lower()
        letters = [c for c in lower if "a" <= c <= "z"]
        if len(letters) < 4:
            return False

        # Reject random consonant-heavy gibberish (normal English is ~32-45% vowels)
        vowels = sum(1 for c in letters if c in "aeiouy")
        vowel_ratio = vowels / len(letters)
        if not (0.24 <= vowel_ratio <= 0.56):
            return False

        if " " in text.strip():
            words = set(re.findall(r"[a-z]+", lower))
            word_hits = len(words & self.common_words)
            return word_hits >= 2 or (word_hits >= 1 and self._bigram_score(text) >= 2)

        # Spaceless ciphertext (e.g. Playfair/Vigenere): ignore 2-letter substrings like "is"/"at"
        long_words = {w for w in self.common_words if len(w) >= 3}
        long_hits = sum(1 for word in long_words if word in lower)
        bigram_density = self._bigram_score(text) / max(1, len(letters) - 1)
        return (long_hits >= 2 and bigram_density >= 0.06) or (
            long_hits >= 1 and self._bigram_score(text) >= 4 and bigram_density >= 0.08
        )

    def _is_base64(self, data: str) -> bool:
        if len(data) < 4:
            return False
        cleaned = data.replace("\n", "").replace("\r", "").replace(" ", "")
        return bool(re.match(r"^[A-Za-z0-9+/]+={0,2}$", cleaned)) and len(cleaned) % 4 == 0

    def _is_hex(self, data: str) -> bool:
        cleaned = data.replace(" ", "").replace("0x", "")
        if len(cleaned) < 2 or len(cleaned) % 2 != 0:
            return False
        return bool(re.match(r"^[0-9a-fA-F]+$", cleaned))

    def _identify_hash(self, data: str) -> Optional[str]:
        cleaned = data.lower().strip()
        if not re.match(r"^[0-9a-f]+$", cleaned):
            return None
        length = len(cleaned)
        if length == 32:
            return "MD5"
        elif length == 40:
            return "SHA-1"
        elif length == 64:
            return "SHA-256"
        elif length == 128:
            return "SHA-512"
        return None

    def _decrypt_vigenere(self, data: str, key: str) -> str:
        decoded = []
        key = key.lower()
        key_length = len(key)
        key_index = 0
        for char in data:
            if char.isalpha():
                shift = ord(key[key_index % key_length]) - ord("a")
                if char.isupper():
                    dec_char = chr((ord(char) - ord("A") - shift) % 26 + ord("A"))
                else:
                    dec_char = chr((ord(char) - ord("a") - shift) % 26 + ord("a"))
                decoded.append(dec_char)
                key_index += 1
            else:
                decoded.append(char)
        return "".join(decoded)

    def _check_caesar(self, data: str):
        for shift in range(1, 26):
            sample = []
            for char in data:
                if char.isalpha():
                    base = ord("A") if char.isupper() else ord("a")
                    sample.append(chr((ord(char) - base - shift) % 26 + base))
                else:
                    sample.append(char)
            text = "".join(sample)
            if self._looks_like_english(text):
                return shift, text
        return None


# ============================================================================
# VERCEL API ADAPTER & MULTI-LAYER MAGIC PIPELINE (Same Single File)
# ============================================================================

_classifier = CyberChefUniversalClassifier()
_BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
_BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567="
_COMMON_WORDS = {
    "the", "and", "this", "that", "is", "cipher", "secret",
    "hello", "world", "for", "with", "you", "attack", "dawn",
}

OPERATIONS: List[Dict[str, Any]] = [
    {
        "id": "universal_classify",
        "name": "Universal Classifier",
        "description": "Runs CyberChefUniversalClassifier.identify(data, key) from backend/calculator.py.",
        "category": "Analysis",
        "supportsMagic": True,
    },
    {
        "id": "from_base64",
        "name": "From Base64",
        "description": "Decodes standard or URL-safe Base64 into raw bytes/text.",
        "category": "Encoding",
        "supportsMagic": True,
    },
    {
        "id": "to_base64",
        "name": "To Base64",
        "description": "Encodes input bytes/text into Base64 ASCII.",
        "category": "Encoding",
        "supportsMagic": False,
    },
    {
        "id": "from_hex",
        "name": "From Hex",
        "description": "Converts hexadecimal bytes (with optional 0x/spaces/colons) to raw bytes.",
        "category": "Encoding",
        "supportsMagic": True,
    },
    {
        "id": "to_hex",
        "name": "To Hex",
        "description": "Converts input bytes into lowercase hexadecimal pairs.",
        "category": "Encoding",
        "parameters": [
            {
                "id": "delimiter",
                "name": "Delimiter",
                "type": "select",
                "defaultValue": "Space",
                "options": ["None", "Space", "Colon"],
            }
        ],
        "supportsMagic": False,
    },
    {
        "id": "url_decode",
        "name": "URL Decode",
        "description": "Decodes percent-encoded (%XX) URL strings into UTF-8 text.",
        "category": "Encoding",
        "supportsMagic": True,
    },
    {
        "id": "url_encode",
        "name": "URL Encode",
        "description": "Percent-encodes special characters for safe URL transmission.",
        "category": "Encoding",
        "supportsMagic": False,
    },
    {
        "id": "html_unescape",
        "name": "HTML Entities Decode",
        "description": "Decodes HTML entities (&amp;, &#x41;, etc.) into text.",
        "category": "Encoding",
        "supportsMagic": True,
    },
    {
        "id": "from_base32",
        "name": "From Base32",
        "description": "Decodes RFC 4648 Base32 encoded data.",
        "category": "Encoding",
        "supportsMagic": True,
    },
    {
        "id": "from_base58",
        "name": "From Base58BTC",
        "description": "Decodes Bitcoin-alphabet Base58 encoded data.",
        "category": "Encoding",
        "supportsMagic": True,
    },
    {
        "id": "rot13",
        "name": "ROT13",
        "description": "Applies the 13-letter Caesar shift cipher to A-Z / a-z.",
        "category": "Cipher",
        "supportsMagic": True,
    },
    {
        "id": "rot47",
        "name": "ROT47",
        "description": "Rotates printable ASCII characters (33-126) by 47 positions.",
        "category": "Cipher",
        "supportsMagic": True,
    },
    {
        "id": "atbash",
        "name": "Atbash",
        "description": "Reverses the Latin alphabet (A<->Z, a<->z).",
        "category": "Cipher",
        "supportsMagic": True,
    },
    {
        "id": "playfair_decrypt",
        "name": "Playfair Decrypt",
        "description": "Decrypts a 5x5 Playfair digraph cipher using the provided Secret Sigil Key.",
        "category": "Cipher",
        "supportsMagic": False,
    },
    {
        "id": "gunzip",
        "name": "Gunzip",
        "description": "Decompresses Gzip streams (magic bytes 1F 8B).",
        "category": "Compression",
        "supportsMagic": True,
    },
    {
        "id": "gzip",
        "name": "Gzip",
        "description": "Compresses input bytes into a Gzip stream.",
        "category": "Compression",
        "supportsMagic": False,
    },
    {
        "id": "xor_brute_force",
        "name": "XOR Brute Force",
        "description": "Tests single-byte XOR keys (0x01-0xFF) and returns the top-scoring plaintext.",
        "category": "Analysis",
        "supportsMagic": False,
    },
    {
        "id": "from_charcode",
        "name": "From Char Code",
        "description": "Converts space- or comma-separated decimal/hex character codes to text.",
        "category": "Data Format",
        "supportsMagic": True,
    },
    {
        "id": "to_charcode",
        "name": "To Char Code",
        "description": "Converts input bytes into space-separated decimal character codes.",
        "category": "Data Format",
        "supportsMagic": False,
    },
]

_OP_MAP = {op["id"]: op for op in OPERATIONS}


def _rot13(text: str) -> str:
    return text.translate(
        str.maketrans(
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
            "NOPQRSTUVWXYZABCDEFGHIJKLMnopqrstuvwxyzabcdefghijklm",
        )
    )


def _rot47(text: str) -> str:
    return "".join(
        chr(33 + ((ord(ch) - 33 + 47) % 94)) if 33 <= ord(ch) <= 126 else ch
        for ch in text
    )


def _atbash(text: str) -> str:
    out = []
    for ch in text:
        if "A" <= ch <= "Z":
            out.append(chr(ord("Z") - (ord(ch) - ord("A"))))
        elif "a" <= ch <= "z":
            out.append(chr(ord("z") - (ord(ch) - ord("a"))))
        else:
            out.append(ch)
    return "".join(out)


def _is_base32(text: str) -> bool:
    cleaned = re.sub(r"\s+", "", text)
    return (
        len(cleaned) >= 8
        and len(cleaned) % 8 == 0
        and all(c in _BASE32_ALPHABET for c in cleaned)
    )


def _decode_base58(text: str) -> bytes:
    if not text or not all(c in _BASE58_ALPHABET for c in text):
        raise ValueError("Invalid Base58BTC input.")
    num = 0
    for ch in text:
        num = num * 58 + _BASE58_ALPHABET.index(ch)
    res = num.to_bytes((num.bit_length() + 7) // 8, "big") if num > 0 else b""
    pad = len(text) - len(text.lstrip("1"))
    return b"\x00" * pad + res


def _looks_like_english(text: str) -> bool:
    words = set(re.findall(r"[a-z]+", text.lower()))
    return bool(words & _COMMON_WORDS)


def get_diagnostics() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "guptlekh-python-backend",
        "backendMode": "real",
        "runtime": f"Python {platform.python_version()}",
        "calculatorFile": "backend/calculator.py",
        "libraries": {
            "base64": True,
            "zlib": True,
            "urllib": True,
            "re": True,
        },
        "issues": [],
    }


def get_operations() -> List[Dict[str, Any]]:
    return [dict(op) for op in OPERATIONS]


def classify_input(
    data: str,
    key: Optional[str] = None,
    iv: Optional[str] = None,
    nonce: Optional[str] = None,
    aad: str = "",
) -> Dict[str, Any]:
    _ = (iv, nonce, aad)
    started = time.perf_counter()
    verdict = _classifier.identify(data, key)
    elapsed_ms = round((time.perf_counter() - started) * 1000)
    return {
        "verdict": verdict,
        "elapsedMs": elapsed_ms,
        "backendMode": "real",
    }


def _compute_entropy(raw: bytes) -> float:
    if not raw:
        return 0.0
    counts = [0] * 256
    for b in raw:
        counts[b] += 1
    length = len(raw)
    ent = 0.0
    for c in counts:
        if c:
            p = c / length
            ent -= p * math.log2(p)
    return ent


def _printable_ratio(text: str) -> float:
    if not text:
        return 0.0
    ok = sum(1 for ch in text if ch.isprintable() or ch in "\t\n\r")
    return ok / len(text)


def _score_bytes(raw: bytes, depth: int) -> Tuple[int, str, bool, float, float]:
    entropy = _compute_entropy(raw)
    try:
        text = raw.decode("utf-8")
        is_utf8 = True
    except UnicodeDecodeError:
        text = raw.decode("utf-8", errors="replace")
        is_utf8 = False

    pr = _printable_ratio(text)
    if not raw:
        return 0, "", False, 0.0, 0.0
    if not is_utf8:
        return max(5, min(20, round(pr * 20))), text, False, pr, entropy

    score = 34.0 + pr * 28.0
    if entropy <= 5.2:
        score += 16.0
    elif entropy <= 6.0:
        score += 16.0 * (1.0 - (entropy - 5.2) / 0.8)
    else:
        score -= min(15.0, (entropy - 6.0) * 8.0)

    trimmed = text.strip()
    is_json = False
    if (trimmed.startswith("{") and trimmed.endswith("}")) or (
        trimmed.startswith("[") and trimmed.endswith("]")
    ):
        try:
            json.loads(trimmed)
            is_json = True
        except Exception:
            pass

    if is_json:
        score += 22.0
    elif _looks_like_english(text):
        score += 20.0
    else:
        letters = re.findall(r"[a-zA-Z]", text)
        if letters:
            vowels = sum(1 for c in letters if c.lower() in "aeiouy")
            vr = vowels / len(letters)
            # Spaceless random ciphertext shouldn't outscore real classifier verdicts
            has_spaces = " " in trimmed
            if has_spaces and 0.24 <= vr <= 0.55:
                score += 8.0
            else:
                score -= 10.0

    score -= max(0, depth - 1) * 1.5
    if pr < 0.85:
        score *= pr

    return max(0, min(100, round(score))), text, True, pr, entropy


def _exec_step_bytes(
    raw: bytes,
    step: Dict[str, Any],
    key: Optional[str] = None,
) -> bytes:
    op_id = step.get("operationId", "")
    args = step.get("args") or {}

    if op_id == "universal_classify":
        text = raw.decode("utf-8", errors="replace")
        return _classifier.identify(text, key).encode("utf-8")

    if op_id == "from_base64":
        text = raw.decode("utf-8")
        cleaned = re.sub(r"\s+", "", text).replace("-", "+").replace("_", "/")
        if not cleaned or len(cleaned) % 4 == 1:
            raise ValueError("Invalid Base64 length.")
        padded = cleaned + "=" * (-len(cleaned) % 4)
        return base64.b64decode(padded, validate=True)

    if op_id == "to_base64":
        return base64.b64encode(raw)

    if op_id == "from_hex":
        text = raw.decode("utf-8")
        cleaned = re.sub(r"[\s:,\-_]+", "", text.replace("0x", "").replace("0X", ""))
        if not cleaned or len(cleaned) % 2 != 0:
            raise ValueError("Invalid Hex length.")
        return bytes.fromhex(cleaned)

    if op_id == "to_hex":
        delim_opt = args.get("delimiter", "None")
        delim = " " if delim_opt == "Space" else ":" if delim_opt == "Colon" else ""
        return delim.join(f"{b:02x}" for b in raw).encode("utf-8")

    if op_id == "url_decode":
        text = raw.decode("utf-8")
        return urllib.parse.unquote_plus(text).encode("utf-8")

    if op_id == "url_encode":
        text = raw.decode("utf-8")
        return urllib.parse.quote(text, safe="").encode("utf-8")

    if op_id == "html_unescape":
        text = raw.decode("utf-8")
        return html.unescape(text).encode("utf-8")

    if op_id == "from_base32":
        text = re.sub(r"\s+", "", raw.decode("utf-8"))
        return base64.b32decode(text, casefold=False)

    if op_id == "from_base58":
        return _decode_base58(raw.decode("utf-8").strip())

    if op_id == "rot13":
        return _rot13(raw.decode("utf-8")).encode("utf-8")

    if op_id == "rot47":
        return _rot47(raw.decode("utf-8")).encode("utf-8")

    if op_id == "atbash":
        return _atbash(raw.decode("utf-8")).encode("utf-8")

    if op_id == "playfair_decrypt":
        if not key or not key.strip():
            raise ValueError("Playfair Decrypt requires a key (set Key in Secret Sigils).")
        cleaned_key = "".join(c for c in key if c.isalpha())
        if not cleaned_key:
            raise ValueError("Playfair key must contain alphabetic characters.")
        return _classifier._decrypt_playfair(raw.decode("utf-8"), cleaned_key).encode("utf-8")

    if op_id == "gunzip":
        if not raw.startswith(b"\x1f\x8b"):
            raise ValueError("Input does not start with Gzip magic bytes (1F 8B).")
        return zlib.decompress(raw, 16 + zlib.MAX_WBITS)

    if op_id == "gzip":
        comp = zlib.compressobj(wbits=16 + zlib.MAX_WBITS)
        return comp.compress(raw) + comp.flush()

    if op_id == "from_charcode":
        tokens = [t for t in re.split(r"[\s,;]+", raw.decode("utf-8").strip()) if t]
        if not tokens:
            raise ValueError("Empty char code input.")
        chars = []
        for tok in tokens:
            if re.match(r"^0x[0-9a-fA-F]+$", tok):
                code = int(tok, 16)
            elif tok.isdigit():
                code = int(tok, 10)
            else:
                raise ValueError(f"Invalid char code token: {tok}")
            chars.append(chr(code))
        return "".join(chars).encode("utf-8")

    if op_id == "to_charcode":
        return " ".join(str(b) for b in raw).encode("utf-8")

    if op_id == "xor_brute_force":
        best_key = 0
        best_score = -1
        best_out = raw
        for k in range(1, 256):
            cand = bytes(b ^ k for b in raw)
            sc, _, is_utf8, _, _ = _score_bytes(cand, 1)
            if is_utf8 and sc > best_score:
                best_score = sc
                best_key = k
                best_out = cand
        text = best_out.decode("utf-8", errors="replace")
        return f"[XOR Key 0x{best_key:02x} | Score {best_score}%]\n{text}".encode("utf-8")

    raise ValueError(f"Unknown operation: {op_id}")


def execute_recipe_calculation(
    data: str,
    recipe: Dict[str, Any],
    key: Optional[str] = None,
    iv: Optional[str] = None,
    nonce: Optional[str] = None,
    aad: str = "",
) -> Dict[str, Any]:
    _ = (iv, nonce, aad)
    started = time.perf_counter()
    steps = recipe.get("steps") if isinstance(recipe, dict) else []
    if not steps:
        return {
            "output": data,
            "elapsedMs": round((time.perf_counter() - started) * 1000),
        }

    current = data.encode("utf-8")
    for step in steps:
        current = _exec_step_bytes(current, step, key=key)

    return {
        "output": current.decode("utf-8", errors="replace"),
        "elapsedMs": round((time.perf_counter() - started) * 1000),
    }


def _candidate_ops(raw: bytes, last_op: Optional[str], intensive: bool) -> List[str]:
    if raw.startswith(b"\x1f\x8b"):
        return ["gunzip"]

    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        return []

    trimmed = text.strip()
    if not trimmed:
        return []

    ops: List[str] = []
    if "%" in trimmed and re.search(r"%[0-9A-Fa-f]{2}", trimmed) and last_op != "url_decode":
        ops.append("url_decode")
    if "&" in trimmed and ";" in trimmed and re.search(r"&(?:#\d+|#x[0-9A-Fa-f]+|[A-Za-z0-9]+);", trimmed) and last_op != "html_unescape":
        ops.append("html_unescape")
    cleaned_hex = re.sub(r"[\s:,\-_]+", "", trimmed.replace("0x", "").replace("0X", ""))
    if len(cleaned_hex) >= 4 and len(cleaned_hex) % 2 == 0 and re.match(r"^[0-9a-fA-F]+$", cleaned_hex):
        ops.append("from_hex")
    cleaned_b64 = re.sub(r"\s+", "", trimmed)
    if (
        len(cleaned_b64) >= 4
        and len(cleaned_b64) % 4 != 1
        and re.match(r"^[A-Za-z0-9+/_-]+={0,2}$", cleaned_b64)
        and not (len(cleaned_b64) < 8 and "=" not in cleaned_b64 and cleaned_b64.islower())
    ):
        ops.append("from_base64")
    if _is_base32(cleaned_b64):
        ops.append("from_base32")
    tokens = [t for t in re.split(r"[\s,;]+", trimmed) if t]
    if len(tokens) >= 3 and all(re.match(r"^(0x[0-9a-fA-F]{1,4}|\d{1,4})$", t) for t in tokens):
        ops.append("from_charcode")
    if last_op != "rot13" and len(re.findall(r"[A-Za-z]", trimmed)) >= 3:
        ops.append("rot13")
    if intensive and last_op != "rot47":
        ops.append("rot47")
    if intensive and last_op != "atbash" and len(re.findall(r"[A-Za-z]", trimmed)) >= 3:
        ops.append("atbash")
    return ops


def run_magic_calculation(request: Dict[str, Any]) -> Dict[str, Any]:
    started = time.perf_counter()
    data = str(request.get("input") or "")
    depth = max(1, min(5, int(request.get("depth") or 3)))
    intensive = bool(request.get("intensive", False))
    key = request.get("key") or None

    if not data.strip():
        return {
            "results": [],
            "detectedEncoding": "Empty",
            "classifierVerdict": "Empty input",
            "elapsedMs": round((time.perf_counter() - started) * 1000),
            "backendMode": "real",
        }

    # 1. Run CyberChefUniversalClassifier directly
    verdict = _classifier.identify(data, key)
    detected_label = verdict.split("(")[0].replace("This is ", "").strip()

    best_by_output: Dict[str, Dict[str, Any]] = {}

    if not verdict.startswith("Generic text or unrecognized"):
        verdict_bytes = verdict.encode("utf-8")
        ent = _compute_entropy(verdict_bytes)
        pr = _printable_ratio(verdict)
        is_decoded = any(
            marker in verdict
            for marker in ("Decoded:", "Decrypted:", "Sample Decryption:")
        )
        conf = 92 if is_decoded else 86
        best_by_output[verdict] = {
            "recipe": {
                "id": "universal_classify",
                "steps": [
                    {
                        "operationId": "universal_classify",
                        "operationName": "Universal Classifier",
                    }
                ],
            },
            "confidence": conf,
            "preview": verdict[:200] + ("…" if len(verdict) > 200 else ""),
            "fullOutput": verdict,
            "metrics": {
                "isValidUtf8": True,
                "printableRatio": round(pr, 3),
                "entropy": round(ent, 3),
            },
        }

    # 2. Multi-layer BFS decoding (Base64 -> Gunzip, Hex -> ROT13, etc.)
    initial_bytes = data.encode("utf-8")
    visited: Dict[bytes, int] = {initial_bytes: 0}
    queue: List[Tuple[bytes, List[Dict[str, Any]]]] = [(initial_bytes, [])]
    max_nodes = 320 if intensive else 180
    explored = 0

    while queue and explored < max_nodes:
        cur_bytes, steps = queue.pop(0)
        if len(steps) >= depth:
            continue
        last_op = steps[-1]["operationId"] if steps else None
        for op_id in _candidate_ops(cur_bytes, last_op, intensive):
            if explored >= max_nodes:
                break
            explored += 1
            op_meta = _OP_MAP.get(op_id)
            if not op_meta:
                continue
            step = {"operationId": op_id, "operationName": op_meta["name"]}
            try:
                nxt = _exec_step_bytes(cur_bytes, step, key=key)
            except Exception:
                continue
            if not nxt or nxt == cur_bytes:
                continue
            nxt_steps = [*steps, step]
            nxt_depth = len(nxt_steps)
            prev_depth = visited.get(nxt)
            if prev_depth is not None and prev_depth <= nxt_depth:
                continue
            visited[nxt] = nxt_depth

            conf, text, is_utf8, pr, ent = _score_bytes(nxt, nxt_depth)
            if is_utf8 and text.strip():
                existing = best_by_output.get(text)
                candidate = {
                    "recipe": {
                        "id": "__".join(s["operationId"] for s in nxt_steps),
                        "steps": nxt_steps,
                    },
                    "confidence": conf,
                    "preview": text[:200] + ("…" if len(text) > 200 else ""),
                    "fullOutput": text,
                    "metrics": {
                        "isValidUtf8": True,
                        "printableRatio": round(pr, 3),
                        "entropy": round(ent, 3),
                    },
                }
                if (
                    existing is None
                    or candidate["confidence"] > existing["confidence"]
                    or (
                        candidate["confidence"] == existing["confidence"]
                        and len(nxt_steps) < len(existing["recipe"]["steps"])
                    )
                ):
                    best_by_output[text] = candidate

            if nxt_depth < depth:
                queue.append((nxt, nxt_steps))

    ranked = sorted(
        (r for r in best_by_output.values() if r["confidence"] >= 25),
        key=lambda r: (-r["confidence"], len(r["recipe"]["steps"])),
    )[:5]

    for idx, item in enumerate(ranked, start=1):
        item["rank"] = idx

    return {
        "results": ranked,
        "detectedEncoding": detected_label or "UTF-8 Text",
        "classifierVerdict": verdict,
        "elapsedMs": round((time.perf_counter() - started) * 1000),
        "backendMode": "real",
    }


if __name__ == "__main__":
    classifier = CyberChefUniversalClassifier()

    print("========================================")
    print("    CyberChef Universal Classifier      ")
    print("========================================")

    while True:
        try:
            user_input = input("\n[?] Enter string (or 'exit' to quit): ").strip()
            if not user_input or user_input.lower() == "exit":
                break

            user_key = input("[?] Enter cipher key if applicable (press Enter to skip): ").strip()
            key_arg = user_key if user_key else None

            result = classifier.identify(user_input, key_arg)
            print(f'\n[+] Output: "{result}"')
            print("=" * 40)
        except KeyboardInterrupt:
            break
