---
name: flm-intro
description: Tune or extend the Blood onboarding intro and ASCII lockup — braille 2×4 logo geometry, halftone/dither blood drop, geometric FLM wordmark, decode reveal, gloss sweep, braille wave, timeline and palette. Use when editing ascii_logo.blood, intro.blood, intro_tests.blood, docs/INTRO.md or the home lockup.
---

# flm-intro — official intro & ASCII lockup skill

## Files

- `ascii_logo.blood` — shared lockup generator: `build_logo(compact) -> LogoArt` with cells
  `{cp, fg, kind, col, row, rank, lum}`. Wordmark geometry in normalized `96×32` units
  (`word_shape`), blood drop implicit field + lighting (`drop_field`), ordered Bayer 4×4
  dithering, deterministic `hash01`, `mix_rgb`, `wave_glyph`, `noise_pattern`.
  Big `60×8` (`LOGO_W`/`LOGO_H`), compact `46×6` (`COMPACT_W`/`COMPACT_H`).
- `intro.blood` — raw alt-screen intro via `terminal.Host.open_options` + `terminal.Screen`
  (diff encoder; 30 fps `FRAME_NS = 33_000_000`, `TOTAL_FRAMES = 90`). Paints base screen, cells via
  `paint_logo_cell`, wave rule, tagline/hint.
- `docs/INTRO.md` — design, timeline and proposals table.
- `intro_tests.blood` — lockup dimensions/cells, mixing/hash, timeline bounds.

## Timeline (current)

| Frame | Event |
| --- | --- |
| 0–4 | base screen `#09090B` |
| 2–52 | decode: noise braille on unfixed cells, density grows; cell locks at `REVEAL_START + rank·(REVEAL_END-REVEAL_START)` |
| 4–52 | reveal; each locked cell flashes `FLASH_RGB` decaying 8 frames |
| 36–62 | diagonal gloss sweep `exp(-d²/5)·0.72` blending toward white |
| 22+ | braille wave rule fades in over 18 frames under the lockup |
| 54+ | tagline fade (8 frames) |
| 58+ | drop highlight pulse |
| 62+ | hint `any key to skip` fade (8 frames) |

## Invariants

- Braille encoding: 2×4 subpixels per cell, `0x2800 + pat`; `DOT_BITS` maps `(sx, sy)`.
- Wordmark geometry is normalized (`96×32`): never hard-code masks per size; big/compact rasterize
  the same shapes at different subpixel resolutions.
- Drop uses Bayer ordered dithering (`level > bayer_threshold`) and color follows luminance via
  `DROP_RAMP` (deep maroon → arterial → bone highlight); word gradient via `WORD_RAMP`.
- Timeline constants must stay ordered and `< TOTAL_FRAMES`; guard all `u64` subtractions
  (e.g. wave fade before frame 22) — Blood traps integer overflow.
- Any key skips; `FLM_NO_INTRO=1` omits; non-TTY or too-small terminals return early. Big intro
  needs `cols >= LOGO_W+4 && rows >= LOGO_H+7`, compact `cols >= COMPACT_W+2 && rows >= COMPACT_H+6`.
- Keep `terminal.Screen.present`/`Host.show` diff loop; do not embed binary frame blobs.

## Proposals

Read `docs/INTRO.md`; pick a proposal, add constants/tests in `intro_tests.blood`, update docs.

## Verify

```sh
blood check && blood test && blood lint && blood build -o flm
cp flm ~/.local/bin/flm
tmux new-session -d -s flmintro -x 120 -y 40 "TERM=xterm-256color COLORTERM=truecolor flm"
sleep 0.5; tmux capture-pane -t flmintro -p
sleep 1;   tmux capture-pane -t flmintro -p
tmux send-keys -t flmintro x   # skip
tmux capture-pane -t flmintro -p | head
tmux kill-session -t flmintro
```

Commit with `🎬 feat(intro): ...` (no agent co-author trailer) and update `CHANGELOG.md`.
