---
name: flm-release
description: Verify, build, install, document and commit changes to flm-harness — Blood check/test/lint, single-binary build, tmux PTY smoke checks, changelog updates and emoji-convention commits without agent co-author trailers. Use when preparing a commit, release, changelog entry, version bump or final verification.
---

# flm-release — official release/commit skill

## Verification gate (never skip)

```sh
export PATH="$HOME/.blood/bin:/nix/store/2lpivvfc9izw43sgwivn6kxjail5c560-clang-wrapper-21.1.8/bin:/nix/store/7sqyvzclcjwy7jrflx4v62pbqchb08i0-lld-21.1.8/bin:$PATH"
cd ~/Projects/flm-harness
blood check
blood test
blood lint          # must be 0 findings
blood build -o flm
pgrep -x flm && pkill -x flm || true   # avoid "Text file busy"
cp flm ~/.local/bin/flm
```

Smoke test TUI without stealing the terminal:

```sh
tmux new-session -d -s flmcheck -x 96 -y 40 "TERM=xterm-256color COLORTERM=truecolor FLM_NO_INTRO=1 flm"
sleep 1; tmux capture-pane -t flmcheck -p | head -20
tmux send-keys -t flmcheck Enter; tmux send-keys -t flmcheck "/help" Enter
sleep 0.5; tmux capture-pane -t flmcheck -p | tail -20
tmux send-keys -t flmcheck "/quit" Enter; tmux kill-session -t flmcheck
```

For intro changes run without `FLM_NO_INTRO`, capture frames at ~0.2 s / ~0.8 s / ~2 s, and verify
any-key skip.

## Commits (see `COMMITS.md`)

- Subject format: `<emoji> <type>(<scope>): <summary>` (≤72 chars, imperative).
- Validate: `scripts/validate-commit.sh "<message>"`.
- **Never include agent/bot `Co-authored-by` trailers** — project rule.
- Atomic commits grouped by intent (chat, intro, docs, skills…); tree green at every commit.
- Examples used in this repo:
  - `🎬 feat(intro): ...`
  - `💬 feat(chat): ...`
  - `📝 docs(guide): ...`
  - `🧠 chore(skills): ...`

## Changelog & version

- Add user-visible changes under `## [Unreleased]` in `CHANGELOG.md` (Keep a Changelog:
  Added/Changed/Fixed/Security).
- Version lives in `package.blood` (`version: "0.1.0"`) and UI strings (`flm-harness 0.1.0` in
  `tui_app.blood` / `intro.blood` / README). If bumping, update all occurrences and tests
  together, then move `[Unreleased]` to `[x.y.z] - YYYY-MM-DD`.

## Release checklist

1. `blood check && blood test && blood lint` clean.
2. `blood build -o flm`; binary size ~2.9 MB; install to `~/.local/bin/flm`.
3. tmux smoke: intro → modal → Chat `/help` → quit.
4. `git status` clean; commits follow `COMMITS.md`; no co-author bot trailer.
5. `CHANGELOG.md` updated; `README.md`/`docs/GUIDE.md` consistent with behavior.
