"""
===============================================================================
SINGLE CALCULATION FILE — `backend/calculator.py`
===============================================================================
DEVELOPER HANDOFF GUIDE:
This is the ONLY file you need to edit for all cryptographic detection,
decoding, scoring, and Magic engine calculations.

Both the Vercel serverless API (`api/index.py`) and the local dev server
(`backend/dev_server.py`) call the 5 exported functions at the bottom of this
file:
  1. get_diagnostics()                     -> GET  /api/health
  2. get_operations()                      -> GET  /api/operations
  3. classify_input(...)                   -> POST /api/classify
  4. run_magic_calculation(...)            -> POST /api/magic
  5. execute_recipe_calculation(...)       -> POST /api/execute

All core identification logic lives in `CyberChefUniversalClassifier` below.
===============================================================================
"""

from __future__ import annotations

import base64
import binascii
import bz2
import html
import io
import json
import lzma
import math
import platform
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


BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567="
BASE32HEX_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUV="
Z85_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#"


class CyberChefUniversalClassifier:
    def __init__(self):
        self.common_words = {
            "the", "and", "this", "that", "is", "cipher", "secret",
            "hello", "world", "for", "with", "you", "attack", "dawn"
        }

    def identify(
        self,
        data: str,
        key: Optional[str] = None,
        iv: Optional[str] = None,
        nonce: Optional[str] = None,
        aad: str = "",
    ) -> str:
        if not data or not data.strip():
            return "Empty input"

        cleaned = data.strip()
        key_clean = key.strip() if key and key.strip() else None
        iv_clean = iv.strip() if iv and iv.strip() else None
        nonce_clean = nonce.strip() if nonce and nonce.strip() else None

        # ------------------------------------------------------------------
        # D. STRUCTURED CRYPTO RECOGNITION (5)
        # ------------------------------------------------------------------
        if "-----BEGIN PGP " in cleaned and "-----END PGP " in cleaned:
            return "This is OpenPGP Armor format"

        if re.search(r"-----BEGIN [A-Z0-9 ]+-----", cleaned) and re.search(r"-----END [A-Z0-9 ]+-----", cleaned):
            return "This is PEM format"

        if self._is_jwe(cleaned):
            return "This is JWE (JSON Web Encryption) compact token"

        if re.match(r"^\$argon2[a-z0-9]+\$v=\d+\$m=\d+,t=\d+,p=\d+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$", cleaned):
            return "This is Argon2 PHC hash string"

        if re.match(r"^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$", cleaned):
            return "This is bcrypt (MCF) hash"

        # ------------------------------------------------------------------
        # E. KEY-AWARE PROFILES (when key/nonce/IV is provided)
        # ------------------------------------------------------------------
        if key_clean:
            key_aware = self._try_key_aware(cleaned, key_clean, iv_clean, nonce_clean, aad or "")
            if key_aware:
                return key_aware

        # ------------------------------------------------------------------
        # 3. STRICT HASH IDENTIFICATION (Hex digests)
        # ------------------------------------------------------------------
        hash_type = self._identify_hash(cleaned)
        if hash_type:
            return f"This is a Hash ({hash_type})"

        # ------------------------------------------------------------------
        # B. COMPRESSION & ARCHIVE (Hex byte dump or raw bytes)
        # ------------------------------------------------------------------
        comp_res = self._identify_compression(cleaned)
        if comp_res:
            return comp_res

        # ------------------------------------------------------------------
        # A. ENCODINGS & TEXT VIEWS (17)
        # ------------------------------------------------------------------
        if re.match(r"^begin [0-7]{3,4} .+\n.+\nend\s*$", cleaned, re.DOTALL):
            return "This is Uuencoding format"

        multibase_res = self._identify_multibase(cleaned)
        if multibase_res:
            return multibase_res

        if self._is_hex(cleaned):
            hex_bytes = self._parse_hex_bytes(cleaned)
            utf_res = self._identify_utf_bytes(hex_bytes)
            if utf_res:
                return utf_res
            xor_res = self._check_hex_xor(hex_bytes)
            if xor_res:
                return xor_res
            decoded_hex = self._decode_clean_utf8(hex_bytes)
            if decoded_hex is not None:
                return f"This is Hex (Base16) encoding (Decoded: {decoded_hex})"
            return f"This is Hex (Base16) encoding ({len(hex_bytes)} bytes)"

        if "%" in cleaned and re.search(r"%[0-9A-Fa-f]{2}", cleaned):
            decoded_url = urllib.parse.unquote(cleaned)
            if decoded_url != cleaned:
                return f"This is URL Percent Encoding (Decoded: {decoded_url})"

        if "&" in cleaned and ";" in cleaned and re.search(r"&(?:#\d+|#x[0-9A-Fa-f]+|[A-Za-z0-9]+);", cleaned):
            decoded_html = html.unescape(cleaned)
            if decoded_html != cleaned:
                return f"This is HTML Entities encoding (Decoded: {decoded_html})"

        if re.search(r"\\(?:n|r|t|b|f|\\|\"|/|u[0-9A-Fa-f]{4})", cleaned):
            unescaped = self._try_json_unescape(cleaned)
            if unescaped is not None and unescaped != cleaned:
                return f"This is JSON Unescape string (Decoded: {unescaped!r})"

        if "=" in cleaned and re.search(r"=[0-9A-Fa-f]{2}", cleaned):
            try:
                import quopri
                qp_dec = quopri.decodestring(cleaned.encode("ascii")).decode("utf-8")
                if qp_dec != cleaned and self._is_clean_text(qp_dec):
                    return f"This is Quoted-Printable encoding (Decoded: {qp_dec})"
            except Exception:
                pass

        # If a key was provided and input is alphabetic ciphertext, check classical keyed ciphers
        # BEFORE speculative Base64/Base32/Base58 checks so words like "Lxfopvefrnhr" aren't misclassified.
        if key_clean:
            alpha_key = "".join(c for c in key_clean if c.isalpha())
            if alpha_key and re.search(r"[A-Za-z]", cleaned):
                vig_dec = self._decrypt_vigenere(cleaned, alpha_key)
                if self._looks_like_english(vig_dec):
                    return f"This is Vigenere cipher (Decrypted: {vig_dec}, Key: {key_clean})"

                if self._is_playfair_candidate(cleaned) and not iv_clean:
                    pf_dec = self._decrypt_playfair(cleaned, alpha_key.upper())
                    if self._looks_like_english(pf_dec):
                        return f"This is Playfair cipher (Decrypted: {pf_dec}, Key: {key_clean})"

        if self._is_base32(cleaned):
            try:
                compact_b32 = re.sub(r"\s+", "", cleaned)
                padded_b32 = compact_b32 + "=" * (-len(compact_b32) % 8)
                dec = self._decode_clean_utf8(base64.b32decode(padded_b32, casefold=False))
                if dec is not None:
                    return f"This is Base32 encoding (Decoded: {dec})"
            except Exception:
                pass

        if self._is_base32hex(cleaned):
            try:
                compact_b32h = re.sub(r"\s+", "", cleaned)
                padded_b32h = compact_b32h + "=" * (-len(compact_b32h) % 8)
                dec = self._decode_clean_utf8(base64.b32hexdecode(padded_b32h, casefold=True))
                if dec is not None:
                    return f"This is Base32Hex encoding (Decoded: {dec})"
            except Exception:
                pass

        if self._is_base64(cleaned):
            try:
                compact_b64 = re.sub(r"[\r\n\s]+", "", cleaned)
                padded = compact_b64 + "=" * (-len(compact_b64) % 4)
                decoded_bytes = base64.b64decode(padded, validate=True)
                # Detect compressed binary wrapped in Base64 (e.g. Base64 -> Gzip)
                comp_from_b64 = self._identify_compression_bytes(decoded_bytes)
                if comp_from_b64:
                    clean_comp = comp_from_b64.replace("This is ", "", 1)
                    return f"This is Base64 + {clean_comp}"
                decoded_str = self._decode_clean_utf8(decoded_bytes)
                if decoded_str is not None:
                    return f"This is Base64 encoding (Decoded: {decoded_str})"
            except Exception:
                pass

        if self._is_base64url(cleaned):
            try:
                compact_b64u = re.sub(r"[\r\n\s]+", "", cleaned)
                padded = compact_b64u + "=" * (-len(compact_b64u) % 4)
                decoded_bytes = base64.urlsafe_b64decode(padded)
                decoded_str = self._decode_clean_utf8(decoded_bytes)
                if decoded_str is not None:
                    return f"This is Base64URL encoding (Decoded: {decoded_str})"
            except Exception:
                pass

        if self._is_z85(cleaned):
            try:
                dec_bytes = self._decode_z85(cleaned)
                dec_str = self._decode_clean_utf8(dec_bytes)
                if dec_str is not None:
                    return f"This is Z85 encoding (Decoded: {dec_str})"
            except Exception:
                pass

        if self._is_ascii85(cleaned):
            try:
                dec_bytes = base64.a85decode(cleaned.encode("ascii"), adobe=False)
                dec_str = self._decode_clean_utf8(dec_bytes)
                if dec_str is not None:
                    return f"This is Ascii85 encoding (Decoded: {dec_str})"
            except Exception:
                pass

        if self._is_base58btc(cleaned):
            try:
                dec_bytes = self._decode_base58(cleaned)
                dec_str = self._decode_clean_utf8(dec_bytes)
                if dec_str is not None:
                    return f"This is Base58BTC encoding (Decoded: {dec_str})"
            except Exception:
                pass

        # ------------------------------------------------------------------
        # C. CLASSICAL CIPHERS & XOR (9)
        # ------------------------------------------------------------------
        if key_clean:
            alpha_key = "".join(c for c in key_clean if c.isalpha())
            if alpha_key:
                vig_dec = self._decrypt_vigenere(cleaned, alpha_key)
                vig_score = self._english_score(vig_dec)

                if self._is_playfair_candidate(cleaned) and not iv_clean:
                    pf_dec = self._decrypt_playfair(cleaned, alpha_key.upper())
                    pf_score = self._english_score(pf_dec)
                    if pf_score > vig_score:
                        return f"This is Playfair cipher (Decrypted: {pf_dec}, Key: {key_clean})"

                if vig_score > 0:
                    return f"This is Vigenere cipher (Decrypted: {vig_dec}, Key: {key_clean})"

                return f"This is Vigenere cipher candidate (Decrypted: {vig_dec}, Key: {key_clean})"

        rot47_dec = self._rot47(cleaned)
        if self._looks_like_english(rot47_dec) and not self._looks_like_english(cleaned):
            return f"This is ROT47 cipher (Decrypted: {rot47_dec})"

        rot13_dec = self._rot13(cleaned)
        if self._looks_like_english(rot13_dec):
            return f"This is ROT13 cipher (Decrypted: {rot13_dec})"

        caesar_match = self._check_caesar(cleaned)
        if caesar_match:
            shift, sample_text = caesar_match
            return f"This is Caesar cipher (Shift: {shift}, Decrypted: {sample_text})"

        atbash_dec = self._atbash(cleaned)
        if self._looks_like_english(atbash_dec):
            return f"This is Atbash cipher (Decrypted: {atbash_dec})"

        affine_match = self._check_affine(cleaned)
        if affine_match:
            a, b, dec = affine_match
            return f"This is Affine cipher (a={a}, b={b}, Decrypted: {dec})"

        rail_match = self._check_rail_fence(cleaned)
        if rail_match:
            rails, dec = rail_match
            return f"This is Rail Fence cipher (Rails: {rails}, Decrypted: {dec})"

        if self._is_playfair_candidate(cleaned, strict=True):
            return "This is likely a Playfair cipher (key_required: even length, no 'J', no repeated digraphs)"

        return f"Generic text or unrecognized cipher/encoding pattern: {data}"

    # ----------------------------------------------------------------------
    # Structured Recognition Helpers (D)
    # ----------------------------------------------------------------------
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

    # ----------------------------------------------------------------------
    # Key-Aware Profile Helpers (E)
    # ----------------------------------------------------------------------
    def _try_key_aware(self, data: str, key: str, iv: Optional[str], nonce: Optional[str], aad: str):
        try:
            key_bytes = bytes.fromhex(key)
        except ValueError:
            key_bytes = key.encode("utf-8")

        if nonce and PYCRYPTODOME_AVAILABLE:
            try:
                nonce_bytes = bytes.fromhex(nonce)
            except ValueError:
                nonce_bytes = nonce.encode("utf-8")

            raw = self._decode_blob(data)
            if raw is not None and len(key_bytes) == 32 and len(nonce_bytes) == 12 and len(raw) >= 16:
                try:
                    ct, tag = raw[:-16], raw[-16:]
                    cipher = ChaCha20_Poly1305.new(key=key_bytes, nonce=nonce_bytes)
                    cipher.update(aad.encode("utf-8"))
                    pt = cipher.decrypt_and_verify(ct, tag).decode("utf-8", errors="replace")
                    return f"This is ChaCha20-Poly1305 (authenticated_decryption: true, Decrypted: {pt})"
                except Exception:
                    return "This is ChaCha20-Poly1305 (authenticated_decryption: false, tag verification failed)"

            if PYCRYPTODOME_AVAILABLE and len(key_bytes) in (16, 24, 32) and len(nonce_bytes) == 12 and raw is not None and len(raw) >= 16:
                try:
                    ct, tag = raw[:-16], raw[-16:]
                    cipher = AES.new(key_bytes, AES.MODE_GCM, nonce=nonce_bytes)
                    cipher.update(aad.encode("utf-8"))
                    pt = cipher.decrypt_and_verify(ct, tag).decode("utf-8", errors="replace")
                    return f"This is AES-{len(key_bytes)*8}-GCM (authenticated_decryption: true, Decrypted: {pt})"
                except Exception:
                    return f"This is AES-{len(key_bytes)*8}-GCM (authenticated_decryption: false, tag verification failed)"

            if PYCRYPTODOME_AVAILABLE and len(key_bytes) in (16, 24, 32) and raw is not None:
                try:
                    cipher = AES.new(key_bytes, AES.MODE_CTR, nonce=nonce_bytes)
                    pt = cipher.decrypt(raw).decode("utf-8", errors="replace")
                    return f"This is AES-{len(key_bytes)*8}-CTR (candidate_plaintext: {pt})"
                except Exception:
                    pass

        if iv and PYCRYPTODOME_AVAILABLE and len(key_bytes) in (16, 24, 32):
            try:
                iv_bytes = bytes.fromhex(iv)
            except ValueError:
                iv_bytes = iv.encode("utf-8")
            raw = self._decode_blob(data)
            if raw is not None and len(iv_bytes) == 16 and len(raw) % 16 == 0:
                try:
                    cipher = AES.new(key_bytes, AES.MODE_CBC, iv_bytes)
                    padded = cipher.decrypt(raw)
                    pad_len = padded[-1]
                    pt = padded[:-pad_len].decode("utf-8", errors="replace")
                    return f"This is AES-{len(key_bytes)*8}-CBC (candidate_plaintext: {pt})"
                except Exception:
                    pass

        if PYCRYPTODOME_AVAILABLE and len(key_bytes) in (16, 24, 32):
            raw = self._decode_blob(data)
            if raw is not None and len(raw) % 16 == 0:
                try:
                    cipher = AES.new(key_bytes, AES.MODE_ECB)
                    padded = cipher.decrypt(raw)
                    pad_len = padded[-1]
                    pt = padded[:-pad_len].decode("utf-8", errors="replace")
                    return f"This is AES-{len(key_bytes)*8}-ECB (candidate_plaintext: {pt})"
                except Exception:
                    pass

        if "BEGIN RSA PRIVATE KEY" in key or "BEGIN PRIVATE KEY" in key:
            raw = self._decode_blob(data)
            if raw is not None and PYCRYPTODOME_AVAILABLE:
                try:
                    rsa_key = RSA.import_key(key)
                    pt = PKCS1_OAEP.new(rsa_key).decrypt(raw).decode("utf-8", errors="replace")
                    return f"This is RSA-OAEP (authenticated_decryption: true, Decrypted: {pt})"
                except Exception:
                    return "This is RSA-OAEP (key_required / OAEP unpadding failed)"

        return None

    def _decode_blob(self, text: str):
        if self._is_hex(text):
            return self._parse_hex_bytes(text)
        try:
            padded = text + "=" * (-len(text) % 4)
            return base64.b64decode(padded, validate=True)
        except Exception:
            return None

    # ----------------------------------------------------------------------
    # Compression & Archive Helpers (B)
    # ----------------------------------------------------------------------
    def _identify_compression(self, text: str):
        raw = self._parse_hex_bytes(text) if self._is_hex(text) else None
        if not raw:
            return None
        return self._identify_compression_bytes(raw)

    def _identify_compression_bytes(self, raw: bytes):
        if not raw:
            return None

        if raw.startswith(b"\x1f\x8b"):
            try:
                dec = zlib.decompress(raw, 16 + zlib.MAX_WBITS).decode("utf-8", errors="replace")
                return f"This is GZIP compressed data (Decompressed: {dec})"
            except Exception:
                return "This is GZIP compressed data (magic 1f 8b)"

        if raw[:2] in (b"\x78\x01", b"\x78\x9c", b"\x78\xda"):
            try:
                dec = zlib.decompress(raw).decode("utf-8", errors="replace")
                return f"This is ZLIB compressed data (Decompressed: {dec})"
            except Exception:
                return "This is ZLIB compressed data (header bytes)"

        if raw.startswith(b"BZh") and len(raw) > 3 and chr(raw[3]).isdigit():
            try:
                dec = bz2.decompress(raw).decode("utf-8", errors="replace")
                return f"This is BZIP2 compressed data (Decompressed: {dec})"
            except Exception:
                return "This is BZIP2 compressed data (magic BZh)"

        if raw.startswith(b"\xfd7zXZ\x00"):
            try:
                dec = lzma.decompress(raw).decode("utf-8", errors="replace")
                return f"This is XZ compressed data (Decompressed: {dec})"
            except Exception:
                return "This is XZ compressed data (magic fd 37 7a 58 5a 00)"

        if len(raw) >= 13 and raw[0] == 0x5D:
            try:
                dec = lzma.decompress(raw, format=lzma.FORMAT_ALONE).decode("utf-8", errors="replace")
                return f"This is LZMA-ALONE compressed data (Decompressed: {dec})"
            except Exception:
                return "This is LZMA-ALONE compressed data (0x5d properties byte)"

        if raw.startswith(b"\x28\xb5\x2f\xfd"):
            if ZSTD_AVAILABLE:
                try:
                    dec = zstd.ZstdDecompressor().decompress(raw).decode("utf-8", errors="replace")
                    return f"This is Zstandard compressed data (Decompressed: {dec})"
                except Exception:
                    pass
            return "This is Zstandard compressed data (magic 28 b5 2f fd)"

        if raw.startswith(b"\x04\x22\x4d\x18"):
            if LZ4_AVAILABLE:
                try:
                    dec = lz4_frame.decompress(raw).decode("utf-8", errors="replace")
                    return f"This is LZ4 Frame compressed data (Decompressed: {dec})"
                except Exception:
                    pass
            return "This is LZ4 Frame compressed data (magic 04 22 4d 18)"

        if raw.startswith(b"PK\x03\x04") or raw.startswith(b"PK\x05\x06"):
            try:
                with zipfile.ZipFile(io.BytesIO(raw)) as zf:
                    names = zf.namelist()
                    return f"This is ZIP archive (Entries: {', '.join(names) or 'empty'})"
            except Exception:
                return "This is ZIP archive (magic PK)"

        if BROTLI_AVAILABLE:
            try:
                dec = brotli.decompress(raw).decode("utf-8", errors="replace")
                if dec.isprintable():
                    return f"This is Brotli compressed data (Decompressed: {dec})"
            except Exception:
                pass

        if len(raw) >= 2:
            try:
                dec = zlib.decompress(raw, -zlib.MAX_WBITS).decode("utf-8", errors="replace")
                if dec and all(c.isprintable() or c.isspace() for c in dec):
                    return f"This is Raw DEFLATE stream (Decompressed: {dec})"
            except Exception:
                pass

        return None

    # ----------------------------------------------------------------------
    # Encoding & Text View Helpers (A)
    # ----------------------------------------------------------------------
    def _identify_multibase(self, text: str):
        if len(text) < 2:
            return None
        prefix, body = text[0], text[1:]
        if prefix == "m" and self._is_base64(body):
            return "This is Multibase (base64, prefix 'm') encoding"
        if prefix == "f" and self._is_hex(body):
            return "This is Multibase (base16/hex, prefix 'f') encoding"
        if prefix == "b" and re.match(r"^[a-z2-7=]+$", body):
            return "This is Multibase (base32 lowercase, prefix 'b') encoding"
        if prefix == "z" and self._is_base58btc(body):
            return "This is Multibase (base58btc, prefix 'z') encoding"
        return None

    def _identify_utf_bytes(self, b: bytes):
        if len(b) >= 4 and len(b) % 2 == 0:
            if b[1::2].count(0) >= len(b) // 4:
                try:
                    s = b.decode("utf-16-le")
                    if s.isprintable():
                        return f"This is UTF-16LE encoded bytes (Decoded: {s})"
                except Exception:
                    pass
            if b[0::2].count(0) >= len(b) // 4:
                try:
                    s = b.decode("utf-16-be")
                    if s.isprintable():
                        return f"This is UTF-16BE encoded bytes (Decoded: {s})"
                except Exception:
                    pass
        if len(b) >= 2:
            try:
                s = b.decode("utf-8")
                if any(ord(ch) > 127 for ch in s) and s.isprintable():
                    return f"This is UTF-8 encoded bytes (Decoded: {s})"
            except UnicodeDecodeError:
                pass
        return None

    def _try_json_unescape(self, text: str):
        try:
            candidate = text if (text.startswith('"') and text.endswith('"')) else f'"{text}"'
            return json.loads(candidate)
        except Exception:
            return None

    def _is_clean_text(self, text: str) -> bool:
        if not text:
            return False
        printable = sum(1 for c in text if c.isprintable() or c in "\t\n\r")
        return (printable / len(text)) >= 0.92

    def _decode_clean_utf8(self, raw: bytes) -> Optional[str]:
        if not raw:
            return None
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            return None
        if not self._is_clean_text(text):
            return None
        return text

    def _is_base32(self, data: str) -> bool:
        cleaned = re.sub(r"\s+", "", data)
        if len(cleaned) < 4 or len(cleaned) % 8 not in (0, 2, 4, 5, 7):
            return False
        return all(c in BASE32_ALPHABET for c in cleaned)

    def _is_base32hex(self, data: str) -> bool:
        cleaned = re.sub(r"\s+", "", data)
        if len(cleaned) < 4 or len(cleaned) % 8 not in (0, 2, 4, 5, 7):
            return False
        return all(c in BASE32HEX_ALPHABET for c in cleaned)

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

    def _is_ascii85(self, data: str) -> bool:
        if len(data) < 3:
            return False
        return all(33 <= ord(c) <= 117 or c == "z" for c in data)

    def _is_z85(self, data: str) -> bool:
        if len(data) < 5 or len(data) % 5 != 0:
            return False
        return all(c in Z85_ALPHABET for c in data)

    def _decode_z85(self, s: str) -> bytes:
        out = bytearray()
        for i in range(0, len(s), 5):
            val = 0
            for ch in s[i : i + 5]:
                val = val * 85 + Z85_ALPHABET.index(ch)
            out.extend(val.to_bytes(4, "big"))
        return bytes(out)

    def _is_hex(self, data: str) -> bool:
        cleaned = data.replace(" ", "").replace("0x", "")
        if len(cleaned) < 2 or len(cleaned) % 2 != 0:
            return False
        return bool(re.match(r"^[0-9a-fA-F]+$", cleaned))

    def _parse_hex_bytes(self, data: str) -> bytes:
        cleaned = data.replace(" ", "").replace("0x", "")
        return bytes.fromhex(cleaned)

    def _identify_hash(self, data: str):
        cleaned = data.lower().strip()
        if not re.match(r"^[0-9a-f]+$", cleaned):
            return None
        lengths = {
            32: "MD5",
            40: "SHA-1",
            56: "SHA-224",
            64: "SHA-256",
            96: "SHA-384",
            128: "SHA-512",
        }
        return lengths.get(len(cleaned))

    # ----------------------------------------------------------------------
    # Classical Ciphers & XOR Helpers (C)
    # ----------------------------------------------------------------------
    def _looks_like_english(self, text: str) -> bool:
        words = set(re.findall(r"[a-z]+", text.lower()))
        return bool(words & self.common_words)

    def _english_score(self, text: str) -> int:
        lower = text.lower()
        words = set(re.findall(r"[a-z]+", lower))
        score = len(words & self.common_words) * 3
        # Also detect spaceless concatenated English words (e.g. "Attackatdawn")
        for w in self.common_words:
            if len(w) >= 4 and w in lower:
                score += 2
        return score

    def _rot13(self, text: str) -> str:
        return text.translate(str.maketrans(
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
            "NOPQRSTUVWXYZABCDEFGHIJKLMnopqrstuvwxyzabcdefghijklm"
        ))

    def _rot47(self, text: str) -> str:
        out = []
        for ch in text:
            code = ord(ch)
            if 33 <= code <= 126:
                out.append(chr(33 + ((code - 33 + 47) % 94)))
            else:
                out.append(ch)
        return "".join(out)

    def _atbash(self, text: str) -> str:
        out = []
        for ch in text:
            if "A" <= ch <= "Z":
                out.append(chr(ord("Z") - (ord(ch) - ord("A"))))
            elif "a" <= ch <= "z":
                out.append(chr(ord("z") - (ord(ch) - ord("a"))))
            else:
                out.append(ch)
        return "".join(out)

    def _check_affine(self, text: str):
        coprimes = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25]
        for a in coprimes:
            a_inv = pow(a, -1, 26)
            for b in range(26):
                out = []
                for ch in text:
                    if "A" <= ch <= "Z":
                        x = ord(ch) - ord("A")
                        out.append(chr(((a_inv * (x - b)) % 26) + ord("A")))
                    elif "a" <= ch <= "z":
                        x = ord(ch) - ord("a")
                        out.append(chr(((a_inv * (x - b)) % 26) + ord("a")))
                    else:
                        out.append(ch)
                dec = "".join(out)
                if self._looks_like_english(dec) and dec != text:
                    return a, b, dec
        return None

    def _check_rail_fence(self, text: str):
        letters_only = text.replace(" ", "")
        n = len(letters_only)
        if n < 4:
            return None
        for rails in range(2, 6):
            fence = [[None] * n for _ in range(rails)]
            rail, step = 0, 1
            for col in range(n):
                fence[rail][col] = True
                if rail == 0:
                    step = 1
                elif rail == rails - 1:
                    step = -1
                rail += step
            idx = 0
            for r in range(rails):
                for c in range(n):
                    if fence[r][c]:
                        fence[r][c] = letters_only[idx]
                        idx += 1
            dec = []
            rail, step = 0, 1
            for col in range(n):
                dec.append(fence[rail][col])
                if rail == 0:
                    step = 1
                elif rail == rails - 1:
                    step = -1
                rail += step
            candidate = "".join(dec)
            if self._looks_like_english(candidate) and candidate.lower() != letters_only.lower():
                return rails, candidate
        return None

    def _check_hex_xor(self, raw: bytes):
        if not raw:
            return None
        for k in range(1, 256):
            dec = bytes(b ^ k for b in raw)
            try:
                s = dec.decode("utf-8")
                if all(c in string.printable for c in s) and self._looks_like_english(s):
                    return f"This is Single-Byte XOR (Key: 0x{k:02x}, Decrypted: {s})"
            except UnicodeDecodeError:
                pass
        return None

    def _is_playfair_candidate(self, data: str, strict: bool = False) -> bool:
        cleaned = "".join(c.upper() for c in data if c.isalpha())
        if len(cleaned) < 2 or len(cleaned) % 2 != 0:
            return False
        if "J" in cleaned or len(set(cleaned)) > 25:
            return False
        if any(cleaned[i] == cleaned[i + 1] for i in range(0, len(cleaned), 2)):
            return False
        if strict:
            return len(cleaned) >= 12
        return True

    def _generate_playfair_matrix(self, key: str):
        key = key.upper().replace("J", "I")
        alphabet = "ABCDEFGHIKLMNOPQRSTUVWXYZ"
        chars = []
        for ch in key + alphabet:
            if ch not in chars and ch in alphabet:
                chars.append(ch)
        return [chars[i : i + 5] for i in range(0, 25, 5)]

    def _find_position(self, matrix, char):
        for r, row in enumerate(matrix):
            if char in row:
                return r, row.index(char)
        return 0, 0

    def _decrypt_playfair(self, data: str, key: str) -> str:
        matrix = self._generate_playfair_matrix(key)
        cleaned = "".join(c.upper() for c in data if c.isalpha()).replace("J", "I")
        decrypted = []
        for i in range(0, len(cleaned), 2):
            c1, c2 = cleaned[i], cleaned[i + 1]
            r1, c1_idx = self._find_position(matrix, c1)
            r2, c2_idx = self._find_position(matrix, c2)
            if r1 == r2:
                decrypted.append(matrix[r1][(c1_idx - 1) % 5])
                decrypted.append(matrix[r2][(c2_idx - 1) % 5])
            elif c1_idx == c2_idx:
                decrypted.append(matrix[(r1 - 1) % 5][c1_idx])
                decrypted.append(matrix[(r2 - 1) % 5][c2_idx])
            else:
                decrypted.append(matrix[r1][c2_idx])
                decrypted.append(matrix[r2][c1_idx])
        return "".join(decrypted)

    def _decrypt_vigenere(self, data: str, key: str) -> str:
        decoded = []
        key = key.lower()
        key_idx = 0
        for ch in data:
            if ch.isalpha():
                shift = ord(key[key_idx % len(key)]) - ord("a")
                base = ord("A") if ch.isupper() else ord("a")
                decoded.append(chr((ord(ch) - base - shift) % 26 + base))
                key_idx += 1
            else:
                decoded.append(ch)
        return "".join(decoded)

    def _check_caesar(self, data: str):
        if self._looks_like_english(data):
            return None
        best = None
        best_hits = 0
        for shift in range(1, 26):
            sample = []
            for ch in data:
                if ch.isalpha():
                    base = ord("A") if ch.isupper() else ord("a")
                    sample.append(chr((ord(ch) - base - shift) % 26 + base))
                else:
                    sample.append(ch)
            text = "".join(sample)
            words = set(re.findall(r"[a-z]+", text.lower()))
            hits = len(words & self.common_words)
            if hits > best_hits:
                best_hits = hits
                best = (shift, text)
        return best


