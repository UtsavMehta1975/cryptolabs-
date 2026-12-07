"""
===============================================================================
SINGLE CALCULATION FILE — `backend/calculator.py`
===============================================================================
Complete Identification AND Decoding Engine for गुप्तLEKH.

Provides BOTH:
  - `CyberChefUniversalClassifier.decode(data, key=None, iv=None, nonce=None, aad="", max_depth=3)`
      -> Returns PURE decoded plaintext + algorithm + operation chain + confidence
  - `CyberChefUniversalClassifier.identify(data, key=None, iv=None, nonce=None, aad="")`
      -> Returns human-readable verdict string backed by `decode()`

Supports:
  - Encodings: Base64, Base64URL, Base32, Base32Hex, Base58BTC, Hex, URL,
               HTML Entities, Binary, Octal, Decimal Char Codes, Morse,
               Quoted-Printable, JSON Unescape, UTF-16LE/BE
  - Compression: GZIP, ZLIB, Raw DEFLATE, BZIP2, XZ/LZMA (+ Zstd/LZ4/Brotli if installed)
  - Classical Ciphers (Keyed): Playfair, Vigenere, Beaufort, Autokey, Gronsfeld,
                               Columnar Transposition, Monoalphabetic, Rail Fence,
                               Scytale, Caesar, Affine, XOR
  - Classical Ciphers (Keyless): ROT13, ROT47, Atbash, Caesar (25 shifts),
                                 Affine (312 pairs), Rail Fence (2..8),
                                 Scytale (2..8), Single-Byte XOR (255 keys)
  - Modern Ciphers (Keyed): AES-128/192/256-GCM/CBC/CTR/ECB, ChaCha20-Poly1305, RSA-OAEP
  - One-Way Hashes & Formats: MD5, SHA-1, SHA-224, SHA-256, SHA-384, SHA-512,
                              bcrypt, Argon2, JWE, PEM, OpenPGP
===============================================================================
"""

from __future__ import annotations

import base64
import binascii  # noqa: F401
import bz2
import html
import io
import json
import lzma
import math
import platform
import quopri
import re
import string
import time
import urllib.parse
import zipfile
import zlib
from typing import Any, Dict, List, Optional, Tuple

try:
    from Crypto.Cipher import AES, ChaCha20_Poly1305, PKCS1_OAEP
    from Crypto.PublicKey import RSA

    PYCRYPTODOME_AVAILABLE = True
except ImportError:
    PYCRYPTODOME_AVAILABLE = False

try:
    import zstandard as zstd

    ZSTD_AVAILABLE = True
except ImportError:
    ZSTD_AVAILABLE = False

try:
    import lz4.frame as lz4_frame

    LZ4_AVAILABLE = True
except ImportError:
    LZ4_AVAILABLE = False

try:
    import brotli

    BROTLI_AVAILABLE = True
except ImportError:
    BROTLI_AVAILABLE = False


ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567="
BASE32HEX_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUV="
AFFINE_COPRIMES = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25]

MORSE_TO_CHAR = {
    ".-": "A", "-...": "B", "-.-.": "C", "-..": "D", ".": "E",
    "..-.": "F", "--.": "G", "....": "H", "..": "I", ".---": "J",
    "-.-": "K", ".-..": "L", "--": "M", "-.": "N", "---": "O",
    ".--.": "P", "--.-": "Q", ".-.": "R", "...": "S", "-": "T",
    "..-": "U", "...-": "V", ".--": "W", "-..-": "X", "-.--": "Y",
    "--..": "Z", "-----": "0", ".----": "1", "..---": "2", "...--": "3",
    "....-": "4", ".....": "5", "-....": "6", "--...": "7", "---..": "8",
    "----.": "9", "/": " ",
}


