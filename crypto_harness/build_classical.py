#!/usr/bin/env python3
"""
Parses Cipher Corpus v0.6 (`raw/all.jsonl`), maps difficulties:
  beginner -> easy, intermediate -> medium, advanced -> hard, expert -> insane
verifies every ingested record with strict round-trip `decrypt(key, ciphertext) == plaintext`,
quarantines & logs any failing records, performs gap analysis, and generates verified
synthetic classical records so EVERY (algorithm, difficulty) pair has >=100 records.
"""

from __future__ import annotations

import json
import os
import random
import re
from collections import Counter, defaultdict
from typing import Any, Dict, List, Tuple

from ciphers import (
    AFFINE_COPRIMES,
    ALPHABET,
    decrypt_record,
    encrypt_record,
)

HARNESS_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_CORPUS_PATH = os.path.join(HARNESS_DIR, "raw", "all.jsonl")
CLASSICAL_OUT_PATH = os.path.join(HARNESS_DIR, "classical_records.jsonl")
QUARANTINE_PATH = os.path.join(HARNESS_DIR, "quarantine.jsonl")
GAP_REPORT_PATH = os.path.join(HARNESS_DIR, "gap_analysis.json")

DIFFICULTY_MAP = {
    "beginner": "easy",
    "intermediate": "medium",
    "advanced": "hard",
    "expert": "insane",
}

DIFFICULTIES = ["easy", "medium", "hard", "insane"]
TARGET_PER_PAIR = 120  # >=100 per (algorithm, difficulty)

CLASSICAL_ALGORITHMS = [
    "caesar",
    "rot13",
    "atbash",
    "affine",
    "vigenere",
    "beaufort",
    "gronsfeld",
    "autokey",
    "rail_fence",
    "scytale",
    "columnar_transposition",
    "monoalphabetic",
]

SPACES_STRIPPED_TYPES = {
    "vigenere",
    "beaufort",
    "gronsfeld",
    "autokey",
    "rail_fence",
    "scytale",
    "columnar_transposition",
}

ENGLISH_SENTENCES = [
    "THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG NEAR THE OLD RIVER BRIDGE",
    "CRYPTOGRAPHY PROTECTS CONFIDENTIAL MESSAGES ACROSS UNTRUSTED NETWORK CHANNELS",
    "CLASSICAL CIPHERS RELY ON SUBSTITUTION AND TRANSPOSITION OF ALPHABETIC SYMBOLS",
    "FREQUENCY ANALYSIS REVEALS HIDDEN STATISTICAL PATTERNS IN MONOALPHABETIC TEXT",
    "MODERN AUTHENTICATED ENCRYPTION GUARANTEES BOTH SECRECY AND MESSAGE INTEGRITY",
    "EVERY DISPATCH FROM THE NORTHERN OUTPOST ARRIVED BEFORE MIDNIGHT WITHOUT ERROR",
    "CAREFUL VERIFICATION ENSURES THAT DECRYPTION ALWAYS RECOVERS THE EXACT ORIGINAL",
    "HISTORICAL ARCHIVES PRESERVE FASCINATING EXAMPLES OF DIPLOMATIC AND FIELD CODES",
    "POLYALPHABETIC SCHEMES FLATTEN SINGLE LETTER DISTRIBUTIONS USING REPEATING KEYS",
    "TRANSPOSITION PERMUTES CHARACTER POSITIONS WHILE KEEPING LETTER COUNTS UNCHANGED",
    "THE OBSERVATORY RECORDED CLEAR SKIES AND STEADY WINDS ACROSS THE COASTAL RIDGE",
    "SECURITY BENCHMARKS REQUIRE BALANCED COVERAGE ACROSS EASY AND INSANE DIFFICULTY",
    "MATHEMATICAL INVERSES MODULO TWENTY SIX ENABLE CLEAN AFFINE CIPHER DECRYPTION",
    "WHEN KEYS REMAIN SECRET AND NONCES NEVER REPEAT CIPHERTEXT LOOKS PURELY RANDOM",
    "SHORT MESSAGES WITH LONG KEYWORDS POSE A SEVERE CHALLENGE FOR AUTOMATED DETECTORS",
]