# ============================================================================
# API ADAPTER & MULTI-LAYER MAGIC PIPELINE (Same Single File)
# ============================================================================

_classifier = CyberChefUniversalClassifier()

OPERATIONS: List[Dict[str, Any]] = [
    {
        "id": "universal_classify",
        "name": "Universal Classifier",
        "description": "Runs CyberChefUniversalClassifier (encodings, hashes, archives, classical ciphers, and key-aware AES/ChaCha20/RSA).",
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


def get_diagnostics() -> Dict[str, Any]:
    """Returns backend runtime health, available crypto libraries, and detected issues."""
    libraries = {
        "pycryptodome": PYCRYPTODOME_AVAILABLE,
        "zstandard": ZSTD_AVAILABLE,
        "lz4": LZ4_AVAILABLE,
        "brotli": BROTLI_AVAILABLE,
    }
    issues: List[Dict[str, str]] = []
    if not PYCRYPTODOME_AVAILABLE:
        issues.append({
            "severity": "warning",
            "source": "backend/calculator.py",
            "message": "Optional package 'pycryptodome' is not installed; AES/ChaCha20/RSA key-aware decryption is disabled.",
        })
    if not ZSTD_AVAILABLE:
        issues.append({
            "severity": "info",
            "source": "backend/calculator.py",
            "message": "Optional package 'zstandard' is not installed; Zstd magic bytes will be identified without decompression.",
        })
    if not LZ4_AVAILABLE:
        issues.append({
            "severity": "info",
            "source": "backend/calculator.py",
            "message": "Optional package 'lz4' is not installed; LZ4 frames will be identified without decompression.",
        })
    if not BROTLI_AVAILABLE:
        issues.append({
            "severity": "info",
            "source": "backend/calculator.py",
            "message": "Optional package 'brotli' is not installed; Brotli decompression is disabled.",
        })

    return {
        "status": "ok",
        "service": "cryptolekh-python-backend",
        "backendMode": "real",
        "runtime": f"Python {platform.python_version()}",
        "calculatorFile": "backend/calculator.py",
        "libraries": libraries,
        "issues": issues,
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
    started = time.perf_counter()
    verdict = _classifier.identify(data, key=key, iv=iv, nonce=nonce, aad=aad)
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
    elif _classifier._looks_like_english(text):
        score += 20.0
    else:
        letters = re.findall(r"[a-zA-Z]", text)
        if letters:
            vowels = sum(1 for c in letters if c.lower() in "aeiouy")
            vr = vowels / len(letters)
            score += 12.0 if 0.24 <= vr <= 0.55 else 4.0

    score -= max(0, depth - 1) * 1.5
    if pr < 0.85:
        score *= pr

    return max(0, min(100, round(score))), text, True, pr, entropy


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

    if op_id == "universal_classify":
        text = raw.decode("utf-8", errors="replace")
        return _classifier.identify(text, key=key, iv=iv, nonce=nonce, aad=aad).encode("utf-8")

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
        text = raw.decode("utf-8").strip()
        if not _classifier._is_base58btc(text):
            raise ValueError("Invalid Base58BTC input.")
        return _classifier._decode_base58(text)

    if op_id == "rot13":
        return _classifier._rot13(raw.decode("utf-8")).encode("utf-8")

    if op_id == "rot47":
        return _classifier._rot47(raw.decode("utf-8")).encode("utf-8")

    if op_id == "atbash":
        return _classifier._atbash(raw.decode("utf-8")).encode("utf-8")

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
    started = time.perf_counter()
    steps = recipe.get("steps") if isinstance(recipe, dict) else []
    if not steps:
        return {
            "output": data,
            "elapsedMs": round((time.perf_counter() - started) * 1000),
        }

    current = data.encode("utf-8")
    for step in steps:
        current = _exec_step_bytes(current, step, key=key, iv=iv, nonce=nonce, aad=aad)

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
    if _classifier._is_base32(cleaned_b64):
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
    iv = request.get("iv") or None
    nonce = request.get("nonce") or None
    aad = str(request.get("aad") or "")

    if not data.strip():
        return {
            "results": [],
            "detectedEncoding": "Empty",
            "classifierVerdict": "Empty input",
            "elapsedMs": round((time.perf_counter() - started) * 1000),
            "backendMode": "real",
        }

    # 1. Always run CyberChefUniversalClassifier directly
    verdict = _classifier.identify(data, key=key, iv=iv, nonce=nonce, aad=aad)
    detected_label = verdict.split("(")[0].replace("This is ", "").strip()

    best_by_output: Dict[str, Dict[str, Any]] = {}

    if not verdict.startswith("Generic text or unrecognized"):
        verdict_bytes = verdict.encode("utf-8")
        ent = _compute_entropy(verdict_bytes)
        pr = _printable_ratio(verdict)
        is_key_verified = "authenticated_decryption: true" in verdict
        is_decoded = any(
            marker in verdict
            for marker in ("Decoded:", "Decrypted:", "Decompressed:", "candidate_plaintext:")
        )
        conf = 97 if is_key_verified else 92 if is_decoded else 86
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

    # 2. Multi-layer BFS decoding (handles chains like Base64 -> Gunzip, Hex -> ROT13, etc.)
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
                nxt = _exec_step_bytes(cur_bytes, step, key=key, iv=iv, nonce=nonce, aad=aad)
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
