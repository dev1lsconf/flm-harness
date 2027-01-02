#!/usr/bin/env bash
set -euo pipefail

# The scripted final answer reaches stdout.
grep -q "EVAL_READ_OK" "$OUT"

# Two model round-trips: tool call, then final answer.
[ "$(wc -l < "$REQUESTS")" -eq 2 ]

# The file contents were read by the tool and sent back to the model.
grep -q "codigo-secreto-eval-7781" "$REQUESTS"
grep -q '"role":"tool"' "$REQUESTS"

# The agent run persisted cumulative metrics into the temp workspace.
grep -q '"agent_runs":1' "$WORK/.flm/metrics.json"

echo "read-file assertions ok"
