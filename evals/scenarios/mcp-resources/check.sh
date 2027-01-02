#!/usr/bin/env bash
set -euo pipefail

# Three model round-trips: list resources, read one, final answer.
[ "$(wc -l < "$REQUESTS")" -eq 3 ]

# The listed resource uri was fed back after list_mcp_resources.
grep -q "echo://note/1" "$REQUESTS"

# The resource body came back from resources/read and reached the model.
grep -q "RESOURCE_BODY:echo://note/1:hola-recurso-55" "$REQUESTS"

grep -q "EVAL_RESOURCES_OK" "$OUT"

echo "mcp-resources assertions ok"
