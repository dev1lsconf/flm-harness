#!/usr/bin/env bash
# Run flm eval scenarios against a scripted OpenAI-compatible stub.
# Requires: node >= 18, bash, and a built ./flm (or FLM_BIN=/path/to/flm).
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node "$DIR/run.mjs" "$@"
