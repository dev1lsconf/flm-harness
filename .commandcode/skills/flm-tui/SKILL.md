---
name: flm-tui
description: Modify or extend the flm-harness terminal UI in Blood — screens, modal, Models picker, statusline, markdown chat rendering, layout, colors, ticker animations and keys. Use when editing tui_app.blood or tui_tests.blood, adding TuiMsg/actions/screens, or fixing UI layout and styling.
---

# flm-tui — official UI skill

Work on the full-screen TUI (`tui_app.blood`) keeping the minimal, dark, Blood-accented aesthetic
and structured markdown responses.

## Mental model

- `TuiState` is the single state; `update(mut s, TuiMsg) -> tui.Action` is the reducer.
  `TranscriptEntry.meta` (default `""`) holds the turn footer (`◷ 2.7s · 908 tok · via p/m`).
- `build_display(s, cols) -> Vec<DisplayLine>` produces plain `body` (for tests) + `spans:
  Vec<StyledSpan>` (`kind` semantic). Roles render as: user bubble (`you_pad` + `you`), assistant
  markdown, tool cards (`build_tool_card`), error cards (`build_error_card`), system lines.
- `render_markdown(text, style, body_cols, line_w)` renders bold markdown: H1 pill + `━` rule,
  H2/H3 color bars, lists `●`/`▸`, em/strike/links/code, code fences as `┌─ lang`/`└` cards,
  `diff`/`patch` fences, GFM tables (`build_table`) and `▌` blockquotes.
- `draw(mut s, mut View<TuiMsg>)` declares the layout; `span_style`, `prefix_style`, `body_style`,
  `line_bg` map semantic kinds to `tui.Style` / row background. Header/statusline use padded spans
  (`v.badge` cannot be used inside `v.rich`). The Home lockup is rendered by `draw_logo()` from
  `ascii_logo.blood` (`build_logo(false|true)` / `build_logo_large()`; large needs
  `rows >= 40 && cols >= 86`, standard `rows >= 36 && cols >= 70`, else compact). Menu rows use
  `menu_entry()` (fixed lockup width, description column) and `key_hints_line()` keycaps.
- `handle_event` routes keys per screen; worker + ticker emit `TuiMsg` via `emit(sink, waker, ...)`.
  Chat input keeps `prompt_history` / `history_pos` / `history_draft`: with empty input `↑` recalls
  the last prompt and walks back, `↓` moves forward and restores the draft past the end; submit,
  `esc` and `/clear` reset history; `PgUp/PgDn` keep transcript scroll.
- `ticker_loop` sends `TuiMsg.Tick` every 80 ms; `update(.Tick)` must return `Redraw` **only** when
  busy or loading models.

## Invariants

- No `you`/`me` role labels anywhere in the transcript or UI.
- Never render provider names in header/title; the header brand is `⢿ flm` (Blood braille dot +
  bone wordmark) + breadcrumb `›` + soft pill ` CHAT ` / ` MENU ` / ` MODELS `.
- No persistent help line in Chat (the user removed it deliberately).
- Palette (`rose()`): base `#09090B`, surface `#111113`, select_bg `#18181B`, code_bg `#1C1C1F`,
  text `#FAFAFA`, subtext `#A1A1AA`, overlay `#71717A`, accent Blood `#DC1F3A`, accent_dim
  `#5A1520`, error `#FF4057`, success `#4ADE80`, warning `#FBBF24`, link `#7DD3FC`, border
  `#27272A`, border_focus `#52525B`. Keep the single blood accent.
- Layout formulas: `line_w = cols - 8` (transcript interior), `body_cols = line_w - 4 = cols - 12`
  for the 4-col tool/code prefix, tool card content `body_cols - 2`, user bubble wrap
  `body_cols + 2`; Chat transcript `view_h = rows - 10`; Models `body_h = rows - 5`; Home modal
  card `cols - 6` content.
- Tool policy (`write_file`, `run_command`) stays OFF by default.
- No comments in code unless attribution or non-obvious invariant.

## Common tasks

- **New TuiMsg**: add variant, handle in `update()`, emit with `emit`, add test.
- **New key**: add branch in `handle_*_keys`; use `tui.matches_chord(tui.chord(...), ev)`; add test
  with `terminal.Event.Key`.
- **New markdown style**: emit `StyledSpan { text, kind }`, add arm in `span_style()`; update
  `render_markdown()`/`emit_heading()`/`emit_code_top()`/`build_table()` rules; keep block widths at
  `line_w` / `body_cols` and add tests for plain `body` + span `kind`.
- **New card/badge**: edge rows use `kind: "card_edge"` (prefix `""`, spans span `line_w`), body
  rows prefix `"│ "`; badges are padded spans with explicit `background` (never `v.badge` inside
  `v.rich`). `build_tool_card` and `build_error_card` are the templates.
- **Footer per turn**: set `TranscriptEntry.meta` in `update(TurnDone)` via `turn_meta()`; render
  with `kind: "meta"` under the assistant entry.
- **New screen**: extend `enum Screen`, label in `draw` header match, add draw + key handler; keep
  `tui.TestApp` headless draw test green.
- **Models picker**: selected row uses `tui.TextOptions { width: .Fill, background: c.select_bg }`.
- **Empty/fits**: watch `body_cols` when adding prefixes; wrap with `wrap_spans()`/`wrap_line()`.

## Verify

Needs `blood`, `clang` (16+) and `lld` in `PATH`.

```sh
export PATH="$HOME/.blood/bin:$PATH"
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
