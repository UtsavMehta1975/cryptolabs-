#!/usr/bin/env python3
"""
Independent verifier for `./crypto_harness/master_test_set.jsonl`.

Checks:
  1. Every record has EXACTLY the 6 required fields:
     id, algorithm, difficulty, key, ciphertext, plaintext
  2. Difficulty is strictly in {easy, medium, hard, insane}
  3. Key is present (non-empty string or dict)
  4. IDs are unique
  5. EVERY (algorithm, difficulty) pair has >= 100 records
  6. 100% of records pass `decrypt(key, ciphertext) == plaintext`

Writes `./crypto_harness/verification_report.json` and exits 0 only on 100% pass.
"""

from __future__ import annotations

import json
import os
import sys
import time
from collections import Counter, defaultdict
from typing import Any, Dict, List

HARNESS_DIR = os.path.dirname(os.path.abspath(__file__))
if HARNESS_DIR not in sys.path:
    sys.path.insert(0, HARNESS_DIR)

from ciphers import decrypt_record  # noqa: E402

MASTER_PATH = os.path.join(HARNESS_DIR, "master_test_set.jsonl")
REPORT_PATH = os.path.join(HARNESS_DIR, "verification_report.json")

REQUIRED_FIELDS = {"id", "algorithm", "difficulty", "key", "ciphertext", "plaintext"}
VALID_DIFFICULTIES = {"easy", "medium", "hard", "insane"}
MIN_PER_PAIR = 100


def verify() -> int:
    started = time.perf_counter()

    if not os.path.exists(MASTER_PATH):
        print(f"[FAIL] Missing master test set: {MASTER_PATH}", file=sys.stderr)
        return 1

    total_records = 0
    passed_roundtrip = 0
    failed_roundtrip = 0
    schema_errors = 0
    duplicate_ids = 0
    seen_ids = set()
    pair_counts: Dict[str, Counter] = defaultdict(Counter)
    sample_failures: List[Dict[str, Any]] = []

    with open(MASTER_PATH, "r", encoding="utf-8") as f:
        for line_no, line in enumerate(f, start=1):
            line = line.strip()
            if not line:
                continue
            total_records += 1
            try:
                rec = json.loads(line)
            except json.JSONDecodeError as exc:
                schema_errors += 1
                if len(sample_failures) < 20:
                    sample_failures.append({"line": line_no, "error": f"invalid_json: {exc}"})
                continue

            if not isinstance(rec, dict) or set(rec.keys()) != REQUIRED_FIELDS:
                schema_errors += 1
                if len(sample_failures) < 20:
                    sample_failures.append({
                        "line": line_no,
                        "error": f"invalid_fields: {sorted(rec.keys()) if isinstance(rec, dict) else type(rec).__name__}",
                    })
                continue

            rid = rec["id"]
            alg = rec["algorithm"]
            diff = rec["difficulty"]
            key = rec["key"]
            ct = rec["ciphertext"]
            pt = rec["plaintext"]

            if not all(isinstance(v, str) and len(v) > 0 for v in (rid, alg, diff, ct, pt)):
                schema_errors += 1
                if len(sample_failures) < 20:
                    sample_failures.append({"id": rid, "error": "empty_or_non_string_field"})
                continue

            if diff not in VALID_DIFFICULTIES:
                schema_errors += 1
                if len(sample_failures) < 20:
                    sample_failures.append({"id": rid, "error": f"invalid_difficulty: {diff}"})
                continue

            if key is None or (isinstance(key, str) and not key) or (isinstance(key, dict) and not key):
                schema_errors += 1
                if len(sample_failures) < 20:
                    sample_failures.append({"id": rid, "error": "missing_or_empty_key"})
                continue

            if not isinstance(key, (str, dict)):
                schema_errors += 1
                if len(sample_failures) < 20:
                    sample_failures.append({"id": rid, "error": f"invalid_key_type: {type(key).__name__}"})
                continue

            if rid in seen_ids:
                duplicate_ids += 1
            seen_ids.add(rid)

            pair_counts[alg][diff] += 1

            try:
                recovered = decrypt_record(alg, key, ct)
                if recovered == pt:
                    passed_roundtrip += 1
                else:
                    failed_roundtrip += 1
                    if len(sample_failures) < 20:
                        sample_failures.append({
                            "id": rid,
                            "algorithm": alg,
                            "difficulty": diff,
                            "error": "plaintext_mismatch",
                        })
            except Exception as exc:
                failed_roundtrip += 1
                if len(sample_failures) < 20:
                    sample_failures.append({
                        "id": rid,
                        "algorithm": alg,
                        "difficulty": diff,
                        "error": f"decrypt_exception: {exc}",
                    })

    # Verify every (algorithm, difficulty) pair has >= MIN_PER_PAIR records
    coverage_table: Dict[str, Dict[str, int]] = {}
    underfilled_pairs: List[Dict[str, Any]] = []
    algorithms = sorted(pair_counts.keys())
    for alg in algorithms:
        coverage_table[alg] = {}
        for diff in ("easy", "medium", "hard", "insane"):
            cnt = pair_counts[alg].get(diff, 0)
            coverage_table[alg][diff] = cnt
            if cnt < MIN_PER_PAIR:
                underfilled_pairs.append({
                    "algorithm": alg,
                    "difficulty": diff,
                    "count": cnt,
                    "required": MIN_PER_PAIR,
                })

    roundtrip_rate = (passed_roundtrip / total_records * 100.0) if total_records > 0 else 0.0
    all_pairs_covered = len(algorithms) > 0 and len(underfilled_pairs) == 0
    all_passed = (
        total_records > 0
        and schema_errors == 0
        and duplicate_ids == 0
        and failed_roundtrip == 0
        and passed_roundtrip == total_records
        and all_pairs_covered
    )

    report = {
        "status": "PASS" if all_passed else "FAIL",
        "verified_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "elapsed_seconds": round(time.perf_counter() - started, 3),
        "dataset_path": "crypto_harness/master_test_set.jsonl",
        "total_records": total_records,
        "total_algorithms": len(algorithms),
        "total_pairs": len(algorithms) * 4,
        "min_required_per_pair": MIN_PER_PAIR,
        "all_pairs_ge_100": all_pairs_covered,
        "underfilled_pairs": underfilled_pairs,
        "schema_errors": schema_errors,
        "duplicate_ids": duplicate_ids,
        "roundtrip_passed": passed_roundtrip,
        "roundtrip_failed": failed_roundtrip,
        "roundtrip_pass_rate_pct": round(roundtrip_rate, 4),
        "per_algorithm_counts": coverage_table,
        "sample_failures": sample_failures,
    }

    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print(
        f"[{'PASS' if all_passed else 'FAIL'}] Verified {total_records} records across "
        f"{len(algorithms)} algorithms ({len(algorithms)*4} pairs): "
        f"roundtrip={passed_roundtrip}/{total_records} ({roundtrip_rate:.2f}%), "
        f"schema_errors={schema_errors}, underfilled_pairs={len(underfilled_pairs)}"
    )
    return 0 if all_passed else 1


if __name__ == "__main__":
    raise SystemExit(verify())
