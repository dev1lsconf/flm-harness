---
name: flm-intro
description: Tune or extend the Blood onboarding intro and ASCII lockup — braille 2×4 logo geometry, halftone/dither blood drop, geometric FLM wordmark, decode reveal, gloss sweep, braille wave, timeline and palette. Use when editing ascii_logo.blood, intro.blood, intro_tests.blood, docs/INTRO.md or the home lockup.
---

# flm-intro — official intro & ASCII lockup skill

## Files

- `ascii_logo.blood` — shared lockup generator: `build_logo(compact) -> LogoArt` with cells
  `{cp, fg, kind, col, row, rank, lum}`. Wordmark geometry in normalized `96×32` units
  (`word_shape`), blood drop implicit field + lighting (`drop_field`), ordered Bayer 4×4
  dithering, deterministic `hash01`, `mix_rgb`, `wave_glyph`, `noise_pattern`, radial
  `reveal_rank`. Sizes: large `74×10` (`build_logo_large`), standard `60×8`, compact `46×6`.
- `intro.blood` — raw alt-screen intro via `terminal.Host.open_options` + `terminal.Screen`
  (diff encoder; 30 fps `FRAME_NS = 33_000_000`, `TOTAL_FRAMES = 126`, ~4.2 s). Paints ambient
  background matrix/motes (`paint_background`, `paint_motes`), falling drop prelude + radial ring
  + sparks (`paint_prelude`), cells via `paint_logo_cell` (double gloss, strong drop pulse,
  `settle` blend to Home colors), wave rule, staggered tagline/hint, then convergence to Home
  (`CONVERGE_START=78`, `CONVERGE_END=104`) drawing header/status/menu via `paint_home_furniture`;
  final hold 104–125 matches the first Home TUI frame; reduced motion shows that final frame.
- `home_layout.blood` — `home_layout(rows, art_h, big)` shared Home/intro geometry (`logo_y`
  centered, `tagline_y`, `menu_label_y`, `menu_y` anchored bottom, `top_gap`).
- `docs/INTRO.md` — design, timeline, convergence, look/theme env and proposals table.
- `intro_tests.blood` — lockup dimensions/cells, mixing/hash, look modes, mono tint, input filtering,
  timeline bounds.

## Timeline (current)

| Frame | Event |
| --- | --- |
| 0–12 | falling drop `⢿` from top to lockup center with `⠄` trail (ease `t²`) |
| 12 | impact: expanding dotted ring (16 frames), 28 sparks (28 frames), radial reveal starts |
| 12–48 | radial reveal (`ease_out_cubic` of `LogoCell.rank`); noise on pending cells; 8-frame flash |
| 26+ | braille wave rule fades in over 14 frames under the lockup |
| 36–54 / 48–66 | diagonal gloss sweep #1 + counter-gloss #2, `exp(-d²/5)` toward white |
| 48+ | drop highlight pulse (`0.12 + 0.18·sin`), staggered tagline (50+); hint (58+) |
| 78–104 | convergence: ambient/hint/wave fade; logo+tagline stay fixed at centered `home_layout`; header/status/menu (bottom-anchored) reveal (`home_reveal` from ct 0.34) |
| 104–125 | final Home hold identical to first TUI Home frame |

Look/theme env: `FLM_INTRO_LOOK=braille|blocks|dots|ascii` (glyph mapping via
`glyph_for_pattern`), `FLM_INTRO_THEME=mono|arterial` (`tint_rgb` luminance-ramp in mono).
`FLM_THEME=mono` takes precedence over `FLM_INTRO_THEME` and applies to TUI + intro; `NO_COLOR`
also forces mono.

## Invariants

- Braille encoding: 2×4 subpixels per cell, `0x2800 + pat`; `DOT_BITS` maps `(sx, sy)`.
- Wordmark geometry is normalized (`96×32`): never hard-code masks per size; big/compact rasterize
  the same shapes at different subpixel resolutions.
- Drop uses Bayer ordered dithering (`level > bayer_threshold`) and color follows luminance via
  `DROP_RAMP` (deep maroon → arterial → bone highlight); word gradient via `WORD_RAMP`.
- Timeline constants must stay ordered and `< TOTAL_FRAMES`; guard all `u64` subtractions
  (e.g. wave fade before `WAVE_START`, outro span) — Blood traps integer overflow.
- Skip only on real key input via `intro_input_should_skip` (ignores focus/mouse/CSI reports and
  launch keys during the first 6 frames); `FLM_NO_INTRO=1` omits; `FLM_REDUCED_MOTION=1` shows
  the steady final frame for ~1.2 s and exits on timeout or key; non-TTY or too-small terminals
  return early; `Host.size()` 0×0 falls back to 120×40.
- Intro and Home both pick large lockup at `rows >= 40 && cols >= 86`, standard at
  `rows >= 36 && cols >= 70`, else compact; Home is drawn without a modal/card directly on
  `#09090B`, logo stays centered (no vertical move in convergence), tagline centered, `MENU`
  anchored bottom, no red divider and no keycap hint line, and `home_layout()` is the single source
  of vertical positions. The final intro frame must match the first Home TUI frame; verify by
  diffing `FLM_REDUCED_MOTION=1` vs `FLM_NO_INTRO=1` captures. Home drop highlight pulses on idle
  (`(spin % 4) == 0` redraw in `update(.Tick)`).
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
