#!/usr/bin/env bash
set -euo pipefail

# The HTTP MCP tool was advertised and called over HTTP.
grep -q "mcp__echoh__echo" "$REQUESTS"
[ "$(wc -l < "$REQUESTS")" -eq 2 ]

# The HTTP server's tool result came back through the MCP client.
grep -q "HTTP_ECHO_RESULT:http-mcp-99" "$REQUESTS"

grep -q "EVAL_HTTP_MCP_OK" "$OUT"

echo "mcp-http assertions ok"
