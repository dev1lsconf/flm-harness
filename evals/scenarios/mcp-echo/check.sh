#!/usr/bin/env bash
set -euo pipefail

# The namespaced MCP tool was advertised to the model.
grep -q "mcp__echo__echo" "$REQUESTS"

# Two round-trips: tool call request, then final answer.
[ "$(wc -l < "$REQUESTS")" -eq 2 ]

# The real stdio MCP server ran tools/call and its text result was fed back.
grep -q "ECHO_RESULT:hola-mcp-77" "$REQUESTS"

# The scripted final answer reached stdout.
grep -q "EVAL_MCP_OK" "$OUT"

echo "mcp-echo assertions ok"
