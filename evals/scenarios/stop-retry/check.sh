#!/usr/bin/env bash
set -euo pipefail

# First final answer fails the stop hook -> feedback -> one more model call.
[ "$(wc -l < "$REQUESTS")" -eq 2 ]
grep -q "End-of-turn verification" "$REQUESTS"
grep -q "CHECK_FAIL_FIRST" "$REQUESTS"

# Only the last answer is printed by `flm agent`.
grep -q "EVAL_RETRY_FINAL" "$OUT"
if grep -q "EVAL_FIRST_FINAL" "$OUT"; then
  echo "first interim answer must not be printed" >&2
  exit 1
fi

# The CLI logs the failed/passing stop phases and the marker was created.
grep -q "failed=true" "$ERR"
[ -f "$WORK/check-pass" ]

# The retry was counted in metrics.
grep -q '"stop_retries":1' "$WORK/.flm/metrics.json"

echo "stop-retry assertions ok"
