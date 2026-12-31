# flm-harness

Harness en Blood sobre FreeLLMAPI (`https://freellmapi.ygg/v1`).

## Config

La config de `freellmapi.ygg` se extrajo de empryo a `config.json`:

- `baseURL`, `modelsAPI`, `envVar` (`FREELLM_API_KEY`), `defaultModel` (`auto`).
- Copia desplegable en `~/.config/flm-harness/config.json` (o `$FLM_CONFIG`).
- Key: `$FREELLM_API_KEY`, o `~/.config/flm-harness/api-key` (modo 0600).

## Comandos

```sh
flm                                          # binario único: abre la TUI (Menu · Chat · Models)
flm models                                   # catálogo: total / ready / ready+tools
flm chat [--model M] [--stream] <texto>      # completion (streaming SSE con --stream)
flm agent [--model M] [--write] [--shell] [--max-steps N] <texto>
                                             # loop de tool-calling: read_file, list_dir, write_file, run_command
flm help                                     # ayuda
```

## TUI (`flm` / `flm tui`)

Full-screen con `pkg/tui`, flujo de **gentle-ai** (Menu/Models/Chat con `j/k`, `space`,
`enter`, `esc`) y estética minimalista **Codex/Claude Code** con tokens **BloodUI**:
fondo `#09090B`, texto `#FAFAFA`, secundario `#A1A1AA`, terciario `#71717A`, bordes `#27272A`,
superficie `#111113`, acento Blood `#DC1F3A` (error `#FF4057`), éxito `#4ADE80`, warning `#FBBF24`.
Layout sin marco pesado y con aire: root padding, header breadcrumb `flm / <pantalla>` + `via`,
divider hairline, **modal de inicio** redondeada (card `surface`, borde `border_focus`, padding
2×2) con logo grande **gota + `FLM`** de 8 filas (drop en Blood, wordmark en gradiente neutro),
tagline `flm-harness 0.1.0 · Agents · Blood`, divider acento, `MENU`, cursor `▌` y footer de
teclas; prompt box redondeado más alto (`padding: 1×1`, `❯ Message flm…`); sin línea de ayuda
persistente; statusline `model · cwd · write/shell · ● ready` (o `⠋ <verbo>` / `✗ error`).

Tipografía: la TUI de terminal no puede cambiar la fuente del emulador. Claude Code recomienda
**JetBrains Mono / JetBrainsMono Nerd Font 13–14 px** (VS Code `chat.fontSize: 14`, Ghostty
`font-size = 14`); OpenCode tampoco fija fuente (se configura en la terminal). Recomendado:

```ini
# Ghostty / kitty / Alacritty
font-family = "JetBrainsMono Nerd Font"
font-size   = 14
```

Conversación estilo Claude Code: `❯` prompt, `⏺` respuesta, tool calls colapsadas a una línea
`⏺ Read(config.json)  ⎿ { … }` / `⏺ Bash($ ls -la)  ⎿ …` con `ctrl+o to expand`; `ctrl+o` alterna
verbose y muestra el output completo con prefijo `  ⎿ `; verbos de spinner variables
(Pensando, Razonando, Trabajando…).

Al abrir la TUI se reproduce un **intro animado** de ~2.8 s: un mar de sangre en half-blocks
(`▀`, rampa arterial de 64 tonos, olas viscosas con reflejos y gotas) sobre el que se revela fila
por fila la gota + `FLM` gigante (gradiente hueso → sangre), con oleadas sincronizadas, tagline
`flm-harness 0.1.0 · Agents · Blood` y `any key to skip`. Se omite con `FLM_NO_INTRO=1`.
El motor líquido está adaptado de [`scaryrawr/lolblood`](https://github.com/scaryrawr/lolblood)
(bloodcat, MIT © 2026 Mike Wallio) en `blood_pool.blood`; el renderer raw (Host + Screen diff)
vive en `intro.blood`.

Pantallas y teclas (como gentle-ai):

- **Menu**: `j/k` (o ↑/↓) navega, `enter` selecciona, `space` activa/desactiva
  `[ ] write_file` y `[ ] run_command`, `q` sale. Opciones: Chat, Models, write_file,
  run_command, Clear transcript, Quit.
- **Models**: lista el catálogo real de FreeLLMAPI (contexto, tools, ready); `j/k` mueve,
  `enter` fija el modelo, `r` recarga, `esc` vuelve al menú.
- **Chat**: `enter` envía, `↑/↓` scroll, `esc` vuelve al menú (o limpia el input si hay texto);
  dentro del input: `/model <id>`, `/model` (abre el picker), `/clear`, `/write`, `/shell`,
  `/quit`; `Ctrl-C` sale.

El trabajo de red/tools corre en un worker (`scope` + `fork`) que streamea `TuiMsg` al loop de UI
mediante canal + `WakeChannel`; el historial de conversación persiste entre turnos.

Cada request CLI imprime en stderr `routed-via`, `served-model` y `request-id`.

## Build e instalación (binario único)

```sh
export PATH="$HOME/.blood/bin:/nix/store/2lpivvfc9izw43sgwivn6kxjail5c560-clang-wrapper-21.1.8/bin:/nix/store/7sqyvzclcjwy7jrflx4v62pbqchb08i0-lld-21.1.8/bin:$PATH"
blood check && blood test && blood lint
blood build -o flm
mkdir -p ~/.local/bin && cp flm ~/.local/bin/flm
flm   # un solo comando, sin dependencias de runtime
```

## Notas

- Transporte: `http.Client.Reactor` con `allow_private_ips: true` (Yggdrasil es IPv6 no global),
  `http.tls.Live` + `tls.Unaudited` (TLS puro de Blood; pendiente `tls.awslc` si se resuelve el
  build FFI en el sandbox), y `http.Client.Retry` con backoff + `Retry-After` (4 intentos).
- `HttpStream.open` no soporta la dirección IPv6 de Ygg (`address family not supported`), así que
  el streaming SSE usa `Client.open` + `read_body` + `SseParser`.
- Tests offline: `http.Client.Stub`, `std.sys.MemFs`, `std.sys.Process.Test`, `std.sys.Env.Fixed`.
