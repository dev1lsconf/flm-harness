---
name: flm-tui
description: Modify or extend the flm-harness terminal UI in Blood — screens, modal, Models picker, statusline, markdown chat rendering, layout, colors, ticker animations and keys. Use when editing tui_app.blood or tui_tests.blood, adding TuiMsg/actions/screens, or fixing UI layout and styling.
---

# flm-tui — official UI skill

Work on the full-screen TUI (`tui_app.blood`) keeping the minimal Codex/Claude Code aesthetic and
Blood identity.

## Mental model

- `TuiState` is the single state; `update(mut s, TuiMsg) -> tui.Action` is the reducer.
- `build_display(s, cols) -> Vec<DisplayLine>` produces plain `body` (for tests) + `spans:
  Vec<StyledSpan>` (`kind` semantic).
- `draw(mut s, mut View<TuiMsg>)` declares the layout; `span_style`, `prefix_style`, `body_style`
  map semantic kinds to `tui.Style`.
- `handle_event` routes keys per screen; worker + ticker emit `TuiMsg` via `emit(sink, waker, ...)`.
- `ticker_loop` sends `TuiMsg.Tick` every 80 ms; `update(.Tick)` must return `Redraw` **only** when
  busy or loading models.

## Invariants

- No `you`/`me` role labels anywhere in the transcript or UI.
- Never render the string `FreeLLMAPI` in header/title; use `flm / <screen>` and `via <routed>`.
- No persistent help line in Chat (the user removed it deliberately).
- Palette (`rose()`): base `#09090B`, surface `#111113`, select_bg `#18181B`, code_bg `#1C1C1F`,
  text `#FAFAFA`, subtext `#A1A1AA`, overlay `#71717A`, accent Blood `#DC1F3A`, accent_dim
  `#5A1520`, error `#FF4057`, success `#4ADE80`, warning `#FBBF24`, border `#27272A`,
  border_focus `#52525B`. Keep the single blood accent.
- Layout formulas: Chat transcript `view_h = rows - 10`; Models `body_h = rows - 5`; modal card
  grid `body_cols = cols - 6`; code lines prefix `  │ ` (4 cols) still fit because `4 + (cols-6)
  = cols - 2 = content width`.
- Tool policy (`write_file`, `run_command`) stays OFF by default.
- No comments in code unless attribution or non-obvious invariant.

## Common tasks

- **New TuiMsg**: add variant, handle in `update()`, emit with `emit`, add test.
- **New key**: add branch in `handle_*_keys`; use `tui.matches_chord(tui.chord(...), ev)`; add test
  with `terminal.Event.Key`.
- **New markdown style**: emit `StyledSpan { text, kind }`, add arm in `span_style()`; update
  `render_markdown()` rules (headings, lists, fences, quotes, `---`, inline `.parse_inline`).
- **New screen**: extend `enum Screen`, label in `draw` header match, add draw + key handler; keep
  `tui.TestApp` headless draw test green.
- **Models picker**: selected row uses `tui.TextOptions { width: .Fill, background: c.select_bg }`.
- **Empty/fits**: watch `body_cols` when adding prefixes; wrap with `wrap_spans()`/`wrap_line()`.

## Verify

```sh
export PATH="$HOME/.blood/bin:/nix/store/2lpivvfc9izw43sgwivn6kxjail5c560-clang-wrapper-21.1.8/bin:/nix/store/7sqyvzclcjwy7jrflx4v62pbqchb08i0-lld-21.1.8/bin:$PATH"
blood check && blood test && blood lint && blood build -o flm
cp flm ~/.local/bin/flm
```

Visual check (headless or tmux):

```sh
tmux new-session -d -s flmtest -x 96 -y 40 "TERM=xterm-256color COLORTERM=truecolor FLM_NO_INTRO=1 flm"
sleep 1; tmux capture-pane -t flmtest -p; tmux kill-session -t flmtest
```

Commit with `💬 feat(chat): ...` / `🎨 style(tui): ...` / `🐛 fix(tui): ...` per `COMMITS.md`,
without agent co-author trailers. Update `CHANGELOG.md` under `[Unreleased]`.
