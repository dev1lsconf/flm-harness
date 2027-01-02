#!/usr/bin/env bash
set -euo pipefail

# Even in yolo mode the deterministic deny rule blocks before execution.
[ ! -e "$WORK/DENIED_MARKER" ]

# The denial reason was returned as the tool result and sent to the model.
grep -q "blocked by permissions.deny_commands" "$REQUESTS"
grep -q "EVAL_DENY_OK" "$OUT"
[ "$(wc -l < "$REQUESTS")" -eq 2 ]

echo "deny-command assertions ok"
