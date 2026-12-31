#!/usr/bin/env sh
# Validate flm-harness commit messages (see COMMITS.md).
# Usage: scripts/validate-commit.sh "💬 feat(chat): summary"
#        scripts/validate-commit.sh "$(git log -1 --pretty=%B)"
set -eu

msg="${1:-}"
if [ -z "$msg" ]; then
    msg=$(cat)
fi

subject=$(printf '%s\n' "$msg" | sed -n '1p')
types='feat|fix|style|perf|refactor|docs|test|chore|build|ci|security|revert'

# 1) Must begin with a non-ASCII emoji token, then <type>(optional scope): summary
if ! printf '%s\n' "$subject" | LC_ALL=C grep -Eq '^[^ -~]+ ('"$types"')(\([a-z0-9._/-]+\))?: .+$'; then
    echo "✗ subject must look like: <emoji> <type>(<scope>): <summary>" >&2
    echo "  got: $subject" >&2
    exit 1
fi

# 2) Subject length <= 72 characters (emoji counted as one character in UTF-8 locale)
if [ "$(printf '%s' "$subject" | LC_ALL=C.UTF-8 wc -m | tr -d ' ')" -gt 72 ]; then
    echo "✗ subject too long (> 72 chars): $subject" >&2
    exit 1
fi

# 3) No agent/bot co-author trailers (project rule)
if printf '%s\n' "$msg" | grep -Eiq '^Co-Authored-By:.*(bot|agent|commandcode|claude|opencode)'; then
    echo "✗ do not add agent/bot co-author trailers (see COMMITS.md)" >&2
    exit 1
fi

echo "ok: $subject"
