---
trigger: always_on
description: "Persistent rules for the cryptography test-data harness."
---
# Crypto Harness Rules
- NEVER delete `crypto_harness/` without explicit user approval.
- Any time the user says "test", "validate", or "benchmark" the detector,
  FIRST run `python crypto_harness/verify.py`. If it fails, rebuild before testing.
- If `master_test_set.jsonl` is missing or corrupted, rebuild it by re-running
  the workflow in `crypto_harness/GOAL.md`.
- ERROR POLICY: if a command fails, read stderr, patch the script, re-run.
  Make at least 3 repair attempts before reporting a blocker to the user.
- Every generated record MUST pass `decrypt(key, ciphertext) == plaintext`.
