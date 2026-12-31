---
name: flm-freellmapi
description: Work on the flm-harness FreeLLMAPI router client over Yggdrasil IPv6 — config and API key loading, HTTP/TLS service wiring, retries, SSE streaming, model filtering, tool calls and usage capture. Use when editing freellm.blood, config.blood, main.blood provider wiring, or network/router tests.
---

# flm-freellmapi — official router skill

## Files

- `config.blood` — parse `config.json` (`baseURL`, `modelsAPI`, `envVar`, `defaultModel`),
  `load_api_key` (`$FREELLM_API_KEY` or `~/.config/flm-harness/api-key` 0600).
- `freellm.blood` — `models()`/`fetch_models`, `complete`, `stream_complete`, `chat_stream`,
  `chat_once`, `FlmError`, `Usage`, `CompletionOutcome.usage`.
- `main.blood` — provider `provide { ... }` for HTTP/TLS/terminal/Clock.
- `freellm_tests.blood` — offline tests with `http.Client.Stub`.

## Hard requirements (learned from the fleet)

- **Yggdrasil IPv6**: `http.Client.Reactor(http.ClientReactorConfig.default().with_allow_private_ips(true))`.
- **TLS**: `http.tls.Live` + `tls.Unaudited` (pure Blood TLS; trust bundle includes Caddy CA for
  `*.ygg`). Do not switch to `HttpStream.open` — it fails with `address family not supported` on
  Ygg IPv6. Use `http.Client.open` + `read_body` + `SseParser`.
- **Linear structs are sealed outside pkg/http**: destructure with
  `http.OpenedResponse.into_parts(move opened)`, close body via
  `defer http.BodyHandle.close_quiet(move handle)`.
- **Retries**: `http.Client.Retry` backoff 4 attempts, `Retry-After`; router does its own failover
  and a tool call can take >30 s. Keep generous timeouts (`headers_ms: 60_000`, `idle_ms:
  120_000`, CLI `total_ms: 90_000`).
- **SSE protocol**: skip `[DONE]`; trailing chunk can carry only `usage` with `choices: []` —
  capture `sc.usage` before/independently of choices. Tool call arguments stream fragmented by
  `index`; accumulate into `ToolAccum`.
- **Models**: tool support lives in `supported_parameters` (also accept `supports_tools` for
  fixtures); `ready` from `execution_status == "ready"`.

## Effects and fork safety

A `fork` worker cannot touch non-shareable extern services (`std.sys.Env` blocked a fork). Worker
needs: `{ http.Client, std.sys.Fs, std.sys.Process, terminal.TermWakeSys }`. Ticker needs `{
std.sys.Clock, terminal.TermWakeSys }`, and `run_tui()`/`main.run()` must list `std.sys.Clock` in
`needs`.

Useful headers in responses: `X-Routed-Via`, `X-Request-Id`. Optional request headers:
`X-FreeLLM-Task-Type`, `X-FreeLLM-Cache: on|off`.

## Verify

```sh
blood check && blood test --engine native flm_harness.freellm && blood lint
```

- Add stub tests with `provide { http.Client.Stub(.empty()) } { http.ClientStubCtrl.on_post(...) }`.
- New `CompletionOutcome` fields must update both `stream_complete` and `complete` and be total
  (Option fields) to avoid breaking callers.
- Commit with `🌐 feat(freellm): ...`, `🐛 fix(freellm): ...`, `🔧 chore(config): ...` per
  `COMMITS.md`; no agent co-author trailers.