KEYWORDS_SHORT = ["KEY", "SUN", "OWL", "CODE", "MINT", "WOLF", "GOLD", "RUNE", "LYNX", "JADE"]
KEYWORDS_MED = ["LEMON", "ZEBRA", "CIPHER", "ORACLE", "VECTOR", "QUARTZ", "ENIGMA", "MATRIX", "FALCON", "SPHINX"]
KEYWORDS_LONG = [
    "CRYPTOGRAPHY",
    "FORTIFICATION",
    "SUBTERRANEAN",
    "KALEIDOSCOPE",
    "ARCHAEOLOGIST",
    "CONSTELLATION",
    "THUNDERSTORM",
    "LABYRINTHINE",
    "METAMORPHOSIS",
    "TRANSPOSITION",
]


def _normalize_alpha(text: str) -> str:
    return "".join(ch for ch in text.upper() if "A" <= ch <= "Z")


def _normalize_corpus_key(alg: str, raw_key: Any) -> Any:
    if not isinstance(raw_key, dict):
        return raw_key
    if alg == "rot13":
        return {"shift": 13}
    if alg == "atbash":
        return {"mode": "atbash"}
    if alg == "caesar":
        return {"shift": int(raw_key.get("value", raw_key.get("shift", 3)))}
    if alg == "affine":
        return {"a": int(raw_key["a"]), "b": int(raw_key["b"])}
    if alg in ("vigenere", "beaufort", "autokey", "columnar_transposition"):
        return {"keyword": str(raw_key.get("value", raw_key.get("keyword", "")))}
    if alg == "gronsfeld":
        return {"digits": str(raw_key.get("value", raw_key.get("digits", "")))}
    if alg == "rail_fence":
        return {"rails": int(raw_key.get("value", raw_key.get("rails", 3)))}
    if alg == "scytale":
        return {"rows": int(raw_key.get("value", raw_key.get("rows", 3)))}
    if alg == "monoalphabetic":
        if "alphabet" in raw_key and raw_key["alphabet"]:
            return {"alphabet": str(raw_key["alphabet"]).upper()}
        return {"keyword": str(raw_key.get("value", raw_key.get("keyword", "ZEBRA")))}
    return raw_key


