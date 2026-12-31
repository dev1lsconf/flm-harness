---
name: flm-tools
description: Add or modify agent tools, ToolPolicy permission gates, the headless agent loop, or CLI subcommands in flm-harness. Use when editing tools.blood, agent.blood, main.blood command routing, or their tests.
---

# flm-tools — official tools/agent/CLI skill

## Files

- `tools.blood` — `ToolSpec` schemas (`tool_specs()`), `dispatch_tool(name, args, policy)` and
  `ToolPolicy { write, shell }`. Current tools: `read_file`, `list_dir`, `write_file`,
  `run_command`.
- `mode.blood` — `AgentMode { Plan, Build, Auto, Yolo }`, `parse_mode`, `mode_cycle`,
  `mode_policy`, approval rules (`mode_write_requires_approval` / `mode_shell_requires_approval`),
  `mode_system_prompt` and `tool_specs_for_mode` (plan exposes only read/list).
- `agent.blood` — headless tool-calling loop (`agent_run(..., mode)`) used by `flm agent`.
- `main.blood` — CLI parsing (`flm [--mode]`, `tui [--mode]`, `models`, `chat [--model] [--stream]`,
  `agent [--mode] [--model] [--write] [--shell] [--max-steps]`, `help`), root `provide`.
- `tui_app.blood` — `format_tool_call` for human-readable headers; `/write` `/shell` toggles and
  `/mode` / `shift+tab`.

## Security rules

- Default mode is `build`: `write_file` and `run_command` are allowed **only with approval** in the
  TUI (diff for write, command confirmation for shell); `plan` denies both and hides them from tool
  specs; `auto` auto-approves writes but confirms shell; `yolo` auto-approves both. Gate inside
  `dispatch_tool` using `policy.write` / `policy.shell` (derived from `mode_policy`); denied tools
  return a readable error string to the model, never execute. En la TUI, el worker emite
  `ToolApproval` (`tool`, path/command, diff) y espera una decisión (`JobKind.ToolDecision`
  1/2/3); `a` sólo auto-aprueba el resto del turno actual (`auto_approve` local a `run_job`);
  rechazar devuelve un error legible sin ejecutar.
- `run_command` uses `std.sys.command("sh")` + `-c` (not `shell_command`) because `std.sys.Env`
  is not shareable inside a `fork` worker.
- Validate paths / arguments at tool boundary; do not construct shell strings from unvalidated
  LLM arguments beyond the explicit `run_command` gate.
- Avoid secrets in command lines or logs; errors surface as tool text/`FlmError`.

## Adding a tool

1. `tools.blood`: append schema to `tool_specs()` with a clear description/parameters JSON schema.
2. Add branch in `dispatch_tool`; implement helper with permission/size limits where needed.
3. `tui_app.blood`: `format_tool_call()` mapping → `Read(path)`, `List(path)`, `Write(path, N
   bytes)`, `Bash($ cmd)`, or `name(preview)`.
4. Tests: offline (`std.sys.MemFs`, `std.sys.Process.Test`) and TUI reducer tool events.
5. Docs: update `README.md` tools table and `docs/GUIDE.md`.

## Adding CLI subcommand

- Parse in `run()` (`main.blood`); print usage on errors; exit 2 for usage errors, 1 for runtime
  errors; stderr metadata: `routed-via`, `served-model`, `request-id`.
- Keep all output via `std.sys.Stdio`; TUI never prints to stdout.

## Verify

```sh
blood check && blood test && blood lint && blood build -o flm
flm help
```

Commit with `🧰 feat(tools): ...`, `✨ feat(cli): ...`, `🔒 security(tools): ...` per `COMMITS.md`;
no agent co-author trailers. Update `CHANGELOG.md`.
