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
- `render_markdown(text, style, body_cols, line_w)` renders markdown: H1 pill + `━` rule, H2
  bone bold / H3 peach, lists `●`/`▸`, em/strike/links/code, code fences as `┌─ lang`/`└` cards
  (line numbers for ≥4 lines, `↳` wraps, syntax highlight via `syntax.blood`), `diff`/`patch`
  fences, GFM tables (`build_table`) and `▌` blockquotes.
- `draw(mut s, mut View<TuiMsg>)` declares the layout; `span_style`, `prefix_style`, `body_style`,
  `line_bg` map semantic kinds to `tui.Style` / row background. Header/statusline use padded spans
  (`v.badge` cannot be used inside `v.rich`). Home is rendered **without modal/card** directly on
  `base` using `home_layout(rows, art.h, big)` from `home_layout.blood`: outer body col
  `align:.Center, justify:.Start` + `top_gap` spacer + inner column width fixed `art.w`
  (`build_logo_large()` at `rows>=40 && cols>=86`, `build_logo(false)` at `rows>=36 && cols>=70`,
  else compact), logo centered, tagline centered, `MENU` + six `menu_entry()` rows (selected
  `select_bg`, others `base`) anchored bottom (`menu_y = rows - 9`); no red divider and no keycap
  hint line. The raw intro converges to this exact layout (`paint_home_furniture` +
  `paint_tagline_final`) without moving logo/tagline vertically, including header and statusline;
  keep both paths in sync when changing Home.
- Modes (`mode.blood`): `AgentMode { Plan, Build, Auto, Yolo }`; `TuiState.mode` + `policy =
  mode_policy(mode)`. `shift+tab` cycles in `handle_event` before screen dispatch (not while
  `approval_active`), `/mode <name>` sets it, `/write` and `/shell` (and Home space) restrict
  capabilities except in `plan`; the statusline shows a mode pill. `Job` carries `mode`/`policy`
  snapshotted at submit; worker updates `history[0]` system prompt per turn via
  `mode_system_prompt`, uses `tool_specs_for_mode`, and gates `write_file`/`run_command` with
  `mode_write_requires_approval` / `mode_shell_requires_approval`. `ToolApproval` carries `tool`
  (`write_file`/`run_command`), diff or command; `a` approves the rest of the current turn only
  (worker-local `auto_approve`, no persistent state). `JobKind.Cancel` is drained by the streaming
  probe (`router.stream_complete_cancel`); `esc` while busy sets `status="canceling"`.
- Chat composer is multiline (`tui.TextInputState.multiline()`; `input_height = clamp(lines,1,4)`
  drives composer height and `view_h = rows - (9 + input_height + slash_popup)`). Enter submits,
  Shift+Enter/Ctrl+J inserts newline. With input starting `/` (no space), `current_slash` shows a
  suggestion pill row above the composer; `↑/↓` select, `Tab`/`Enter` apply, `Esc` clears.
  `ctrl+y` copies the last fenced code block: `handle_event` sets `clip_request` + toast and
  `run_tui` flushes it with `terminal.clip_seq` to Stdio (OSC 52). Toasts expire after ~25 ticks.
- Transcript layout: `layout_metrics(cols)` → `pad_x` (1 if `cols<60` else 2), `line_w = cols -
  (4·pad_x + 2)` (gutter), `body_cols = line_w - 4`; `DisplayLine` has `bg_w` (fixed user bubble
  width, max 80% of `line_w`, includes gutter) and `gutter` (`"│"` for assistant/tool/error/pending
  turn lines). `transcript_view` renders a 2-col gutter (`│ ` or two spaces), then prefix, then
  spans; empty Chat shows `draw_chat_welcome` (chips `/model /mode /write /shell`). Right-side
  1-col scroll rail (`draw_scrollbar`) appears when `total > view_h`; header shows `↑ N líneas`
  when `scroll > 0`.
- Tool cards: `TranscriptEntry` has `tool`, `diff`, `ms`; `tool_icon` (`✎`/`◫`/`▤`/`❯`/`●`),
  `card_top_spans` badge (`running` or `✓ done` / `✓ <duration>`), inline diff lines (first 6
  collapsed, 400 expanded) using `diff_add`/`diff_del`; consecutive collapsed tool entries render
  as one `build_tool_group` card (`1 read · 1 write`) with a hint `ctrl+o to expand`. `ctrl+o`
  expands to individual cards.
