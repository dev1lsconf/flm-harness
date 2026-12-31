---
name: flm-tui
description: Modify or extend the flm-harness terminal UI in Blood — screens, Home layout, Models picker, statusline, markdown chat rendering, layout, colors, ticker animations and keys. Use when editing tui_app.blood, home_layout.blood or tui_tests.blood, adding TuiMsg/actions/screens, or fixing UI layout and styling.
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
  (`v.badge` cannot be used inside `v.rich`). Home is rendered **without modal/card** directly on
  `base` using `home_layout(rows, art.h, big)` from `home_layout.blood`: outer body col
  `align:.Center, justify:.Start` + `top_gap` spacer + inner column width fixed `art.w`
  (`build_logo_large()` at `rows>=40 && cols>=86`, `build_logo(false)` at `rows>=36 && cols>=70`,
  else compact), logo, tagline centered, `MENU`, six `menu_entry()` rows (selected `select_bg`,
  others `base`), dividers and `key_hints_line()` keycaps. The raw intro converges to this exact
  layout (`paint_home_furniture` + `paint_tagline_final`), including header and statusline; keep
  both paths in sync when changing Home.
- `handle_event` routes keys per screen; worker + ticker emit `TuiMsg` via `emit(sink, waker, ...)`.
  Chat input keeps `prompt_history` / `history_pos` / `history_draft`: with empty input `↑` recalls
  the last prompt and walks back, `↓` moves forward and restores the draft past the end; submit,
  `esc` and `/clear` reset history; `PgUp/PgDn` keep transcript scroll.
- File panel + approval: `TuiMsg.ToolApproval` shows the centered diff modal (`y` approve, `n`/`esc`
  deny, `a` always for the turn) and stores the pending diff; `TuiMsg.FilePreview` populates
  `TuiState.files[]`/`file_idx` and opens the side panel. `build_diff(before, after)` returns
  prefix/suffix diff text + add/remove counts. Worker waits in `wait_decision(jobs)` for a
  `JobKind.ToolDecision` with `Job.decision` 1/2/3 before calling `write_file`; `approve_all`
  flows from `TuiState.approval_auto` into `Job`. Split threshold `PANEL_MIN_COLS = 108`:
  transcript/panel render via `build_display_inner(s, cols - panel_w, cols)` (60/40, panel clamped
  36–64); narrow terminals fall back to inline diff card in `build_display`. Panel keys:
  `ctrl+b` toggle, `ctrl+t` diff/file, `ctrl+u`/`ctrl+d` scroll (empty input);
  always delegate `ctrl+o`/`ctrl+c` before screen handlers, and intercept approval modal keys
  before everything except `ctrl+c`.
- `ticker_loop` sends `TuiMsg.Tick` every 80 ms; `update(.Tick)` must return `Redraw` **only** when
  busy, loading models, or on Home every 4 ticks (~3 fps) for the drop highlight pulse.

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
  `body_cols + 2`; split panel outer width clamped `36..64` (38% of cols, max `cols - 56`), panel
  inner width `panel_w - 3`; Chat transcript `view_h = rows - 10`; Models `body_h = rows - 5`; Home
  body height `rows - 5` with shared `home_layout(rows, art.h, big)` (large content 27 rows,
  compact 16, centered via `top_gap`). Home tagline is `FLM 0.1.0 · Fast · Lean · Minimal`
  centered under the logo.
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