def ingest_corpus() -> Tuple[Dict[Tuple[str, str], List[Dict[str, Any]]], List[Dict[str, Any]], Dict[str, int]]:
    accepted: Dict[Tuple[str, str], List[Dict[str, Any]]] = defaultdict(list)
    quarantined: List[Dict[str, Any]] = []
    stats = Counter()

    if not os.path.exists(RAW_CORPUS_PATH):
        print("[warn] raw/all.jsonl not found; proceeding with pure synthetic classical generation.")
        return accepted, quarantined, dict(stats)

    with open(RAW_CORPUS_PATH, "r", encoding="utf-8") as f:
        for line_no, line in enumerate(f, start=1):
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
            except json.JSONDecodeError as exc:
                quarantined.append({"line": line_no, "reason": f"json_error: {exc}"})
                stats["json_errors"] += 1
                continue

            alg = rec.get("cipher_type")
            if alg not in CLASSICAL_ALGORITHMS:
                continue

            native_diff = rec.get("difficulty")
            diff = DIFFICULTY_MAP.get(native_diff)
            if not diff:
                continue

            # Only need up to TARGET_PER_PAIR verified real records per bucket
            if len(accepted[(alg, diff)]) >= TARGET_PER_PAIR:
                stats["skipped_bucket_full"] += 1
                continue

            # Keep English/Latin ASCII records cleanly verifiable
            ciphertext = rec.get("ciphertext", "")
            raw_plaintext = rec.get("plaintext", "")
            if not ciphertext or not raw_plaintext:
                quarantined.append({"id": rec.get("id"), "algorithm": alg, "reason": "empty_text"})
                stats["quarantined"] += 1
                continue

            try:
                key_obj = _normalize_corpus_key(alg, rec.get("key"))
                decrypted = decrypt_record(alg, key_obj, ciphertext)
            except Exception as exc:
                quarantined.append({
                    "id": rec.get("id"),
                    "algorithm": alg,
                    "difficulty": diff,
                    "reason": f"decrypt_exception: {exc}",
                })
                stats["quarantined"] += 1
                continue

            # Accept if exact match with raw plaintext OR exact match with spacing-removed plaintext
            # (Cipher Corpus stores spaces in plaintext even when spacing == "removed")
            expected_pt = None
            if decrypted == raw_plaintext:
                expected_pt = raw_plaintext
            elif rec.get("spacing") == "removed":
                norm_pt = _normalize_alpha(raw_plaintext)
                if decrypted == norm_pt and len(norm_pt) > 0:
                    expected_pt = norm_pt

            if expected_pt is None:
                quarantined.append({
                    "id": rec.get("id"),
                    "algorithm": alg,
                    "difficulty": diff,
                    "reason": "roundtrip_mismatch",
                })
                stats["quarantined"] += 1
                continue

            accepted[(alg, diff)].append({
                "id": f"corpus_{rec.get('id', f'{alg}_{line_no}')}",
                "algorithm": alg,
                "difficulty": diff,
                "key": key_obj,
                "ciphertext": ciphertext,
                "plaintext": expected_pt,
            })
            stats["ingested"] += 1

    return accepted, quarantined, dict(stats)


def _make_synthetic_plaintext(rng: random.Random, alg: str, difficulty: str) -> str:
    strip_spaces = alg in SPACES_STRIPPED_TYPES

    if difficulty == "easy":
        text = " ".join(rng.sample(ENGLISH_SENTENCES, 2))
        return _normalize_alpha(text) if strip_spaces else text

    if difficulty == "medium":
        text = rng.choice(ENGLISH_SENTENCES)
        if strip_spaces or rng.random() < 0.5:
            return _normalize_alpha(text)
        return text

    if difficulty == "hard":
        text = _normalize_alpha(rng.choice(ENGLISH_SENTENCES))
        length = rng.randint(28, min(52, len(text)))
        start = rng.randint(0, max(0, len(text) - length))
        return text[start : start + length]

    # insane: ultra-short (10-20 chars) or pure random uppercase letters (hardest for detectors)
    if rng.random() < 0.5:
        text = _normalize_alpha(rng.choice(ENGLISH_SENTENCES))
        length = rng.randint(10, 20)
        start = rng.randint(0, max(0, len(text) - length))
        return text[start : start + length]
    length = rng.randint(12, 24)
    return "".join(rng.choice(ALPHABET) for _ in range(length))


