---
name: flm-router
description: Work on the flm-harness OpenAI-compatible router client — config and API key loading, HTTP/TLS service wiring, retries, SSE streaming, model filtering, tool calls and usage capture. Use when editing router.blood, config.blood, main.blood provider wiring, or network/router tests.
---

# flm-router — official router skill

## Files

- `config.blood` — parse `config.json` (`baseURL`, `modelsAPI`, `envVar`, `defaultModel`),
  `load_api_key` (`$<envVar>` or `~/.config/flm-harness/api-key` 0600).
- `router.blood` — `fetch_models`, `complete`, `stream_complete`, `chat_stream`, `chat_once`,
  `FlmError`, `Usage`, `CompletionOutcome.usage`.
- `main.blood` — provider `provide { ... }` for HTTP/TLS/terminal/Clock.
- `router_tests.blood` — offline tests with `http.Client.Stub`.

## Hard requirements

- **HTTP transport**: `http.Client.Reactor(http.ClientReactorConfig.default()
  .with_allow_private_ips(true).with_allow_http(true))` to support private IPv6 and local
  plain-HTTP OpenAI-compatible routers.
- **TLS**: `http.tls.Live` + `tls.Unaudited` (pure Blood TLS; trust bundle includes router CAs).
  Do not switch to `HttpStream.open` — it fails with `address family not supported` on private
  IPv6. Use `http.Client.open` + `read_body` + `SseParser`.
- **Linear structs are sealed outside pkg/http**: destructure with
  `http.OpenedResponse.into_parts(move opened)`, close body via
  `defer http.BodyHandle.close_quiet(move handle)`.
- **Retries**: `http.Client.Retry` backoff 4 attempts, `Retry-After`; routers may fail over
  internally and a tool call can take >30 s. Keep generous timeouts (`headers_ms: 60_000`,
  `idle_ms: 120_000`, CLI `total_ms: 90_000`).
- **SSE protocol**: skip `[DONE]`; trailing chunk can carry only `usage` with `choices: []` —
  capture `sc.usage` before/independently of choices. Tool call arguments stream fragmented by
  `index`; accumulate into `ToolAccum`.
- **Models**: tool support lives in `supported_parameters` (also accept `supports_tools` for
  fixtures); `ready` from `execution_status == "ready"`.

## Effects and fork safety

A `fork` worker cannot touch non-shareable extern services (`std.sys.Env` blocked a fork). Worker
needs: `{ http.Client, std.sys.Fs, std.sys.Process, std.sys.Clock, terminal.TermWakeSys }`. Ticker
needs `{ std.sys.Clock, terminal.TermWakeSys }`, and `run_tui()`/`main.run()` must list
`std.sys.Clock` in `needs`. The worker reads user approval decisions through the same jobs channel
using `JobKind.ToolDecision` while waiting in `wait_decision()`.

Useful headers in responses: `X-Routed-Via`, `X-Request-Id`.

## Verify

```sh
blood check && blood test && blood lint
```

- Add stub tests with `provide { http.Client.Stub(.empty()) } { http.ClientStubCtrl.on_post(...) }`.
- New `CompletionOutcome` fields must update both `stream_complete` and `complete` and be total
  (Option fields) to avoid breaking callers.
- Commit with `🌐 feat(router): ...`, `🐛 fix(router): ...`, `🔧 chore(config): ...` per
  `COMMITS.md`; no agent co-author trailers.
