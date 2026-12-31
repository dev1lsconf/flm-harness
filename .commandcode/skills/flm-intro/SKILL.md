---
name: flm-intro
description: Tune or extend the Blood onboarding intro animation — liquid blood pool simulation, half-block renderer, FLM ASCII masks, splash timeline, falling drop, drips, gloss sweep, palette and proposals. Use when editing blood_pool.blood, intro.blood, intro_tests.blood or docs/INTRO.md.
---

# flm-intro — official intro skill

## Files

- `blood_pool.blood` — adapted from `scaryrawr/lolblood` (MIT; license header must stay). Liquid
  height field at 2 px/cell, viscous wave equation, mirroring borders, ambient rain/drips,
  `shade_indices()` producing 64-step palette indices with hysteresis, `ramp` (blood palette).
  Keep attribution in `THIRD-PARTY-NOTICES.md` and file header.
- `intro.blood` — raw alt-screen intro using `terminal.Host.open_options` + `terminal.Screen`
  (diff encoder, 30 fps `FRAME_NS = 33_000_000`, `TOTAL_FRAMES = 90`), timeline constants and
  masks.
- `docs/INTRO.md` — design + proposals table (✅ implemented vs future).
- `intro_tests.blood` — masks widths, ramp bounds, drip schedule bounds, blend.

## Timeline (current)

| Frame | Event |
| --- | --- |
| 0–5 | falling drop prelude (`█` + `▄` trail) descending to `base_y`; ambient + side splashes |
| 6 (`LOGO_START`) | impact: central splash 0.17/σ5; row 0 begins reveal; every 3 frames next row + 3 row splashes |
| 27 | wordmark complete |
| 30 (`TAGLINE_FRAME`) | tagline fade-in (8 frames); gloss sweep frames 30–52 `(frame-30)*2`, 3 cols |
| 31..66 (`DRIP_SPAWN`) | drips fall from `DRIP_COL` offsets; impact splash when reaching `pool_rows-1` |
| 36+ | hint `any key to skip` fade-in |
| 44, 58 | extra ambient splashes |
| 90 | exit raw → `tui.run` |

## Invariants

- Masks are bit rows (`WORD_MASK`: 38 bits, `DROP_MASK`: 8 bits); verify with tests.
- Splash coordinates are in **pixels** (`w = cols`, `h = pool_rows * 2`), so cell row `r` maps to
  pixel row `r * 2`.
- Any byte triggers skip; `FLM_NO_INTRO=1` skips. Non-TTY or `< 40x10` returns early.
- Big logo requires `cols >= 52 && pool_rows >= 10`; otherwise pool-only fallback.
- Palette: drop `DROP_COLORS`, wordmark `WORD_COLORS` (bone → blood), background `#09090B`,
  tagline `#A1A1AA`, hint `#71717A`; use `blend_rgb(a, b, t, denom)` for fades/highlights.
- Do not embed large binary frame blobs; animation is procedural.

## Proposals

When improving the intro:

1. Read `docs/INTRO.md` proposals table; pick an unimplemented idea.
2. Keep timeline within ~3 s and skippable.
3. Add constants/tests in `intro_tests.blood`.
4. Update the proposals table (mark ✅ or add rows).

## Verify

```sh
blood check && blood test && blood lint && blood build -o flm
cp flm ~/.local/bin/flm
tmux new-session -d -s flmintro -x 96 -y 40 "TERM=xterm-256color COLORTERM=truecolor flm"
sleep 0.5; tmux capture-pane -t flmintro -p
sleep 1;   tmux capture-pane -t flmintro -p
tmux send-keys -t flmintro x   # skip
tmux capture-pane -t flmintro -p | head
tmux kill-session -t flmintro
```

Commit with `🎬 feat(intro): ...` (no agent co-author trailer) and update `CHANGELOG.md`.
