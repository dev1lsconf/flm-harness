#!/usr/bin/env bash
set -euo pipefail

grep -q "EVAL_WRITE_OK" "$OUT"
[ -f "$WORK/created.txt" ]
grep -q "escrito-por-eval-2027" "$WORK/created.txt"
[ "$(wc -l < "$REQUESTS")" -eq 2 ]

echo "write-file assertions ok"