- `handle_event` routes keys per screen; worker + ticker emit `TuiMsg` via `emit(sink, waker, ...)`.
  Chat input keeps `prompt_history` / `history_pos` / `history_draft`: with empty input `↑` recalls
  the last prompt and walks back, `↓` moves forward and restores the draft past the end; submit,
  `esc` and `/clear` reset history; `PgUp/PgDn` keep transcript scroll.
- File panel + approval: `TuiMsg.ToolApproval` (`tool`, diff or shell `command`) shows the
  scrollable centered modal (`y` approve, `n`/`esc` deny, `a` approve rest of turn;
  `PgUp/PgDn`/`↑/↓`/`ctrl+u`/`ctrl+d` scroll `approval_scroll`); `TuiMsg.FilePreview` populates
  `TuiState.files[]`/`file_idx` and opens the side panel; `ctrl+n`/`ctrl+p` cycle cached files
  (`‹ i/n ›` tab counter, resets `panel_scroll`); `build_diff(before, after)` returns
  prefix/suffix diff + add/remove counts. Worker waits in `wait_decision(jobs)` for a
  `JobKind.ToolDecision` with `Job.decision` 1/2/3 before executing `write_file` or `run_command`.
  Split threshold `PANEL_MIN_COLS = 108`: transcript/panel render via
  `build_display_inner(s, cols - panel_w, cols)` (60/40, panel clamped 36–64, scroll rail + `a–b/N`
  footer); narrow terminals fall back to inline diff card with tab counter. Panel keys:
  `ctrl+b` toggle, `ctrl+t` diff/file, `ctrl+u`/`ctrl+d` scroll (empty input);
  always delegate `ctrl+o`/`ctrl+c` before screen handlers, and intercept approval modal keys
  before everything except `ctrl+c`.
- `ticker_loop` sends `TuiMsg.Tick` every 80 ms; `update(.Tick)` must return `Redraw` **only** when
  busy, loading models, a toast is active (expires ~25 ticks), or on Home every 4 ticks (~3 fps) for
  the drop highlight pulse.

## Invariants

- No `you`/`me` role labels anywhere in the transcript or UI.
- Never render provider names in header/title; the header brand is `⢿ flm` (Blood braille dot +
  bone wordmark) + breadcrumb `›` + soft pill ` CHAT ` / ` MENU ` / ` MODELS `.
- No persistent help line in Chat (the user removed it deliberately).
- Palette (`rose()`): base `#09090B`, surface `#111113`, select_bg `#18181B`, code_bg `#1C1C1F`,
  text `#FAFAFA`, subtext `#A1A1AA`, overlay `#71717A`, accent Blood `#DC1F3A`, accent_dim
  `#5A1520`, error `#FF4057`, success `#4ADE80`, warning `#FBBF24`, link `#7DD3FC`, border
  `#27272A`, border_focus `#52525B`. Keep the single blood accent.
- Layout formulas: `layout_metrics(cols)` (`pad_x`, `line_w`, `body_cols`); Chat transcript
  `view_h = rows - (9 + input_height + slash_popup)`; Models `body_h = rows - 5`; Home body height
  `rows - 5` with shared `home_layout(rows, art.h, big)` (logo centered, tagline below, menu
  anchored at `rows - 9`). Home tagline is `FLM 0.1.0 · Fast · Lean · Minimal` centered under the
  logo. Statusline priority: full `cols>=96` (mode pill, model, cwd, write/shell, context gauge,
  ready); `<96` hides context; `<78` hides cwd and compacts write/shell to `w`/`s`. Theme:
  `rose_for(s.mono)` + `theme_mono_env()` (`FLM_THEME=mono`, fallback `FLM_INTRO_THEME`, or
  `NO_COLOR`) maps the palette to a grayscale ramp. `s.screen == .Chat` empty state is welcome
  chips, not a permanent footer.
- Tool policy: default mode `build` allows `write_file`/`run_command` with approval; `plan` is
  read-only; `auto` auto-approves writes; `yolo` auto-approves both. `/write`/`/shell` can restrict
  capabilities outside `plan`.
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