def _make_synthetic_key(rng: random.Random, alg: str, difficulty: str, pt_len: int) -> Dict[str, Any]:
    if alg == "caesar":
        return {"shift": rng.randint(1, 25)}
    if alg == "rot13":
        return {"shift": 13}
    if alg == "atbash":
        return {"mode": "atbash"}
    if alg == "affine":
        a = rng.choice([c for c in AFFINE_COPRIMES if c != 1])
        b = rng.randint(1, 25)
        return {"a": a, "b": b}
    if alg in ("vigenere", "beaufort", "autokey"):
        if difficulty == "easy":
            kw = rng.choice(KEYWORDS_SHORT)
        elif difficulty == "medium":
            kw = rng.choice(KEYWORDS_MED)
        elif difficulty == "hard":
            kw = rng.choice(KEYWORDS_LONG)
        else:
            kw = "".join(rng.choice(ALPHABET) for _ in range(rng.randint(12, 20)))
        return {"keyword": kw}
    if alg == "gronsfeld":
        d_len = {"easy": 4, "medium": 6, "hard": 10, "insane": 14}[difficulty]
        digits = "".join(str(rng.randint(1, 9)) for _ in range(d_len))
        return {"digits": digits}
    if alg == "rail_fence":
        max_rails = max(2, min(8, pt_len - 1))
        lo = {"easy": 2, "medium": 3, "hard": 4, "insane": 5}[difficulty]
        rails = rng.randint(min(lo, max_rails), max_rails)
        return {"rails": rails}
    if alg == "scytale":
        max_rows = max(2, min(8, pt_len - 1))
        lo = {"easy": 2, "medium": 3, "hard": 4, "insane": 5}[difficulty]
        rows = rng.randint(min(lo, max_rows), max_rows)
        return {"rows": rows}
    if alg == "columnar_transposition":
        if difficulty == "easy":
            kw = rng.choice(["ZEBRA", "GOLD", "CODE", "WOLF", "MINT"])
        elif difficulty == "medium":
            kw = rng.choice(["CIPHER", "ORACLE", "VECTOR", "QUARTZ", "FALCON"])
        elif difficulty == "hard":
            kw = rng.choice(["CRYPTOGRAPHY", "LABYRINTH", "BLACKSMITH", "MONOLITHIC"])
        else:
            kw = "".join(rng.sample(ALPHABET, rng.randint(7, 11)))
        return {"keyword": kw}
    if alg == "monoalphabetic":
        letters = list(ALPHABET)
        rng.shuffle(letters)
        return {"alphabet": "".join(letters)}
    raise ValueError(f"Unknown classical algorithm: {alg}")


def main() -> int:
    rng = random.Random(20261207)

    accepted, quarantined, ingest_stats = ingest_corpus()

    gap_analysis: Dict[str, Dict[str, Any]] = {}
    all_records: List[Dict[str, Any]] = []
    synthetic_count = 0

    for alg in CLASSICAL_ALGORITHMS:
        gap_analysis[alg] = {}
        for diff in DIFFICULTIES:
            existing = accepted[(alg, diff)]
            corpus_n = len(existing)
            needed = max(0, TARGET_PER_PAIR - corpus_n)
            gap_analysis[alg][diff] = {
                "from_corpus": corpus_n,
                "synthetic_added": needed,
                "total": corpus_n + needed,
            }

            all_records.extend(existing)

            for idx in range(needed):
                pt = _make_synthetic_plaintext(rng, alg, diff)
                key_obj = _make_synthetic_key(rng, alg, diff, len(pt))
                ct = encrypt_record(alg, key_obj, pt)
                recovered = decrypt_record(alg, key_obj, ct)
                assert recovered == pt, f"Synthetic round-trip failed for {alg}/{diff}/{idx}"

                all_records.append({
                    "id": f"synth_{alg}_{diff}_{idx:04d}",
                    "algorithm": alg,
                    "difficulty": diff,
                    "key": key_obj,
                    "ciphertext": ct,
                    "plaintext": pt,
                })
                synthetic_count += 1

    # Write classical records
    with open(CLASSICAL_OUT_PATH, "w", encoding="utf-8") as f:
        for rec in all_records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    # Write quarantined records log (capped at first 5000 details for readability)
    with open(QUARANTINE_PATH, "w", encoding="utf-8") as f:
        for q in quarantined[:5000]:
            f.write(json.dumps(q, ensure_ascii=False) + "\n")

    # Write gap analysis summary
    with open(GAP_REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(
            {
                "target_per_pair": TARGET_PER_PAIR,
                "ingest_stats": ingest_stats,
                "total_classical_records": len(all_records),
                "total_from_corpus": len(all_records) - synthetic_count,
                "total_synthetic_gap_fill": synthetic_count,
                "total_quarantined": len(quarantined),
                "per_algorithm_difficulty": gap_analysis,
            },
            f,
            indent=2,
        )

    print(
        f"[ok] Built {len(all_records)} classical records "
        f"(corpus={len(all_records) - synthetic_count}, synthetic={synthetic_count}, quarantined={len(quarantined)})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