class CyberChefUniversalClassifier:
    def __init__(self):
        self.common_words = {
            "the", "and", "this", "that", "is", "are", "was", "were", "have", "has",
            "not", "but", "from", "they", "will", "with", "you", "for", "can", "all",
            "cipher", "secret", "hello", "world", "meeting", "take", "place", "at",
            "midnight", "attack", "dawn", "message", "code", "key", "flag", "test",
            "over", "quick", "brown", "fox", "jumps", "lazy", "dog", "crypto",
            "cryptography", "plain", "text", "data", "security", "network", "system",
            "flee", "once", "bridge", "river", "oracle", "sphinx", "quartz", "zebra",
            "judges", "jupiter", "jumped", "vexing", "welcome", "ready", "status",
        }
        self.common_bigrams = {
            "TH", "HE", "IN", "ER", "AN", "RE", "ND", "AT", "ON", "NT",
            "HA", "ES", "ST", "EN", "ED", "TO", "IT", "OU", "EA", "HI",
            "IS", "OR", "TI", "AS", "TE", "ET", "NG", "OF", "AL", "DE",
        }

    # ======================================================================
    # PUBLIC API: TOTAL DECODE & IDENTIFY
    # ======================================================================

    def decode(
        self,
        data: str,
        key: Optional[str] = None,
        iv: Optional[str] = None,
        nonce: Optional[str] = None,
        aad: str = "",
        max_depth: int = 3,
    ) -> Dict[str, Any]:
        """
        Total universal decoder: identifies AND decodes/decrypts encodings,
        compression streams, classical ciphers (keyed & keyless), and modern
        ciphers (AES-GCM/CBC/CTR/ECB, ChaCha20-Poly1305, RSA-OAEP), including
        recursive multi-layer decoding up to `max_depth`.
        """
        started = time.perf_counter()
        if not data or not data.strip():
            return {
                "decoded": "",
                "algorithm": "Empty",
                "steps": [],
                "confidence": 0,
                "key_used": None,
                "key_required": False,
                "identified_only": True,
                "summary": "Empty input",
                "alternatives": [],
                "elapsedMs": 0,
            }

        cleaned = data.strip()
        key_clean = key.strip() if key and key.strip() else None
        iv_clean = iv.strip() if iv and iv.strip() else None
        nonce_clean = nonce.strip() if nonce and nonce.strip() else None
        aad_clean = aad or ""

        # 1. Non-decodable structured formats & one-way hashes
        structured = self._identify_structured_or_hash(cleaned)
        if structured:
            alg_name, summary = structured
            return {
                "decoded": cleaned,
                "algorithm": alg_name,
                "steps": [alg_name],
                "confidence": 95,
                "key_used": None,
                "key_required": False,
                "identified_only": True,
                "summary": summary,
                "alternatives": [],
                "elapsedMs": round((time.perf_counter() - started) * 1000),
            }

        # 2. Modern Key-Aware Decryption (AES-GCM/CTR/CBC/ECB, ChaCha20-Poly1305, RSA-OAEP)
        if key_clean:
            modern = self._decode_modern(cleaned, key_clean, iv_clean, nonce_clean, aad_clean)
            if modern:
                alg_name, plaintext, authenticated = modern
                return {
                    "decoded": plaintext,
                    "algorithm": alg_name,
                    "steps": [alg_name],
                    "confidence": 99 if authenticated else 88,
                    "key_used": key_clean,
                    "key_required": False,
                    "identified_only": False,
                    "summary": f"This is {alg_name} (Decrypted: {plaintext})",
                    "alternatives": [],
                    "elapsedMs": round((time.perf_counter() - started) * 1000),
                }

        # 3. Keyed Classical Cipher Decoding (Playfair, Vigenere, Beaufort, Autokey,
        #    Gronsfeld, Columnar, Monoalphabetic, Rail Fence, Scytale, Caesar, Affine, XOR)
        if key_clean:
            keyed_candidates = self._decode_keyed_classical(cleaned, key_clean)
            if keyed_candidates:
                best = keyed_candidates[0]
                return {
                    "decoded": best["decoded"],
                    "algorithm": best["algorithm"],
                    "steps": [best["algorithm"]],
                    "confidence": best["confidence"],
                    "key_used": key_clean,
                    "key_required": False,
                    "identified_only": False,
                    "summary": f"This is {best['algorithm']} cipher (Decrypted: {best['decoded']}, Key: {key_clean})",
                    "alternatives": keyed_candidates[1:5],
                    "elapsedMs": round((time.perf_counter() - started) * 1000),
                }

        # 4. Recursive Multi-Layer Decoding (Encodings + Compression + Keyless Classical)
        layers_result = self._decode_recursive(cleaned, max_depth=max(1, min(5, max_depth)))
        if layers_result:
            best = layers_result[0]
            chain_label = " -> ".join(best["steps"])
            return {
                "decoded": best["decoded"],
                "algorithm": chain_label,
                "steps": best["steps"],
                "confidence": best["confidence"],
                "key_used": best.get("key_used"),
                "key_required": False,
                "identified_only": False,
                "summary": f"This is {chain_label} (Decoded: {best['decoded']})",
                "alternatives": layers_result[1:5],
                "elapsedMs": round((time.perf_counter() - started) * 1000),
            }

        # 5. Keyless Playfair structural detection (cannot decrypt without key)
        if self._is_playfair_candidate(cleaned, strict=True):
            return {
                "decoded": cleaned,
                "algorithm": "Playfair (Key Required)",
                "steps": ["Playfair Detection"],
                "confidence": 82,
                "key_used": None,
                "key_required": True,
                "identified_only": True,
                "summary": "This is likely a Playfair cipher (key required for decryption)",
                "alternatives": [],
                "elapsedMs": round((time.perf_counter() - started) * 1000),
            }

        return {
            "decoded": data,
            "algorithm": "Plaintext / Unrecognized",
            "steps": [],
            "confidence": 0,
            "key_used": None,
            "key_required": False,
            "identified_only": True,
            "summary": f"Generic text or unrecognized cipher pattern: {data}",
            "alternatives": [],
            "elapsedMs": round((time.perf_counter() - started) * 1000),
        }

    def identify(
        self,
        data: str,
        key: Optional[str] = None,
        iv: Optional[str] = None,
        nonce: Optional[str] = None,
        aad: str = "",
    ) -> str:
        """Human-readable summary backed by the full `decode()` engine."""
        res = self.decode(data, key=key, iv=iv, nonce=nonce, aad=aad)
        return res["summary"]

    # ======================================================================
    # 1. STRUCTURED FORMATS & ONE-WAY HASHES
    # ======================================================================

    def _identify_structured_or_hash(self, cleaned: str) -> Optional[Tuple[str, str]]:
        if "-----BEGIN PGP " in cleaned and "-----END PGP " in cleaned:
            return "OpenPGP Armor", "This is OpenPGP Armor format"
        if re.search(r"-----BEGIN [A-Z0-9 ]+-----", cleaned) and re.search(r"-----END [A-Z0-9 ]+-----", cleaned):
            return "PEM", "This is PEM format"
        if self._is_jwe(cleaned):
            return "JWE", "This is JWE (JSON Web Encryption) compact token"
        if re.match(r"^\$argon2[a-z0-9]+\$v=\d+\$m=\d+,t=\d+,p=\d+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$", cleaned):
            return "Argon2 Hash", "This is Argon2 PHC hash string"
        if re.match(r"^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$", cleaned):
            return "bcrypt Hash", "This is bcrypt (MCF) hash"
        hash_type = self._identify_hash(cleaned)
        if hash_type:
            return f"Hash ({hash_type})", f"This is a Hash ({hash_type})"
        return None

    def _is_jwe(self, text: str) -> bool:
        parts = text.split(".")
        if len(parts) != 5 or not all(parts):
            return False
        try:
            header_b64 = parts[0] + "=" * (-len(parts[0]) % 4)
            header_json = json.loads(base64.urlsafe_b64decode(header_b64).decode("utf-8"))
            return isinstance(header_json, dict) and ("alg" in header_json or "enc" in header_json)
        except Exception:
            return False

    def _identify_hash(self, data: str) -> Optional[str]:
        cleaned = data.lower().strip()
        if not re.match(r"^[0-9a-f]+$", cleaned):
            return None
        return {
            32: "MD5",
            40: "SHA-1",
            56: "SHA-224",
            64: "SHA-256",
            96: "SHA-384",
            128: "SHA-512",
        }.get(len(cleaned))

    # ======================================================================
    # 2. MODERN CIPHER DECRYPTION (AES-GCM/CTR/CBC/ECB, ChaCha20, RSA-OAEP)
    # ======================================================================

    def _decode_blob(self, text: str) -> Optional[bytes]:
        if self._is_hex(text):
            return self._parse_hex_bytes(text)
        try:
            compact = re.sub(r"\s+", "", text).replace("-", "+").replace("_", "/")
            if len(compact) % 4 == 1:
                return None
            padded = compact + "=" * (-len(compact) % 4)
            return base64.b64decode(padded, validate=True)
        except Exception:
            return None

    def _decode_modern(
        self, data: str, key: str, iv: Optional[str], nonce: Optional[str], aad: str
    ) -> Optional[Tuple[str, str, bool]]:
        if not PYCRYPTODOME_AVAILABLE:
            return None

        # RSA-OAEP PEM private key
        if "BEGIN RSA PRIVATE KEY" in key or "BEGIN PRIVATE KEY" in key:
            raw = self._decode_blob(data)
            if raw is not None:
                try:
                    rsa_key = RSA.import_key(key)
                    pt_bytes = PKCS1_OAEP.new(rsa_key).decrypt(raw)
                    return "RSA-OAEP", self._bytes_to_display(pt_bytes), True
                except Exception:
                    return None

        try:
            key_bytes = bytes.fromhex(key)
        except ValueError:
            key_bytes = key.encode("utf-8")

        raw = self._decode_blob(data)
        if raw is None:
            return None

        if nonce:
            try:
                nonce_bytes = bytes.fromhex(nonce)
            except ValueError:
                nonce_bytes = nonce.encode("utf-8")

            # ChaCha20-Poly1305 (32-byte key, 12-byte nonce, 16-byte tag appended)
            if len(key_bytes) == 32 and len(nonce_bytes) == 12 and len(raw) >= 16:
                try:
                    ct, tag = raw[:-16], raw[-16:]
                    cipher = ChaCha20_Poly1305.new(key=key_bytes, nonce=nonce_bytes)
                    if aad:
                        cipher.update(aad.encode("utf-8"))
                    pt_bytes = cipher.decrypt_and_verify(ct, tag)
                    return "ChaCha20-Poly1305", self._bytes_to_display(pt_bytes), True
                except Exception:
                    pass

            # AES-GCM (16/24/32-byte key, 12-byte nonce, 16-byte tag appended)
            if len(key_bytes) in (16, 24, 32) and len(raw) >= 16:
                try:
                    ct, tag = raw[:-16], raw[-16:]
                    cipher = AES.new(key_bytes, AES.MODE_GCM, nonce=nonce_bytes)
                    if aad:
                        cipher.update(aad.encode("utf-8"))
                    pt_bytes = cipher.decrypt_and_verify(ct, tag)
                    return f"AES-{len(key_bytes) * 8}-GCM", self._bytes_to_display(pt_bytes), True
                except Exception:
                    pass

            # AES-CTR
            if len(key_bytes) in (16, 24, 32):
                try:
                    cipher = AES.new(key_bytes, AES.MODE_CTR, nonce=nonce_bytes)
                    pt_bytes = cipher.decrypt(raw)
                    pt = self._decode_clean_utf8(pt_bytes)
                    if pt is not None:
                        return f"AES-{len(key_bytes) * 8}-CTR", pt, False
                except Exception:
                    pass

        if iv and len(key_bytes) in (16, 24, 32) and len(raw) % 16 == 0:
            try:
                iv_bytes = bytes.fromhex(iv)
            except ValueError:
                iv_bytes = iv.encode("utf-8")
            if len(iv_bytes) == 16:
                try:
                    cipher = AES.new(key_bytes, AES.MODE_CBC, iv_bytes)
                    padded = cipher.decrypt(raw)
                    pad_len = padded[-1]
                    if 1 <= pad_len <= 16 and padded[-pad_len:] == bytes([pad_len]) * pad_len:
                        pt_bytes = padded[:-pad_len]
                        return f"AES-{len(key_bytes) * 8}-CBC", self._bytes_to_display(pt_bytes), False
                except Exception:
                    pass

        if len(key_bytes) in (16, 24, 32) and len(raw) % 16 == 0 and not iv and not nonce:
            try:
                cipher = AES.new(key_bytes, AES.MODE_ECB)
                padded = cipher.decrypt(raw)
                pad_len = padded[-1]
                if 1 <= pad_len <= 16 and padded[-pad_len:] == bytes([pad_len]) * pad_len:
                    pt_bytes = padded[:-pad_len]
                    pt = self._decode_clean_utf8(pt_bytes)
                    if pt is not None:
                        return f"AES-{len(key_bytes) * 8}-ECB", pt, False
            except Exception:
                pass

        return None

    def _bytes_to_display(self, raw: bytes) -> str:
        clean = self._decode_clean_utf8(raw)
        return clean if clean is not None else raw.hex()

    # ======================================================================
    # 3. KEYED CLASSICAL CIPHER DECODERS
    # ======================================================================

    def _decode_keyed_classical(self, data: str, key: str) -> List[Dict[str, Any]]:
        candidates: List[Dict[str, Any]] = []

        def add(alg: str, dec: str, bonus: int = 0):
            if not dec or dec == data:
                return
            score = self._score_plaintext_english(dec) + bonus
            candidates.append({
                "algorithm": alg,
                "decoded": dec,
                "confidence": max(20, min(98, score)),
            })

        # Numeric key -> Caesar shift, Rail Fence, Scytale, Gronsfeld
        if key.isdigit():
            n = int(key)
            if 1 <= n <= 25:
                add(f"Caesar (shift={n})", self._decrypt_caesar(data, n))
            if 2 <= n <= min(12, max(2, len(data) - 1)):
                add(f"Rail Fence (rails={n})", self._decrypt_rail_fence(data, n))
                add(f"Scytale (rows={n})", self._decrypt_scytale(data, n))
            if len(key) >= 2:
                add("Gronsfeld", self._decrypt_gronsfeld(data, key))

        # Affine key like "3,5" or "a=3,b=5"
        aff_match = re.match(r"^(?:a\s*=\s*)?(\d+)\s*[,:\s]+\s*(?:b\s*=\s*)?(\d+)$", key.strip(), re.I)
        if aff_match:
            a, b = int(aff_match.group(1)), int(aff_match.group(2))
            if a in AFFINE_COPRIMES:
                add(f"Affine (a={a}, b={b})", self._decrypt_affine(data, a, b), bonus=10)

        # Repeating-key XOR on hex/base64 bytes
        raw_blob = self._decode_blob(data)
        if raw_blob is not None and len(raw_blob) >= 2:
            try:
                key_bytes = bytes.fromhex(key) if self._is_hex(key) else key.encode("utf-8")
                if key_bytes:
                    xored = bytes(raw_blob[i] ^ key_bytes[i % len(key_bytes)] for i in range(len(raw_blob)))
                    clean = self._decode_clean_utf8(xored)
                    if clean is not None:
                        add("XOR", clean, bonus=12)
            except Exception:
                pass

        # Alphabetic keys -> Playfair, Vigenere, Beaufort, Autokey, Columnar, Monoalphabetic
        alpha_key = "".join(c for c in key if c.isalpha())
        if alpha_key:
            if self._is_playfair_candidate(data):
                pf = self._decrypt_playfair(data, alpha_key)
                if pf:
                    add("Playfair", pf, bonus=6 if self._looks_like_english(pf) else 0)

            add("Vigenere", self._decrypt_vigenere(data, alpha_key))
            add("Beaufort", self._decrypt_beaufort(data, alpha_key))
            add("Autokey", self._decrypt_autokey(data, alpha_key))

            if len(alpha_key) >= 2 and len(alpha_key) <= 20:
                add("Columnar Transposition", self._decrypt_columnar(data, alpha_key))

            if len(alpha_key) == 26 and len(set(alpha_key.upper())) == 26:
                add("Monoalphabetic", self._decrypt_monoalphabetic(data, alpha_key.upper()), bonus=12)
            else:
                add("Monoalphabetic", self._decrypt_monoalphabetic(data, self._keyed_alphabet(alpha_key)))

        candidates.sort(key=lambda c: -c["confidence"])
        return candidates

    # ======================================================================
    # 4. RECURSIVE MULTI-LAYER DECODING (ENCODINGS + COMPRESSION + KEYLESS)
    # ======================================================================

    def _decode_single_encoding_or_compression(self, raw: bytes) -> List[Tuple[str, bytes, Optional[str]]]:
        """Returns list of (step_label, decoded_bytes, key_used)."""
        out: List[Tuple[str, bytes, Optional[str]]] = []

        # Binary compression magic bytes
        comp = self._decompress_bytes(raw)
        if comp:
            out.append((comp[0], comp[1], None))
            return out

        text = self._decode_clean_utf8(raw)
        if text is None:
            return out
        cleaned = text.strip()
        if not cleaned:
            return out

        # Hex (Base16) — including UTF-16 & single-byte XOR inside hex
        if self._is_hex(cleaned):
            hex_bytes = self._parse_hex_bytes(cleaned)
            # Check compression inside hex dump
            comp_hex = self._decompress_bytes(hex_bytes)
            if comp_hex:
                out.append((f"From Hex -> {comp_hex[0]}", comp_hex[1], None))
            # Check UTF-16
            utf16 = self._try_utf16(hex_bytes)
            if utf16:
                out.append((utf16[0], utf16[1].encode("utf-8"), None))
            # Check clean UTF-8 text
            hex_text = self._decode_clean_utf8(hex_bytes)
            if hex_text is not None:
                out.append(("From Hex", hex_bytes, None))
            # Check single-byte XOR on hex bytes
            xor_hit = self._crack_single_byte_xor(hex_bytes)
            if xor_hit:
                k, dec_str = xor_hit
                out.append((f"From Hex -> XOR (0x{k:02x})", dec_str.encode("utf-8"), f"0x{k:02x}"))

        # URL Percent Encoding
        if "%" in cleaned and re.search(r"%[0-9A-Fa-f]{2}", cleaned):
            unq = urllib.parse.unquote(cleaned)
            if unq != cleaned:
                out.append(("URL Decode", unq.encode("utf-8"), None))

        # HTML Entities
        if "&" in cleaned and ";" in cleaned and re.search(r"&(?:#\d+|#x[0-9A-Fa-f]+|[A-Za-z0-9]+);", cleaned):
            unesc = html.unescape(cleaned)
            if unesc != cleaned:
                out.append(("HTML Entities Decode", unesc.encode("utf-8"), None))

        # JSON Escaped string
        if re.search(r"\\(?:n|r|t|b|f|\\|\"|/|u[0-9A-Fa-f]{4})", cleaned):
            try:
                cand = cleaned if (cleaned.startswith('"') and cleaned.endswith('"')) else f'"{cleaned}"'
                jdec = json.loads(cand)
                if isinstance(jdec, str) and jdec != cleaned:
                    out.append(("JSON Unescape", jdec.encode("utf-8"), None))
            except Exception:
                pass

        # Quoted-Printable
        if "=" in cleaned and re.search(r"=[0-9A-Fa-f]{2}", cleaned):
            try:
                qp = quopri.decodestring(cleaned.encode("ascii"))
                if self._decode_clean_utf8(qp) is not None and qp != raw:
                    out.append(("Quoted-Printable Decode", qp, None))
            except Exception:
                pass

        # Binary (8-bit groups like "01001000 01101001")
        bin_tokens = re.split(r"[\s,]+", cleaned)
        if len(bin_tokens) >= 2 and all(re.match(r"^[01]{8}$", t) for t in bin_tokens):
            b_bytes = bytes(int(t, 2) for t in bin_tokens)
            if self._decode_clean_utf8(b_bytes) is not None:
                out.append(("From Binary", b_bytes, None))

        # Decimal / Hex Char Codes ("72 101 108 108 111")
        cc_tokens = [t for t in re.split(r"[\s,;]+", cleaned) if t]
        if len(cc_tokens) >= 3 and all(re.match(r"^(0x[0-9a-fA-F]{1,4}|\d{2,3})$", t) for t in cc_tokens):
            try:
                codes = [int(t, 16) if t.lower().startswith("0x") else int(t, 10) for t in cc_tokens]
                if all(9 <= c <= 126 for c in codes):
                    cc_str = "".join(chr(c) for c in codes)
                    out.append(("From Char Code", cc_str.encode("utf-8"), None))
            except Exception:
                pass

        # Morse Code
        if re.match(r"^[.\-/\s]+$", cleaned) and ("." in cleaned or "-" in cleaned):
            m_tokens = cleaned.split()
            if len(m_tokens) >= 2 and all(t in MORSE_TO_CHAR for t in m_tokens):
                m_str = "".join(MORSE_TO_CHAR[t] for t in m_tokens)
                out.append(("From Morse Code", m_str.encode("utf-8"), None))

        # Base32
        if self._is_base32(cleaned):
            try:
                compact = re.sub(r"\s+", "", cleaned)
                padded = compact + "=" * (-len(compact) % 8)
                b32 = base64.b32decode(padded, casefold=False)
                if self._decompress_bytes(b32) or self._decode_clean_utf8(b32) is not None:
                    out.append(("From Base32", b32, None))
            except Exception:
                pass

        # Base64 / Base64URL (strict: accept clean UTF-8 OR compressed binary magic bytes)
        if self._is_base64(cleaned) or self._is_base64url(cleaned):
            try:
                is_url = self._is_base64url(cleaned) and not self._is_base64(cleaned)
                compact = re.sub(r"[\r\n\s]+", "", cleaned)
                padded = compact + "=" * (-len(compact) % 4)
                b64_bytes = (
                    base64.urlsafe_b64decode(padded)
                    if is_url
                    else base64.b64decode(padded, validate=True)
                )
                label = "From Base64URL" if is_url else "From Base64"
                if self._decompress_bytes(b64_bytes) or self._decode_clean_utf8(b64_bytes) is not None:
                    out.append((label, b64_bytes, None))
            except Exception:
                pass

        # Base58BTC (only when not already valid spaced English text)
        if " " not in cleaned and self._is_base58btc(cleaned) and len(cleaned) >= 6:
            try:
                b58 = self._decode_base58(cleaned)
                b58_str = self._decode_clean_utf8(b58)
                if b58_str is not None and len(b58_str) >= 3 and self._looks_like_english(b58_str):
                    out.append(("From Base58BTC", b58, None))
            except Exception:
                pass

        return out

    def _decode_keyless_classical(self, text: str) -> List[Tuple[str, str, Optional[str], int]]:
        """Tries keyless classical decoders; returns (label, plaintext, key_used, confidence)."""
        if self._looks_like_english(text):
            return []

        found: List[Tuple[str, str, Optional[str], int]] = []

        # ROT13
        r13 = self._rot13(text)
        if r13 != text and self._looks_like_english(r13):
            found.append(("ROT13", r13, "13", min(96, self._score_plaintext_english(r13) + 6)))

        # ROT47
        r47 = self._rot47(text)
        if r47 != text and self._looks_like_english(r47):
            found.append(("ROT47", r47, "47", min(94, self._score_plaintext_english(r47) + 4)))

        # Atbash
        atb = self._atbash(text)
        if atb != text and self._looks_like_english(atb):
            found.append(("Atbash", atb, None, min(95, self._score_plaintext_english(atb) + 5)))

        # Caesar (all 25 shifts, pick best)
        caesar = self._check_caesar(text)
        if caesar:
            shift, dec = caesar
            if shift != 13:
                found.append((f"Caesar (Shift {shift})", dec, str(shift), min(95, self._score_plaintext_english(dec) + 5)))

        # Affine (all 312 pairs, pick best — require strong confidence to prevent false positives)
        affine = self._check_affine(text)
        if affine:
            a, b, dec = affine
            sc = self._score_plaintext_english(dec)
            if sc >= 68:
                found.append((f"Affine (a={a}, b={b})", dec, f"a={a},b={b}", min(92, sc + 2)))

        # Rail Fence (2..8 rails)
        rf = self._check_rail_fence(text)
        if rf:
            rails, dec = rf
            sc = self._score_plaintext_english(dec)
            if sc >= 65:
                found.append((f"Rail Fence ({rails} rails)", dec, str(rails), min(92, sc + 2)))

        # Scytale (2..8 rows)
        scy = self._check_scytale(text)
        if scy:
            rows, dec = scy
            sc = self._score_plaintext_english(dec)
            if sc >= 65:
                found.append((f"Scytale ({rows} rows)", dec, str(rows), min(92, sc + 2)))

        found.sort(key=lambda item: -item[3])
        return found

    def _decode_recursive(self, data: str, max_depth: int = 3) -> List[Dict[str, Any]]:
        initial = data.encode("utf-8")
        visited = {initial: 0}
        queue: List[Tuple[bytes, List[str], Optional[str]]] = [(initial, [], None)]
        best_by_text: Dict[str, Dict[str, Any]] = {}

        def record(text: str, steps: List[str], key_used: Optional[str], conf: int):
            if not text.strip():
                return
            existing = best_by_text.get(text)
            cand = {
                "decoded": text,
                "steps": steps,
                "key_used": key_used,
                "confidence": max(0, min(100, conf)),
            }
            if (
                existing is None
                or cand["confidence"] > existing["confidence"]
                or (cand["confidence"] == existing["confidence"] and len(steps) < len(existing["steps"]))
            ):
                best_by_text[text] = cand

        explored = 0
        while queue and explored < 160:
            cur_bytes, steps, key_used = queue.pop(0)
            depth = len(steps)

            # Try keyless classical on current readable text (at depth 0 or after encoding layers)
            cur_text = self._decode_clean_utf8(cur_bytes)
            if cur_text is not None and depth < max_depth:
                for label, dec_str, k_used, conf in self._decode_keyless_classical(cur_text)[:2]:
                    record(dec_str, [*steps, label], k_used or key_used, conf - depth)

            if depth >= max_depth:
                continue

            for label, nxt_bytes, k_used in self._decode_single_encoding_or_compression(cur_bytes):
                explored += 1
                if not nxt_bytes or nxt_bytes == cur_bytes:
                    continue
                nxt_steps = [*steps, label]
                nxt_depth = len(nxt_steps)
                prev = visited.get(nxt_bytes)
                if prev is not None and prev <= nxt_depth:
                    continue
                visited[nxt_bytes] = nxt_depth

                nxt_text = self._decode_clean_utf8(nxt_bytes)
                if nxt_text is not None and nxt_text.strip():
                    conf = self._score_plaintext_english(nxt_text)
                    stripped = nxt_text.strip()
                    still_encoded = (
                        " " not in stripped
                        and len(stripped) >= 12
                        and (self._is_base64(stripped) or self._is_hex(stripped) or "%" in stripped)
                    )
                    if self._is_valid_json(nxt_text):
                        conf = max(conf, 96)
                    elif still_encoded:
                        conf = min(conf, 55)
                    else:
                        conf = max(conf, 78)
                    conf -= max(0, nxt_depth - 1) * 1
                    record(nxt_text, nxt_steps, k_used or key_used, conf)

                if nxt_depth < max_depth:
                    queue.append((nxt_bytes, nxt_steps, k_used or key_used))

        ranked = sorted(
            best_by_text.values(),
            key=lambda r: (-r["confidence"], len(r["steps"])),
        )
        return ranked[:5]

    # ======================================================================
    # COMPRESSION HELPERS
    # ======================================================================

    def _decompress_bytes(self, raw: bytes) -> Optional[Tuple[str, bytes]]:
        if not raw or len(raw) < 2:
            return None
        if raw.startswith(b"\x1f\x8b"):
            try:
                return "Gunzip", zlib.decompress(raw, 16 + zlib.MAX_WBITS)
            except Exception:
                return None
        if raw[:2] in (b"\x78\x01", b"\x78\x9c", b"\x78\xda"):
            try:
                return "Zlib Decompress", zlib.decompress(raw)
            except Exception:
                return None
        if raw.startswith(b"BZh") and len(raw) > 3 and chr(raw[3]).isdigit():
            try:
                return "Bzip2 Decompress", bz2.decompress(raw)
            except Exception:
                return None
        if raw.startswith(b"\xfd7zXZ\x00"):
            try:
                return "XZ Decompress", lzma.decompress(raw)
            except Exception:
                return None
        if len(raw) >= 13 and raw[0] == 0x5D:
            try:
                return "LZMA Decompress", lzma.decompress(raw, format=lzma.FORMAT_ALONE)
            except Exception:
                return None
        if raw.startswith(b"\x28\xb5\x2f\xfd") and ZSTD_AVAILABLE:
            try:
                return "Zstd Decompress", zstd.ZstdDecompressor().decompress(raw)
            except Exception:
                return None
        if raw.startswith(b"\x04\x22\x4d\x18") and LZ4_AVAILABLE:
            try:
                return "LZ4 Decompress", lz4_frame.decompress(raw)
            except Exception:
                return None
        if raw.startswith(b"PK\x03\x04"):
            try:
                with zipfile.ZipFile(io.BytesIO(raw)) as zf:
                    parts = []
                    for name in zf.namelist()[:5]:
                        content = zf.read(name).decode("utf-8", errors="replace")
                        parts.append(f"=== {name} ===\n{content}")
                    return "ZIP Extract", "\n".join(parts).encode("utf-8")
            except Exception:
                return None
        if BROTLI_AVAILABLE:
            try:
                dec = brotli.decompress(raw)
                if self._decode_clean_utf8(dec) is not None:
                    return "Brotli Decompress", dec
            except Exception:
                pass
        return None

    # ======================================================================
    # CLASSICAL CIPHER PRIMITIVES
    # ======================================================================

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

    def _decrypt_caesar(self, data: str, shift: int) -> str:
        s = shift % 26
        out = []
        for ch in data:
            if "A" <= ch <= "Z":
                out.append(chr((ord(ch) - 65 - s) % 26 + 65))
            elif "a" <= ch <= "z":
                out.append(chr((ord(ch) - 97 - s) % 26 + 97))
            else:
                out.append(ch)
        return "".join(out)

    def _rot13(self, text: str) -> str:
        return self._decrypt_caesar(text, 13)

    def _rot47(self, text: str) -> str:
        return "".join(
            chr(33 + ((ord(ch) - 33 + 47) % 94)) if 33 <= ord(ch) <= 126 else ch
            for ch in text
        )

    def _atbash(self, text: str) -> str:
        out = []
        for ch in text:
            if "A" <= ch <= "Z":
                out.append(chr(90 - (ord(ch) - 65)))
            elif "a" <= ch <= "z":
                out.append(chr(122 - (ord(ch) - 97)))
            else:
                out.append(ch)
        return "".join(out)

    def _decrypt_affine(self, data: str, a: int, b: int) -> str:
        a_inv = pow(a, -1, 26)
        out = []
        for ch in data:
            if "A" <= ch <= "Z":
                out.append(chr((a_inv * (ord(ch) - 65 - b)) % 26 + 65))
            elif "a" <= ch <= "z":
                out.append(chr((a_inv * (ord(ch) - 97 - b)) % 26 + 97))
            else:
                out.append(ch)
        return "".join(out)

    def _decrypt_vigenere(self, data: str, key: str) -> str:
        k = [ord(c) - 97 for c in key.lower() if "a" <= c <= "z"]
        if not k:
            return data
        out = []
        ki = 0
        for ch in data:
            if ch.isalpha():
                base = 65 if ch.isupper() else 97
                out.append(chr((ord(ch) - base - k[ki % len(k)]) % 26 + base))
                ki += 1
            else:
                out.append(ch)
        return "".join(out)

    def _decrypt_beaufort(self, data: str, key: str) -> str:
        k = [ord(c) - 97 for c in key.lower() if "a" <= c <= "z"]
        if not k:
            return data
        out = []
        ki = 0
        for ch in data:
            if ch.isalpha():
                base = 65 if ch.isupper() else 97
                out.append(chr((k[ki % len(k)] - (ord(ch) - base)) % 26 + base))
                ki += 1
            else:
                out.append(ch)
        return "".join(out)

    def _decrypt_gronsfeld(self, data: str, digits: str) -> str:
        shifts = [int(c) for c in digits if c.isdigit()]
        if not shifts:
            return data
        out = []
        ki = 0
        for ch in data:
            if ch.isalpha():
                base = 65 if ch.isupper() else 97
                out.append(chr((ord(ch) - base - shifts[ki % len(shifts)]) % 26 + base))
                ki += 1
            else:
                out.append(ch)
        return "".join(out)

    def _decrypt_autokey(self, data: str, key: str) -> str:
        ks = [ord(c) - 97 for c in key.lower() if "a" <= c <= "z"]
        if not ks:
            return data
        out = []
        ki = 0
        for ch in data:
            if ch.isalpha():
                base = 65 if ch.isupper() else 97
                p = (ord(ch) - base - ks[ki]) % 26
                out.append(chr(p + base))
                ks.append(p)
                ki += 1
            else:
                out.append(ch)
        return "".join(out)

    def _decrypt_rail_fence(self, text: str, rails: int) -> str:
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
        pos = [0] * rails
        out = []
        for r in pattern:
            out.append(rows[r][pos[r]])
            pos[r] += 1
        return "".join(out)

    def _decrypt_scytale(self, text: str, rows: int) -> str:
        n = len(text)
        if rows <= 1 or rows >= n:
            return text
        cols = (n + rows - 1) // rows
        out = [""] * n
        idx = 0
        for c in range(cols):
            for r in range(rows):
                p = r * cols + c
                if p < n:
                    out[p] = text[idx]
                    idx += 1
        return "".join(out)

    def _decrypt_columnar(self, text: str, keyword: str) -> str:
        k = keyword.upper()
        width = len(k)
        n = len(text)
        if width <= 1 or n == 0:
            return text
        order = sorted(range(width), key=lambda i: (k[i], i))
        base_len, extra = divmod(n, width)
        cols_data: Dict[int, str] = {}
        idx = 0
        for col in order:
            clen = base_len + (1 if col < extra else 0)
            cols_data[col] = text[idx : idx + clen]
            idx += clen
        out = []
        rows = base_len + (1 if extra else 0)
        for r in range(rows):
            for col in range(width):
                if r < len(cols_data[col]):
                    out.append(cols_data[col][r])
        return "".join(out)

    def _keyed_alphabet(self, keyword: str) -> str:
        seen = set()
        out = []
        for ch in keyword.upper() + ALPHABET:
            if "A" <= ch <= "Z" and ch not in seen:
                seen.add(ch)
                out.append(ch)
        return "".join(out)

    def _decrypt_monoalphabetic(self, text: str, sub_alpha: str) -> str:
        sub = sub_alpha.upper()
        if len(sub) != 26 or len(set(sub)) != 26:
            return text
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

    # ======================================================================
    # KEYLESS BRUTE-FORCE & SCORING HELPERS
    # ======================================================================

    def _check_caesar(self, data: str) -> Optional[Tuple[int, str]]:
        best = None
        best_score = 0
        for shift in range(1, 26):
            dec = self._decrypt_caesar(data, shift)
            if self._looks_like_english(dec):
                sc = self._score_plaintext_english(dec)
                if sc > best_score:
                    best_score = sc
                    best = (shift, dec)
        return best

    def _check_affine(self, data: str) -> Optional[Tuple[int, int, str]]:
        best = None
        best_score = 0
        for a in AFFINE_COPRIMES:
            for b in range(26):
                if a == 1 and b == 0:
                    continue
                dec = self._decrypt_affine(data, a, b)
                if self._looks_like_english(dec):
                    sc = self._score_plaintext_english(dec)
                    if sc > best_score:
                        best_score = sc
                        best = (a, b, dec)
        return best

    def _check_rail_fence(self, data: str) -> Optional[Tuple[int, str]]:
        if len(data) < 6:
            return None
        best = None
        best_score = 0
        for rails in range(2, min(9, len(data))):
            dec = self._decrypt_rail_fence(data, rails)
            if dec != data and self._looks_like_english(dec):
                sc = self._score_plaintext_english(dec)
                if sc > best_score:
                    best_score = sc
                    best = (rails, dec)
        return best

    def _check_scytale(self, data: str) -> Optional[Tuple[int, str]]:
        if len(data) < 6:
            return None
        best = None
        best_score = 0
        for rows in range(2, min(9, len(data))):
            dec = self._decrypt_scytale(data, rows)
            if dec != data and self._looks_like_english(dec):
                sc = self._score_plaintext_english(dec)
                if sc > best_score:
                    best_score = sc
                    best = (rows, dec)
        return best

    def _crack_single_byte_xor(self, raw: bytes) -> Optional[Tuple[int, str]]:
        if len(raw) < 4:
            return None
        best = None
        best_score = 0
        for k in range(1, 256):
            dec = bytes(b ^ k for b in raw)
            s = self._decode_clean_utf8(dec)
            if s is not None and self._looks_like_english(s):
                sc = self._score_plaintext_english(s)
                if sc > best_score:
                    best_score = sc
                    best = (k, s)
        return best

    def _try_utf16(self, raw: bytes) -> Optional[Tuple[str, str]]:
        if len(raw) < 4 or len(raw) % 2 != 0:
            return None
        if raw[1::2].count(0) >= len(raw) // 4:
            try:
                s = raw.decode("utf-16-le")
                if all(c.isprintable() or c in "\t\n\r" for c in s):
                    return "UTF-16LE Decode", s
            except Exception:
                pass
        if raw[0::2].count(0) >= len(raw) // 4:
            try:
                s = raw.decode("utf-16-be")
                if all(c.isprintable() or c in "\t\n\r" for c in s):
                    return "UTF-16BE Decode", s
            except Exception:
                pass
        return None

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
        vowels = sum(1 for c in letters if c in "aeiouy")
        vr = vowels / len(letters)
        if not (0.24 <= vr <= 0.56):
            return False

        if " " in text.strip():
            words = set(re.findall(r"[a-z]+", lower))
            word_hits = len(words & self.common_words)
            return word_hits >= 2 or (word_hits >= 1 and self._bigram_score(text) >= 2)

        long_words = {w for w in self.common_words if len(w) >= 3}
        long_hits = sum(1 for w in long_words if w in lower)
        bigram_density = self._bigram_score(text) / max(1, len(letters) - 1)
        return (long_hits >= 2 and bigram_density >= 0.06) or (
            long_hits >= 1 and self._bigram_score(text) >= 4 and bigram_density >= 0.08
        )

    def _score_plaintext_english(self, text: str) -> int:
        if not text:
            return 0
        if self._is_valid_json(text):
            return 95
        lower = text.lower()
        letters = [c for c in lower if "a" <= c <= "z"]
        if not letters:
            return 35
        vowels = sum(1 for c in letters if c in "aeiouy")
        vr = vowels / len(letters)
        vowel_pts = 20 if 0.25 <= vr <= 0.54 else 6 if 0.16 <= vr <= 0.65 else 0

        bg_density = self._bigram_score(text) / max(1, len(letters) - 1)
        bg_pts = min(30, int(bg_density * 130))

        if " " in text.strip():
            words = set(re.findall(r"[a-z]+", lower))
            w_hits = len(words & self.common_words)
            word_pts = min(38, w_hits * 14)
        else:
            long_words = {w for w in self.common_words if len(w) >= 3}
            w_hits = sum(1 for w in long_words if w in lower)
            word_pts = min(38, w_hits * 12)

        pr = sum(1 for c in text if c.isprintable() or c in "\t\n\r") / len(text)
        return max(0, min(98, int((10 + vowel_pts + bg_pts + word_pts) * pr)))

    def _is_valid_json(self, text: str) -> bool:
        t = text.strip()
        if not ((t.startswith("{") and t.endswith("}")) or (t.startswith("[") and t.endswith("]"))):
            return False
        try:
            json.loads(t)
            return True
        except Exception:
            return False

    def _decode_clean_utf8(self, raw: bytes) -> Optional[str]:
        if not raw:
            return None
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            return None
        if not text:
            return None
        ok = sum(1 for c in text if c.isprintable() or c in "\t\n\r")
        return text if (ok / len(text)) >= 0.94 else None

    def _is_base32(self, data: str) -> bool:
        cleaned = re.sub(r"\s+", "", data)
        if len(cleaned) < 8 or len(cleaned) % 8 not in (0, 2, 4, 5, 7):
            return False
        return all(c in BASE32_ALPHABET for c in cleaned)

    def _is_base64(self, data: str) -> bool:
        cleaned = re.sub(r"[\r\n\s]+", "", data)
        if len(cleaned) < 4 or len(cleaned) % 4 == 1:
            return False
        return bool(re.match(r"^[A-Za-z0-9+/]+={0,2}$", cleaned))

    def _is_base64url(self, data: str) -> bool:
        cleaned = re.sub(r"[\r\n\s]+", "", data)
        if len(cleaned) < 4 or len(cleaned) % 4 == 1:
            return False
        if not re.match(r"^[A-Za-z0-9_-]+={0,2}$", cleaned):
            return False
        return "-" in cleaned or "_" in cleaned

    def _is_base58btc(self, data: str) -> bool:
        if len(data) < 4:
            return False
        return all(c in BASE58_ALPHABET for c in data)

    def _decode_base58(self, s: str) -> bytes:
        num = 0
        for ch in s:
            num = num * 58 + BASE58_ALPHABET.index(ch)
        res = num.to_bytes((num.bit_length() + 7) // 8, "big") if num > 0 else b""
        pad = len(s) - len(s.lstrip("1"))
        return b"\x00" * pad + res

    def _is_hex(self, data: str) -> bool:
        cleaned = re.sub(r"[\s:,\-_]+", "", data.replace("0x", "").replace("0X", ""))
        if len(cleaned) < 2 or len(cleaned) % 2 != 0:
            return False
        return bool(re.match(r"^[0-9a-fA-F]+$", cleaned))

    def _parse_hex_bytes(self, data: str) -> bytes:
        cleaned = re.sub(r"[\s:,\-_]+", "", data.replace("0x", "").replace("0X", ""))
        return bytes.fromhex(cleaned)


# ============================================================================
# VERCEL API ADAPTER (Same Single Calculation File)
# ============================================================================

_classifier = CyberChefUniversalClassifier()

OPERATIONS: List[Dict[str, Any]] = [
    {
        "id": "universal_decode",
        "name": "Universal Auto-Decode",
        "description": "Runs the full decode() engine (encodings, compression, keyed/keyless classical ciphers, AES/ChaCha20/RSA) and outputs pure plaintext.",
        "category": "Analysis",
        "supportsMagic": True,
    },
    {
        "id": "universal_classify",
        "name": "Universal Classifier",
        "description": "Identifies the cipher/encoding and returns a human-readable verdict with decoded output.",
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
        "id": "vigenere_decrypt",
        "name": "Vigenere Decrypt",
        "description": "Decrypts a Vigenere cipher using the provided Secret Sigil Key.",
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


def _compute_entropy(raw: bytes) -> float:
    if not raw:
        return 0.0
    counts = [0] * 256
    for b in raw:
        counts[b] += 1
    length = len(raw)
    return sum(-(c / length) * math.log2(c / length) for c in counts if c)


def _printable_ratio(text: str) -> float:
    if not text:
        return 0.0
    return sum(1 for ch in text if ch.isprintable() or ch in "\t\n\r") / len(text)


def get_diagnostics() -> Dict[str, Any]:
    libraries = {
        "pycryptodome": PYCRYPTODOME_AVAILABLE,
        "zstandard": ZSTD_AVAILABLE,
        "lz4": LZ4_AVAILABLE,
        "brotli": BROTLI_AVAILABLE,
    }
    issues = []
    if not PYCRYPTODOME_AVAILABLE:
        issues.append({
            "severity": "warning",
            "source": "backend/calculator.py",
            "message": "Optional package 'pycryptodome' is missing; AES/ChaCha20/RSA decryption is unavailable.",
        })
    return {
        "status": "ok",
        "service": "guptlekh-python-backend",
        "backendMode": "real",
        "runtime": f"Python {platform.python_version()}",
        "calculatorFile": "backend/calculator.py",
        "libraries": libraries,
        "issues": issues,
    }


def get_operations() -> List[Dict[str, Any]]:
    return [dict(op) for op in OPERATIONS]


def decode_input(
    data: str,
    key: Optional[str] = None,
    iv: Optional[str] = None,
    nonce: Optional[str] = None,
    aad: str = "",
    depth: int = 3,
) -> Dict[str, Any]:
    res = _classifier.decode(data, key=key, iv=iv, nonce=nonce, aad=aad, max_depth=depth)
    res["backendMode"] = "real"
    return res


def classify_input(
    data: str,
    key: Optional[str] = None,
    iv: Optional[str] = None,
    nonce: Optional[str] = None,
    aad: str = "",
) -> Dict[str, Any]:
    res = _classifier.decode(data, key=key, iv=iv, nonce=nonce, aad=aad)
    return {
        "verdict": res["summary"],
        "decoded": res["decoded"],
        "algorithm": res["algorithm"],
        "steps": res["steps"],
        "confidence": res["confidence"],
        "elapsedMs": res["elapsedMs"],
        "backendMode": "real",
    }


def _exec_step_bytes(
    raw: bytes,
    step: Dict[str, Any],
    key: Optional[str] = None,
    iv: Optional[str] = None,
    nonce: Optional[str] = None,
    aad: str = "",
) -> bytes:
    op_id = step.get("operationId", "")
    args = step.get("args") or {}

    if op_id == "universal_decode":
        text = raw.decode("utf-8", errors="replace")
        res = _classifier.decode(text, key=key, iv=iv, nonce=nonce, aad=aad)
        return res["decoded"].encode("utf-8")

    if op_id == "universal_classify":
        text = raw.decode("utf-8", errors="replace")
        return _classifier.identify(text, key=key, iv=iv, nonce=nonce, aad=aad).encode("utf-8")

    if op_id == "from_base64":
        text = raw.decode("utf-8")
        cleaned = re.sub(r"\s+", "", text).replace("-", "+").replace("_", "/")
        padded = cleaned + "=" * (-len(cleaned) % 4)
        return base64.b64decode(padded, validate=True)

    if op_id == "to_base64":
        return base64.b64encode(raw)

    if op_id == "from_hex":
        cleaned = re.sub(r"[\s:,\-_]+", "", raw.decode("utf-8").replace("0x", "").replace("0X", ""))
        return bytes.fromhex(cleaned)

    if op_id == "to_hex":
        delim_opt = args.get("delimiter", "None")
        delim = " " if delim_opt == "Space" else ":" if delim_opt == "Colon" else ""
        return delim.join(f"{b:02x}" for b in raw).encode("utf-8")

    if op_id == "url_decode":
        return urllib.parse.unquote_plus(raw.decode("utf-8")).encode("utf-8")

    if op_id == "url_encode":
        return urllib.parse.quote(raw.decode("utf-8"), safe="").encode("utf-8")

    if op_id == "html_unescape":
        return html.unescape(raw.decode("utf-8")).encode("utf-8")

    if op_id == "from_base32":
        cleaned = re.sub(r"\s+", "", raw.decode("utf-8"))
        padded = cleaned + "=" * (-len(cleaned) % 8)
        return base64.b32decode(padded, casefold=False)

    if op_id == "from_base58":
        return _classifier._decode_base58(raw.decode("utf-8").strip())

    if op_id == "rot13":
        return _classifier._rot13(raw.decode("utf-8")).encode("utf-8")

    if op_id == "rot47":
        return _classifier._rot47(raw.decode("utf-8")).encode("utf-8")

    if op_id == "atbash":
        return _classifier._atbash(raw.decode("utf-8")).encode("utf-8")

    if op_id == "playfair_decrypt":
        if not key or not key.strip():
            raise ValueError("Playfair Decrypt requires a key (set Key in Secret Sigils).")
        alpha_key = "".join(c for c in key if c.isalpha())
        return _classifier._decrypt_playfair(raw.decode("utf-8"), alpha_key).encode("utf-8")

    if op_id == "vigenere_decrypt":
        if not key or not key.strip():
            raise ValueError("Vigenere Decrypt requires a key (set Key in Secret Sigils).")
        alpha_key = "".join(c for c in key if c.isalpha())
        return _classifier._decrypt_vigenere(raw.decode("utf-8"), alpha_key).encode("utf-8")

    if op_id == "gunzip":
        if not raw.startswith(b"\x1f\x8b"):
            raise ValueError("Input does not start with Gzip magic bytes (1F 8B).")
        return zlib.decompress(raw, 16 + zlib.MAX_WBITS)

    if op_id == "gzip":
        comp = zlib.compressobj(wbits=16 + zlib.MAX_WBITS)
        return comp.compress(raw) + comp.flush()

    if op_id == "from_charcode":
        tokens = [t for t in re.split(r"[\s,;]+", raw.decode("utf-8").strip()) if t]
        chars = [chr(int(t, 16) if t.lower().startswith("0x") else int(t, 10)) for t in tokens]
        return "".join(chars).encode("utf-8")

    if op_id == "to_charcode":
        return " ".join(str(b) for b in raw).encode("utf-8")

    if op_id == "xor_brute_force":
        hit = _classifier._crack_single_byte_xor(raw)
        if hit:
            k, dec = hit
            return f"[XOR Key 0x{k:02x}]\n{dec}".encode("utf-8")
        return b"No high-confidence single-byte XOR plaintext found."

    raise ValueError(f"Unknown operation: {op_id}")


def execute_recipe_calculation(
    data: str,
    recipe: Dict[str, Any],
    key: Optional[str] = None,
    iv: Optional[str] = None,
    nonce: Optional[str] = None,
    aad: str = "",
) -> Dict[str, Any]:
    started = time.perf_counter()
    steps = recipe.get("steps") if isinstance(recipe, dict) else []
    if not steps:
        return {"output": data, "elapsedMs": round((time.perf_counter() - started) * 1000)}

    # If the recipe is a decoded alternative from Magic (with embedded decoded step),
    # run `universal_decode` or direct steps cleanly.
    current = data.encode("utf-8")
    for step in steps:
        current = _exec_step_bytes(current, step, key=key, iv=iv, nonce=nonce, aad=aad)

    return {
        "output": current.decode("utf-8", errors="replace"),
        "elapsedMs": round((time.perf_counter() - started) * 1000),
    }


def _step_label_to_recipe_step(label: str) -> Dict[str, str]:
    low = label.lower()
    if low == "from base64" or low == "from base64url":
        return {"operationId": "from_base64", "operationName": label}
    if low == "from hex":
        return {"operationId": "from_hex", "operationName": label}
    if low == "url decode":
        return {"operationId": "url_decode", "operationName": label}
    if low == "html entities decode":
        return {"operationId": "html_unescape", "operationName": label}
    if low == "from base32":
        return {"operationId": "from_base32", "operationName": label}
    if low == "from base58btc":
        return {"operationId": "from_base58", "operationName": label}
    if low == "gunzip":
        return {"operationId": "gunzip", "operationName": label}
    if low == "rot13":
        return {"operationId": "rot13", "operationName": label}
    if low == "rot47":
        return {"operationId": "rot47", "operationName": label}
    if low == "atbash":
        return {"operationId": "atbash", "operationName": label}
    if low == "from char code":
        return {"operationId": "from_charcode", "operationName": label}
    if low == "playfair":
        return {"operationId": "playfair_decrypt", "operationName": "Playfair Decrypt"}
    if low == "vigenere":
        return {"operationId": "vigenere_decrypt", "operationName": "Vigenere Decrypt"}
    return {"operationId": "universal_decode", "operationName": label}


def run_magic_calculation(request: Dict[str, Any]) -> Dict[str, Any]:
    started = time.perf_counter()
    data = str(request.get("input") or "")
    depth = max(1, min(5, int(request.get("depth") or 3)))
    key = request.get("key") or None
    iv = request.get("iv") or None
    nonce = request.get("nonce") or None
    aad = str(request.get("aad") or "")

    dec = _classifier.decode(data, key=key, iv=iv, nonce=nonce, aad=aad, max_depth=depth)
    results: List[Dict[str, Any]] = []

    if dec["confidence"] > 0:
        primary_output = dec["summary"] if dec["identified_only"] else dec["decoded"]
        step_objs = (
            [_step_label_to_recipe_step(s) for s in dec["steps"]]
            if not dec["identified_only"] and dec["steps"]
            else [{"operationId": "universal_classify", "operationName": dec["algorithm"]}]
        )
        # Ensure Apply/Execute reproduces the exact decoded output even for multi-mode decoders
        if len(step_objs) == 1 and step_objs[0]["operationId"] == "universal_decode":
            step_objs[0]["operationName"] = dec["algorithm"]

        out_bytes = primary_output.encode("utf-8")
        results.append({
            "rank": 1,
            "recipe": {
                "id": "__".join(s["operationId"] for s in step_objs) + "_0",
                "steps": step_objs,
            },
            "confidence": dec["confidence"],
            "preview": primary_output[:200] + ("…" if len(primary_output) > 200 else ""),
            "fullOutput": primary_output,
            "metrics": {
                "isValidUtf8": True,
                "printableRatio": round(_printable_ratio(primary_output), 3),
                "entropy": round(_compute_entropy(out_bytes), 3),
            },
        })

        for idx, alt in enumerate(dec.get("alternatives", [])[:4], start=2):
            alt_text = alt["decoded"]
            alt_steps = alt.get("steps") or [alt.get("algorithm", "Decode")]
            alt_step_objs = [_step_label_to_recipe_step(s) for s in alt_steps]
            ab = alt_text.encode("utf-8")
            results.append({
                "rank": idx,
                "recipe": {
                    "id": "__".join(s["operationId"] for s in alt_step_objs) + f"_{idx}",
                    "steps": alt_step_objs,
                },
                "confidence": alt["confidence"],
                "preview": alt_text[:200] + ("…" if len(alt_text) > 200 else ""),
                "fullOutput": alt_text,
                "metrics": {
                    "isValidUtf8": True,
                    "printableRatio": round(_printable_ratio(alt_text), 3),
                    "entropy": round(_compute_entropy(ab), 3),
                },
            })

    return {
        "results": results,
        "detectedEncoding": dec["algorithm"],
        "classifierVerdict": dec["summary"],
        "elapsedMs": round((time.perf_counter() - started) * 1000),
        "backendMode": "real",
    }


if __name__ == "__main__":
    clf = CyberChefUniversalClassifier()
    print("========================================")
    print("      गुप्तLEKH Universal Decoder       ")
    print("========================================")
    while True:
        try:
            user_input = input("\n[?] Enter ciphertext / encoded string (or 'exit'): ").strip()
            if not user_input or user_input.lower() == "exit":
                break
            user_key = input("[?] Key (Enter to skip): ").strip() or None
            user_iv = input("[?] IV hex (Enter to skip): ").strip() or None
            user_nonce = input("[?] Nonce hex (Enter to skip): ").strip() or None
            out = clf.decode(user_input, key=user_key, iv=user_iv, nonce=user_nonce)
            print(f"[+] Algorithm: {out['algorithm']} ({out['confidence']}%)")
            print(f"[+] Decoded:   {out['decoded']}")
            print("=" * 40)
        except KeyboardInterrupt:
            break
