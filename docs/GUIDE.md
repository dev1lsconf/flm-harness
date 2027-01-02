# Guía profesional de flm-harness

Esta guía cubre el proyecto completo: arquitectura, configuración, protocolo del router,
desarrollo, testing, extensión y operación. Para inicio rápido ver [`README.md`](../README.md).

## 1. Visión general

**FLM** (*Fast · Lean · Minimal*) es un harness de agentes escrito íntegramente en Blood que combina:

- un **router HTTP** compatible con OpenAI sobre IPv6 privado/TLS (o HTTP local),
- un **loop de tools** (lectura/búsqueda/edición/ejecución, más web/git/blood según modo) con
  aprobación de escritura/shell, **modos de operación** (`plan` · `build` · `auto` · `yolo`) y
  **panel lateral de archivo/diff** con tabs,
- una **TUI full-screen** minimalista con identidad Blood,
- un **intro animado** con gota braille, impacto radial + chispas, lockup braille
  halftone/dither, ambiente de lluvia/motas, gloss doble y **convergencia al Home sin modal**
  (el frame final coincide con el primer frame de la TUI).

Se compila a un binario único (`flm`, ~3.6 MB en este toolchain) sin dependencias de runtime.
Marca, lockup, paleta y microcopy: [`docs/BRAND.md`](BRAND.md).

## 2. Arquitectura

```
┌──────────────────────────── main.blood ───────────────────────────┐
│  CLI: flm | tui | models | chat | agent | help                    │
│  provide { Host, PoolTasks, Libc, ExitCleanup, terminal.*,        │
│            http.DnsLookup, tls.Unaudited, http.tls.Live,          │
│            http.Client.Reactor(allow_private_ips, allow_http),    │
│            Retry }                                                │
└───────────────┬───────────────────────────────────────────────────┘
                │ run_tui()
                ▼
     intro.blood (Host + Screen, alt-screen, 30fps)
                ▼
┌─────────────────────────── tui_app.blood ─────────────────────────┐
│ state: TuiState (transcript, pending, policy, scroll, spin,        │
│        files/panel, approval…)                                     │
│ update(TuiMsg) → tui.Action (Redraw | Quit | None)                │
│ build_display(state, cols) → Vec<DisplayLine> con StyledSpan      │
│ draw(state, View) → header, transcript/panel, composer, status    │
│                                                                   │
│ scope {                                                           │
│   fork worker_loop: recv Job → run_job / list_models              │
│        run_job: stream_complete (SSE) → tool dispatch/approval    │
│        emite TuiMsg por Channel + WakeChannel                     │
│   fork ticker_loop: Clock.sleep(120ms) → TuiMsg.Tick              │
│ }                                                                 │
└───────┬───────────────────────────────┬───────────────────────────┘
        │ http.Client                  │ tools.blood
        ▼                              ▼
 router.blood                  18 tools: read/search/edit/patch,
 (models, complete,            shell, web, git, blood, todo, image
  stream_complete SSE)         (ToolPolicy + mode gates)
                               config.blood (config + api-key)
```

### Responsabilidades por archivo

| Archivo | Rol |
| --- | --- |
| `main.blood` | Parseo CLI (`--mode` TUI/agent), wiring de servicios y `provide` root. |
| `config.blood` | `Config` desde `config.json` (incluye `mode` opcional), `config_mode`, `load_api_key`. |
| `router.blood` | Cliente HTTP compatible con OpenAI (`models`, `complete`, `stream_complete`/`stream_complete_cancel`, `usage`). |
| `tools.blood` | Schemas y dispatch de herramientas; `ToolPolicy { write, shell }`. |
| `hooks.blood` | Deny rules declarativas, hooks `pre_tool`/`post_tool`/`stop`, overlay `.flm/config.json` y `dispatch_with_hooks`. |
| `mcp_hub.blood` | Cliente MCP stdio fase 1: config de servers, handshake/list/call, tools `mcp__server__tool`, extracción de texto y `mcp_dispatch` con hooks. |
| `mode.blood` | `AgentMode { Plan, Build, Auto, Yolo }`: parseo/ciclo, policy, reglas de aprobación, prompts y `tool_specs_for_mode`. |
| `context.blood` | Bounding/poda del historial de mensajes (`bound_context`) y recorte de outputs grandes. |
| `session.blood` | Persistencia de sesiones en `.flm/sessions/`, puntero `latest` y resume (`--continue`/`--resume`). |
| `telemetry.blood` | Métricas acumuladas `.flm/metrics.json`, eventos recientes, clasificación de resultados y path de logs. |
| `doctor.blood` | Chequeo offline de toolchain/config/key/workspace para `flm doctor`. |
| `syntax.blood` | Syntax highlight liviano por línea para `json`, `ts`/`js`, `py` y `sh`. |
| `agent.blood` | Loop headless usado por `flm agent` (prompt/specs según modo, hooks y stop checks). |
| `tui_app.blood` | Estado TUI, modos, reducer, renderer markdown, panel/aprobación, layout, worker y ticker. |
| `ascii_logo.blood` | Lockup braille FLM: geometría wordmark, gota halftone/dither, look modes, hash y paleta. |
| `home_layout.blood` | Layout compartido Home/intro: `home_layout(rows, art_h, big)` (logo centrado, tagline, `MENU` abajo y `top_gap`). |
| `intro.blood` | Renderer raw del intro (ambiente, decode, gloss doble, onda, flechas, convergencia al Home, look/tema). |
| `*_tests.blood` | Suite offline: config, router, mode, agent/tools (`agent_tests`), syntax, TUI e intro. |

## 3. Toolchain y build

- Blood **0.0.30**; `package.lock` fija los paquetes first-party en `refs/tags/v0.0.30` y CI
  instala esa versión (`BLOOD_VERSION`). Es pre-alpha y no hay compatibilidad hacia atrás.
- Clang 16+ y `lld` requeridos para native build; `blood`, `clang` y `lld` deben estar en `PATH`
  (añade el toolchain de Blood si hace falta):

```sh
export PATH="$HOME/.blood/bin:$PATH"
```

- Dependencias directas (`package.blood`):
  `http`, `http.tls`, `tls`, `tui`, `terminal`, `ui.tokens`.
- `tui` requiere `allow_ffi` (símbolos del linker, sin C sources) y `ffi: Ffi {}` en la app.
- Grants relevantes: `http/schedule → Clock`, `http/tls.io → Fs, Net`.

### Ciclo de desarrollo

```sh
blood check          # parse + types + effects, rápido
blood test           # tests nativos (incluye VM), debe pasar 100%
blood lint           # 0 findings obligatorio
blood build -o flm   # binario único
cp flm ~/.local/bin/flm
```

Verificación interactiva recomendada (sin abrir una terminal real):

```sh
tmux new-session -d -s flmtest -x 96 -y 40 "TERM=xterm-256color COLORTERM=truecolor flm"
sleep 2; tmux capture-pane -t flmtest -p
```

Para tests rápidos de UI es preferible `tui.TestApp` (headless, determinista). Para el intro se
puede usar `FLM_NO_INTRO=1` o `script`/tmux.

## 4. Configuración y credenciales

### Fuentes de config

1. `$FLM_CONFIG` (ruta a JSON).
2. `~/.config/flm-harness/config.json`.
3. `./config.json` (copia del repo).

Además, si existe `.flm/config.json` en el directorio de trabajo, sus secciones
`permissions`/`hooks` se mergean como overlay de proyecto (ver más abajo). Los campos
`baseURL`/`envVar`/`mode` y el resto salen del archivo principal.

Campos:

- `baseURL`: base del router, p. ej. `https://api.example.com/v1`.
- `modelsAPI`: endpoint de catálogo (por defecto `${baseURL}/models`).
- `envVar`: variable de entorno de la key (p. ej. `ROUTER_API_KEY`).
- `defaultModel`: modelo inicial (`auto`).
- `mode`: modo inicial opcional (`plan`/`build`/`auto`/`yolo`, default `build`); `--mode` en CLI lo
  sobreescribe por sesión.
- `provider`, `name`: metadatos.

#### Hooks, deny rules y overlay de proyecto

Además de los campos anteriores, la config acepta dos objetos opcionales (si no están, el
comportamiento es el de siempre):

```json
{
  "permissions": {
    "deny_tools": ["run_command", "web_fetch"],
    "deny_commands": ["sudo", "git push --force", "rm -rf /"]
  },
  "hooks": {
    "pre_tool":  [{ "matcher": "run_command|write_file", "command": "scripts/pre.sh \"$1\"", "timeout_secs": 60 }],
    "post_tool": [{ "matcher": "*", "command": "scripts/post.sh \"$1\"" }],
    "stop":      [{ "name": "blood", "command": "blood check && blood test", "timeout_secs": 300 }],
    "stop_max_retries": 2
  }
}
```

- `permissions.deny_tools`: nombres de tool bloqueados. Cada regla es `*`, un nombre exacto o
  una lista separada por `|`/`,` (`run_command|write_file`).
- `permissions.deny_commands`: prefijos para `run_command`. La coincidencia se evalúa sobre el
  comando completo y sobre cada segmento separado por `;`, `|`, `&` o saltos de línea, así que
  `echo x; sudo …` también bloquea. Es intencionalmente fail-closed: el prefijo `rm` cubre `rmdir`.
- `hooks.pre_tool`: se ejecuta antes de la tool cuyo nombre coincida. Si termina con código
  distinto de 0 (o timeout), la tool **no se ejecuta** y su stdout/stderr se devuelve al modelo
  como error legible.
- `hooks.post_tool`: se ejecuta después; si falla, su salida se anexa como nota al resultado de
  la tool para que el modelo reaccione.
- `hooks.stop`: comandos de verificación al final de cada turno (sin tool calls pendientes). Si
  alguno falla, el harness **no cierra el turno**: agrega un mensaje `user` con la salida y una
  instrucción de corrección y vuelve a invocar al modelo, hasta `stop_max_retries` (por defecto 2).
  En la TUI cada stop hook se ve como una tarjeta `⚙ StopCheck`; en `flm agent` el resultado se
  imprime por stderr (`stop check: ran=N failed=bool`).
- Contexto de tool: los hooks `pre_tool`/`post_tool` reciben `$1` = nombre de la tool y `$2` =
  argumentos JSON (recortados a 4000 bytes). Los stop hooks no reciben contexto.
- Los comandos se ejecutan con `sh -c` bajo `timeout --signal=KILL <n>s` (fallback a `sh` directo
  si `timeout` no existe); la salida se recorta a 8 KB.

**Overlay de proyecto `.flm/config.json`**: además del archivo de config activo, `flm` lee
`.flm/config.json` en el directorio de trabajo y mezcla únicamente `permissions` y `hooks`. Los
arrays (`deny_tools`, `deny_commands`, `pre_tool`, `post_tool`, `stop`) se **concatenan** base →
proyecto; `stop_max_retries` toma el valor del overlay cuando la sección `hooks` existe. Un overlay
ausente o mal formado se ignora. Como `.flm/` está en `.gitignore`, es configuración local de la
máquina (útil para rutas de toolchain como `PATH` de clang); las reglas compartidas por el equipo
van en el `config.json` base o en la documentación del repo.

### API key

1. La variable de entorno indicada en `envVar` (p. ej. `$ROUTER_API_KEY`).
2. `~/.config/flm-harness/api-key` (permisos `0600` recomendados).

Errores de config/key salen por `FlmError` con mensaje legible y exit code 1.

## 5. Protocolo del router compatible con OpenAI

### Transporte

- **IPv6 privado / local**: direcciones no globales → `http.Client.Reactor` con
  `allow_private_ips: true`; `allow_http: true` habilita routers OpenAI-compatible servidos por
  `http://` local (p. ej. mock o servidor en loopback).
- **TLS**: `http.tls.Live` + `tls.Unaudited` (TLS puro de Blood). El bundle del sistema debe
  incluir la CA del router si es interna; `tls.awslc` quedó descartado por el build FFI en este
  entorno.
- **Streaming**: `HttpStream.open` rechaza direcciones IPv6 de overlay (`address family not
  supported`); por eso `stream_complete` usa `http.Client.open` + `read_body` + `SseParser`, con
  `OpenedResponse.into_parts(move opened)` y `BodyHandle.close_quiet`.
- **Retries**: `http.Client.Retry` (4 intentos, backoff 250 ms→4 s, deadline 120 s,
  `Retry-After` ≤ 5 s). El router puede hacer failover interno: un turno con tool call puede tardar
  >30 s; no reducir timeouts agresivamente.

### Endpoints y detalles

- `GET /models`: catálogo. El soporte de tools se detecta en `supported_parameters`
  (no existe `supports_tools` como campo fiable). `ready` viene de `execution_status == "ready"`.
  El catálogo y los perfiles virtuales (`auto`, `auto:<profile>`, `fusion`) dependen del router.
- `POST /chat/completions`:
  - mensajes con `tool_calls` / `tool_call_id` (omit empty);
  - `stream: true` envía chunks SSE con `delta.content` y `delta.tool_calls` fragmentados;
  - el tramo final puede ser un chunk **solo usage** (`choices: []`) — se captura `sc.usage` y se
    ignora para contenido;
  - headers útiles: `X-Routed-Via`, `X-Request-Id` (se muestran en UI/CLI);
  - los modelos pueden devolver múltiples tool calls; el worker los ejecuta en orden y reinyecta
    resultados como rol `tool`.
- Límite de pasos: el worker de la TUI usa 24 iteraciones por turno y emite `TurnError` al
  alcanzarlo (sugiere continuar); `flm agent` usa 8 por defecto, ajustables con `--max-steps N`.
  Los reintentos del stop hook consumen iteraciones del mismo loop y están acotados por
  `hooks.stop_max_retries` (2 por defecto).

### Uso de tokens

`Usage` (`prompt_tokens`, `completion_tokens`, `total_tokens`) se propaga:
`StreamChunk.usage → CompletionOutcome.usage → run_job (suma por turno) → TuiMsg.TurnDone.tokens →
statusline`.

## 6. TUI en detalle

### Estado y mensajes

- `TuiState`: `model`, `cwd`, `transcript`, `input`, `pending`, `busy`, `status`, `mode`, `policy`,
  `scroll`, `spin`, `turn_spin`, `tool_running`, `last_tokens`, `last_ms`, pantalla, cursor de
  menú/models, `expand_tools`, `prompt_history`, `history_pos`, `history_draft`, `files`,
  `file_idx`, `panel_open`, `panel_mode`, `panel_scroll`, `approval_active`, `approval_tool`,
  `approval_path`, `approval_command`, `approval_diff`, `approval_added`, `approval_removed`,
  `approval_scroll`, `slash_idx`, `toast`, `toast_spin`, `clip_request`, `mono`.
- Modos: `mode` (`plan`/`build`/`auto`/`yolo`) define el prompt del worker, los tool specs
  (en `plan` solo `read_file`/`list_dir`) y las aprobaciones; `policy` se deriva con
  `mode_policy()` y `/write`/`/shell` lo restringen (bloqueados en `plan`). `shift+tab` cicla el
  modo y resetea `policy`; `/mode X` lo fija; la statusline pinta el modo actual.
- Historial de prompts: `prompt_history` guarda cada prompt enviado (sin duplicar consecutivos);
  con el input vacío `↑` recuerda el último y navega hacia atrás, `↓` avanza y al pasar el final
  restaura `history_draft`; enviar, `esc` o `/clear` resetean `history_pos`. Con `/` activo,
  `↑/↓`/`tab`/`enter` operan sobre el popup de autocompletado. `PgUp/PgDn` conserva el scroll del
  transcript.
- `TuiMsg`: `Redraw`, `Tick`, `Delta`, `TurnDone`, `TurnError`, `ToolStarted`, `ToolFinished`
  (`detail`, `elapsed_ms`, `diff`), `ToolApproval` (`tool`, `path`, `command`, `diff`, `added`,
  `removed`), `FilePreview`, `ModelsLoaded`, `ModelsError`.
- Aprobación: `ToolApproval` activa el modal con `y` (aprobar), `n`/`esc` (rechazar) y `a`
  (aprobar el resto del turno actual; `auto_approve` es local al `run_job`). `handle_event`
  intercepta esas teclas antes que las pantallas (salvo `Ctrl-C`) y envía un
  `JobKind.ToolDecision` con `Job.decision` 1/2/3 por el mismo canal de jobs; `PgUp`/`PgDn`/`↑`/`↓`
  mueven `approval_scroll`. El worker espera en `wait_decision(jobs)` antes de ejecutar
  `write_file` o `run_command` según `mode_*_requires_approval`.
- `Job`: `kind`, `model`, `prompt`, `policy`, `mode`, `decision`; `JobKind.Cancel` permite al
  worker sondear el canal (`drain_cancel`) durante el stream y cortar vía
  `router.stream_complete_cancel` (el `esc` en Chat con `busy` lo envía y pone `status=canceling`).
- El reducer `update()` es puro/simple y devuelve `tui.Action`; los tests lo ejercitan directo.
- `handle_event()` mapea teclas por pantalla; `Ctrl-C` sale; `Shift-Tab` cicla modo; `Ctrl-O`
  alterna `expand_tools`; `Ctrl-Y` copia el último bloque de código (`clip_request` → OSC 52 en
  `run_tui` + toast); `Ctrl-B` oculta/muestra el panel, `Ctrl-T` alterna `DIFF`/`FILE`, y con input
  vacío `Ctrl-U`/`Ctrl-D` hacen scroll del panel y `Ctrl-N`/`Ctrl-P` recorren los archivos cacheados.

### Renderer de chat (`build_display`)

Cada `DisplayLine` lleva `prefix`, `body` (texto plano, útil para tests), `spans: Vec<StyledSpan>`
(`kind` semántico), `bg_w` (ancho fijo opcional de burbuja) y `gutter` (`"│"` para el riel de
turno). Estilos resueltos en `span_style()` / `prefix_style()` / `body_style()`; `line_bg()` elige
el fondo de fila (`base`, `surface` para tarjetas/código/tablas, `select_bg` para la burbuja del
usuario).

Anchos: `layout_metrics(cols)` deriva `pad_x` (`1` si `cols < 60`, si no `2`) y
`line_w = cols - (4·pad_x + 2)` (el `+2` es el riel de turno), `body_cols = line_w - 4`. Las
tarjetas y edges se dibujan a `line_w`; el contenido de tool card a `body_cols - 2`. En split
(`build_display_inner(s, cols - panel_w, actual_cols)`) el `pad_x` sale del ancho real del terminal.

Markdown soportado:

- **Tipografía sobria**: `text`, `you`, `assistant`, listas y celdas usan `#FAFAFA` en peso
  regular; bold reservado a headings/énfasis/inline code/badges. La jerarquía usa pills, barras y
  reglas, no tamaño de fuente.
- **Headings** `#`–`####`: H1 pill `▌ Título` sobre `accent_dim` + regla `━`; H2 `▌` bone bold;
  H3 `▸` y H4 `·` peach bold.
- **Listas** `-`, `*`, `+`, `•`, `1.`: bullet `●` (nivel 0) o `▸` (anidadas) en acento; sangría
  colgante; wrap sobre el ancho disponible menos indent.
- **Inline**: `**bold**` acento sangre, `*em*` peach italic, `~~strike~~`, `` `code` `` con fondo
  `code_bg` + bold, enlaces `[label](url)` subrayados (`link` + `link_url`); marcadores sin cerrar
  se muestran literales (streaming estable).
- **Code fences** ```` ```lang ````: tarjeta `┌─ lang ───` (badge `code_lang`), líneas con prefijo
  `  │ ` y fondo `surface`, cierre `└───`. Bloques de ≥4 líneas muestran gutter de números
  (`line_no`: `12 │ `), el wrap usa `↳ ` (`code_wrap`) y `syntax.blood` colorea strings
  (`code_str`), keywords (`code_kw`), números (`code_num`), comentarios (`code_comment`) y
  puntuación (`code_punct`) en `json`/`ts`/`js`/`py`/`sh`; fences `diff`/`patch` clasifican
  cabeceras (`diff_header`), hunks (`diff_hunk`), `+` (`diff_add`), `-` (`diff_del`) y notas.
- **Tablas GFM**: `| a | b |` + separador `:---`/`---:`/`:---:` → rejilla `┌┬┐ / ├┼┤ / └┴┘` con
  cabeceras bone bold (`table_head`), alineación por columna y wrap de celdas si no cabe
  (`build_table`); si ni el mínimo cabe, se renderiza como texto.
- **Blockquotes** `> `: barra `▌` + texto italic subtext.
- **HR** `---` / `***` / `___`: línea `─` en `heading_rule`.
- **Párrafos**: líneas en blanco colapsadas a un spacer interno.

Bloques de transcript:

- **Usuario**: burbuja `select_bg` ajustada al contenido (máx. 80% de `line_w`, `bg_w`), `you_pad`
  arriba/abajo, prefijo `▌ ` en acento (continuación `  `) y texto regular; fuera del riel de turno.
- **Assistant**: markdown con prefijo `⏺ ` y continuación `  `, con riel `│` en `gutter`; al
  completar el turno, si `TranscriptEntry.meta` no está vacío se añade
  `◷ 2.7s · 908 tok · via p/m` (`kind: "meta"`).
- **Tool calls**: `TranscriptEntry` guarda `tool`, `diff` y `ms`; tarjeta
  `╭─ ✎ <header> ─── ✓ done ` con icono por tool (`✎` write, `◫` read, `▤` list, `❯` bash),
  badge de estado (`status_done` teal o `status_run` sangre + spinner) con duración
  (`✓ 84ms`), borde `card_border`/`card_border_run`; cuerpo `│ ` con diff inline coloreado
  (`diff_add`/`diff_del`, hasta 6 líneas en collapsed), preview `  ⎿ <l1>` y hint
  `… +N lines · ctrl+o to expand`; expandido (`ctrl+o`) muestra hasta 400 líneas con `  ⎿ ` / `    `
  y cards individuales. Tools consecutivas en collapsed se agrupan en una card
  `╭─ ◫ 1 read · 1 write ─── ✓ done ` con una fila por tool (`│  ✎ Write(...)  ✓ 42ms`) y un hint
  `ctrl+o to expand`; cierre `╰───`.
- **Error**: tarjeta `╭─ ✗ error ───` con borde/texto rojos y cuerpo `│ `.
- **Sistema/hint/result**: prefijo de rol (`· `, `  `), texto overlay/subtext.
- **Panel de archivo/diff**: con `cols >= 108` (`PANEL_MIN_COLS`) Chat divide transcript y panel
  (ancho `38%` clamped `36..64`, `border: .LeftThin`, padding `1×0`): header `✎ ruta +N −M  DIFF`
  (o `FILE`) con contador de tabs `‹ 2/3 ›` cuando hay varios archivos cacheados (`ctrl+n`/`ctrl+p`
  rotan `file_idx` y resetean `panel_scroll`), contenido con `preview_diff_lines` (`+` teal, `-`
  rojo, contexto subtext) o `preview_content_lines` (números de línea overlay + código), scroll
  por `panel_scroll`, rail de scroll a la derecha y footer con posición `a–b/N` + atajos. El
  transcript se renderiza con `build_display_inner(s, cols - panel_w, cols)` para wrappear al ancho
  restante; en terminales angostos `build_display` agrega una tarjeta inline con el diff/archivo
  (hasta 18 líneas + hint) y el mismo contador de tabs. El modal de aprobación (`draw_approval`)
  usa `v.overlay("approval", ...)` centrado y **scrollable** (`approval_scroll`, `PgUp/PgDn`/`↑/↓`/
  `ctrl+u`/`ctrl+d`): para `write_file` muestra diff + contadores; para `run_command` muestra el
  comando envuelto en `$ ` (`command_preview_lines`); keycaps `y`/`n`/`a` (`a` = resto del turno).

Streaming:

- `pending` se renderiza como markdown en vivo con prefijo `⏺ ` y cursor `▌` que parpadea con
  `(spin % 8) < 6`; el ancho de wrap reserva 1 celda para el cursor (`line_w - 1`).
- Si no hay texto aún, se muestra `⠋ <verbo>…` (Pensando, Razonando, Trabajando, Componiendo,
  Planificando, Revisando; cambia cada 24 ticks ≈ 2.9 s con tick de 120 ms) en acento bold.

### Layout y tokens

- Root: `padding pad_x×1`, fondo `#09090B`, `pad_x = layout_metrics(cols).pad_x` (`1` si
  `cols < 60`, si no `2`); header, transcript, Models y statusline usan el mismo `pad_x`.
- Header: marca `⢿ flm` (dot braille Blood + wordmark bone bold), breadcrumb `›` en
  `border_focus` y pill ` CHAT ` / ` MENU ` / ` MODELS ` (`select_bg`); divider hairline; cuando
  Chat está scrolleado (`scroll > 0`) muestra pill derecha `↑ N líneas`.
- Chat: transcript `justify: .End` con empty state efímero (saludo + chips `/model`, `/mode`,
  `/write`, `/shell`) cuando no hay mensajes; riel de turno `│ ` de 2 cols al inicio de cada línea;
  rail de scroll de 1 col a la derecha cuando `total > view_h`; composer redondeado multilínea
  (`input_height = clamp(line_count, 1, 4)`) con borde que pulsa (`#5A1520` ↔ `#52525B`) mientras
  `busy` y popup de sugerencias `/` (fila de pills sobre el composer) cuando el input empieza con
  `/` sin espacios. Se inserta un spacer entre entradas del transcript. Con panel abierto,
  `v.row` contiene transcript (`Fill`), rail (`fixed 1` si aplica) y panel (`fixed`); el ancho del
  panel se calcula antes de `build_display_inner` para que el wrap sea exacto.
- Statusline: pill de modo (`plan`/`build` subtext/text, `auto` ámbar, `yolo` rojo sobre
  `select_bg`) + pill del modelo + cwd (si `cols >= 78`) + `write`/`shell` `ON` en ámbar (compactos
  a `w`/`s` si `cols < 78`); derecha: toast efímero, o spinner/`cancelando…` + `esc cancelar`
  mientras `busy`, o `✗ error`, o contexto (`▰▰▱▱ 8.2k/128k`, solo `cols >= 96` con modelo y tokens)
  + `● ready`. Las métricas por turno viven solo en el footer del mensaje.
- Alturas: `view_h = rows - (9 + input_height + slash_popup)` en Chat; `draw_models` usa
  `rows - 5` y descuenta header/hint.
- Home sin modal: contenido directo sobre `#09090B` (sin card/borde/fondo `surface`) usando
  `home_layout(rows, art_h, big)` de `home_layout.blood`. Lockup braille responsive (`74×10` si
  `rows >= 40 && cols >= 86`, estándar `60×8` si `rows >= 36 && cols >= 70`, compacto `46×6` si no);
  columna de ancho `art.w` centrada horizontalmente, logo centrado en el cuerpo (`top_gap` desde
  `y = 3`, debajo de header/divider) y sin movimiento vertical durante la convergencia. Debajo:
  tagline centrada (3 filas de aire en big, directa en compact) y `MENU` anclado abajo
  (`menu_y = rows - 9`) con 6 filas `menu_entry` (no seleccionadas con fondo `base`, seleccionada
  `select_bg`); sin divisor rojo, sin divisor inferior ni línea de keycaps. Header y statusline se
  dibujan en `y=1`, `y=2` y `y=rows-2`; el intro replica exactamente esas filas y el menú en su
  frame final para que el relevo a la TUI no tenga salto.
- Tokens: base `#09090B`, surface `#111113`, select_bg `#18181B`, code_bg `#1C1C1F`, overlay
  `#71717A`, text `#FAFAFA`, subtext `#A1A1AA`, acento Blood `#DC1F3A`, accent_dim `#5A1520`,
  error `#FF4057`, success `#4ADE80`, warning `#FBBF24`, link `#7DD3FC`, bordes `#27272A` /
  `#52525B`. `FLM_THEME=mono` (o `NO_COLOR`, con fallback `FLM_INTRO_THEME=mono` para el intro)
  cambia `Rose` a una rampa gris (`rose_for(true)`) vía `theme_mono_env()`.

### Concurrencia y ticker

- El worker (`fork`) no puede tocar servicios no-shareable: por eso `run_command` usa
  `std.sys.command("sh")` + `-c` en vez de `shell_command` (`std.sys.Env` bloqueaba el fork).
- El ticker (`ticker_loop`) duerme con `std.sys.Clock.sleep(std.time.nanos(120_000_000))` (120 ms)
  y envía `TuiMsg.Tick`; cada tick incrementa `spin`. Al cerrar la TUI se cierran `jobs` e `inbox`,
  los forks terminan y se liberan sinks/canales.
- `WakeChannel` + `Waker` despiertan el loop de la TUI para cada mensaje o tick.
- `update(.Tick)` devuelve `Redraw` según el estado: con toast activo redibuja (y lo limpia a los
  25 ticks); si `busy`, solo cada 2 ticks (`spin % 2 == 0`); si Models está cargando, cada tick; y
  en Home idle cada 6 ticks (`spin % 6 == 0`, ~1.4 fps) para el pulso de la gota. En el resto no
  redibuja.
- Cancelación: `esc` con `busy` envía `JobKind.Cancel`; `run_job` pasa `{ => drain_cancel(jobs) }`
  como probe a `router.stream_complete_cancel`, que chequea antes de cada `read_body` y devuelve
  `CompletionOutcome.cancelled = true` con lo parcial ya streameado; `TurnDone` muestra
  `turno cancelado` si no hubo texto. El `Stream` sigue sujeto a los timeouts del cliente.

## 7. Herramientas y seguridad

El set exacto vive en `tools.blood` (`tool_specs()` + `dispatch_tool()`), y `mode.blood` filtra qué
tools se exponen en `plan`.

| Tool | Descripción | Gate / nota |
| --- | --- | --- |
| `read_file`, `list_dir` | Lectura/listado en workspace | disponibles |
| `search_files` | Búsqueda por regex (`rg`/`grep`) | disponible |
| `web_fetch`, `web_search` | Lectura/búsqueda web | disponibles (con validaciones de URL/fetch) |
| `git_status`, `git_diff`, `git_log` | Inspección git read-only | disponibles |
| `read_image` | Lee imagen local y la codifica para modelos con visión | disponible |
| `write_file`, `edit_file`, `apply_patch` | Modifican archivos | `ToolPolicy.write` + modo/aprobación |
| `run_command` | Ejecuta comando shell (`sh -c`) | `ToolPolicy.shell` + modo/aprobación |
| `blood_check`, `blood_test` | Ejecuta `blood check`/`blood test` | `blood_check` también en `plan`; `blood_test` solo fuera de `plan` |
| `blood_build` | Ejecuta `blood build` | `ToolPolicy.write` |
| `todo` | Escribe/actualiza TODO local | `ToolPolicy.write` |
| `http_request` | Request HTTP GET/HEAD (solo lectura) | disponible; no gated por write |

Modos (`mode.blood`, default `build`, `--mode`/`config.json` lo sobreescriben por sesión):

| Modo | `write_file` | `run_command` | Tool specs | Prompt |
| --- | --- | --- | --- | --- |
| `plan` | denegado | denegado | solo lectura/búsqueda/web/git/check (`read_file`, `list_dir`, `search_files`, `web_*`, `git_*`, `blood_check`, `read_image`) | propone plan, sin ejecutar |
| `build` | aprobación con diff | aprobación con comando | todas | confirmación por la UI |
| `auto` | auto + `FilePreview` | aprobación con comando | todas | edita directo, confirma shell |
| `yolo` | auto + `FilePreview` | auto | todas | autónomo sin preguntar |

- `ToolPolicy` se deriva con `mode_policy(mode)`; `/write` `/shell` (o `space` en Home) restringen
  capabilities en modos no-`plan`; en `plan` responden `plan es solo lectura`. `shift+tab` cicla
  `plan → build → auto → yolo → plan` y resetea `policy` al default del modo.
- Con `build`, `write_file` pide **aprobación** (`y`/`n`/`a`) mostrando un diff y `run_command`
  muestra el comando a ejecutar; `a` auto-aprueba el resto del turno actual (el flag `auto_approve`
  es local al `run_job`, no persiste entre turnos). Con `auto` sólo `run_command` pide aprobación;
  con `yolo` nada pide aprobación. En headless (`flm agent`) no hay UI interactiva: `plan` fuerza
  solo lectura, `build` respeta `--write`/`--shell`, `auto` habilita write y `yolo` ambas.
- Si una tool está denegada, el resultado devuelto al modelo explica el motivo; no se ejecuta.
- **Deny rules y hooks** (`hooks.blood`): además de la policy por modo, `permissions.deny_tools`
  y `permissions.deny_commands` bloquean de forma determinista **antes** de cualquier aprobación,
  incluso en `yolo`; el matching de comandos es por prefijo y por segmento de shell (cubre cadenas
  con `;`, `&&`, `||`, `|` y saltos de línea). Los hooks `pre_tool`/`post_tool`/`stop` ejecutan
  comandos definidos por la persona operadora en la config (nunca por el modelo), con timeout y
  salida recortada; los stop hooks realimentan los fallos de verificación al modelo en vez de dejar
  terminar un turno en rojo. Estas reglas son defense-in-depth: no reemplazan el sandbox ni el
  confinamiento de rutas/SSRF existente.
- No hay eval de strings de usuario en shell fuera de `run_command`; el binario no abre red más
  allá de los endpoints configurados.

### Cliente MCP: stdio, Streamable-HTTP y resources

`config.json` acepta `mcp_servers` con transporte stdio (`command`/`args`) u HTTP (`url`, `bearer` opcional):

```json
{
  "mcp_servers": [
    { "name": "echo", "command": "node", "args": ["./mcp/echo.mjs"], "enabled": true },
    { "name": "remote", "url": "https://mcp.example.com/mcp", "bearer": "$TOKEN" }
  ]
}
```

- Al iniciar un turno con permiso `shell` el harness lanza cada servidor por stdio (JSON-RPC
  newline), hace `initialize` + `tools/list` y expone cada tool como
  `mcp__<server>__<tool>` con su `inputSchema` como schema de función.
- Las tools se exponen como `mcp__<server>__<tool>` con su `inputSchema` como schema de función;
  el transporte HTTP usa el cliente de alto nivel `mcp.http` (mismo modelo de llamada por operación).
- **Resources**: además de las tools, el harness expone `list_mcp_resources` (`{server?}`) y
  `read_mcp_resource` (`{server, uri}`), que llaman a `resources/list` y `resources/read` en
  stdio y HTTP; el contenido `Text` se inyecta al modelo y los `Blob` se marcan con su tamaño. El entorno
  del servidor hereda el de `flm` (útil para API keys ya exportadas).
- Los resultados de contenido `text` se reinyectan como tool message; el resto de tipos se marcan
  como `[image]`/`[resource]`.
- Permisos: las tools MCP siguen el mismo gate que `run_command` (`ToolPolicy.shell`). En `plan`
  no se exponen; headless las requiere vía `--shell`/modo; en TUI build/auto piden aprobación con
  el modal existente (`y`/`n`/`a`) y en `yolo` se ejecutan directo. Deny rules y hooks
  `pre_tool`/`post_tool` también aplican a los nombres `mcp__*`.
- Un servidor que no arranca o no responde `tools/list` se omite con un error acumulado en
  `connect_errors` (no tumba `flm`). El eval `mcp-echo` (`evals/lib/mcp_echo_server.mjs`) cubre
  handshake, list y call contra un servidor mínimo real.

## 8. Extender el proyecto

### Añadir un `TuiMsg`

1. Agregar variante en `enum TuiMsg`.
2. Manejar en `update()` devolviendo `tui.Action`.
3. Emitir desde worker/ticker con `emit(sink, waker, ...)`.
4. Tests en `tui_tests.blood` y `blood check`.

### Añadir un estilo markdown

1. `span_style()`: mapear `kind` → `tui.Style`.
2. `parse_inline()` o `render_markdown()`: emitir `StyledSpan { text, kind }`.
3. Test de `build_display` validando `spans[i].kind` y body plano.

### Añadir una tool

1. `tools.blood`: schema en `tool_specs()`, rama en `dispatch_tool()` + helper con gate si
   corresponde.
2. `tui_app.blood`: formato legible en `format_tool_call()`.
3. Test offline en `agent_tests.blood` (dispatch/policy de tools) y, si toca UI, `tui_tests.blood`
   (usar `std.sys.MemFs`/`Process.Test`).

### Añadir un slash command

1. `submit_text()` antes del envío al worker; devolver `Redraw`/`Quit`.
2. Actualizar `/help` y README.
3. Test en `tui_tests.blood`.

### Añadir animación al intro

Ver [`docs/INTRO.md`](INTRO.md). Puntos clave: `DROP_FRAMES`/`IMPACT_FRAME`, `REVEAL_START`/
`REVEAL_END`, `WAVE_START`, `GLOSS_START`/`GLOSS_END`, `GLOSS2_START`/`GLOSS2_END`,
`PULSE_FRAME`, `TAGLINE_FRAME`, `HINT_FRAME`, `CONVERGE_START`/`CONVERGE_END`, `TOTAL_FRAMES`;
geometría, look modes y colores en `ascii_logo.blood` (`build_logo`, `build_logo_large`,
`glyph_for_pattern`, `tint_rgb`, `LogoCell.rank` radial, `wave_glyph`, `mix_rgb`). La fase
`CONVERGE_START..CONVERGE_END` mantiene el logo y la tagline en su posición centrada
(`home_layout().logo_y`/`tagline_y`), funde ambiente/hint/onda y revela header/status/menú anclado
abajo, idénticos al Home; el hold final mantiene `settle=1` (colores Home).
`FLM_INTRO_LOOK=braille|blocks|dots|ascii` y `FLM_INTRO_THEME=arterial|mono` ajustan glifo y
paleta; `FLM_REDUCED_MOTION=1` muestra el Home final estático ~1.2 s.

## 9. Calidad y checklist de PR/commit

Antes de commitear:

```sh
blood check && blood test && blood lint
blood build -o flm
```

- Tests nuevos para lógica nueva (reducer, markdown, tools, usage).
- Verificación visual en tmux para cambios de layout/intro/chat.
- `blood lint` 0 findings.
- Commit según [`COMMITS.md`](../COMMITS.md): `<emoji> <type>(<scope>): <summary>`; **sin**
  trailer de co-autor del agente.
- Actualizar [`CHANGELOG.md`](../CHANGELOG.md) bajo `[Unreleased]` cuando corresponda.

## 10. Troubleshooting

| Síntoma | Causa / solución |
| --- | --- |
| `clang`/`lld` no encontrado | Exportar el PATH de toolchain (sección 3). |
| `address family not supported` | Usar `Client.open` + `read_body` + `SseParser` (ya implementado); no `HttpStream.open`. |
| HTTP error sin detalle | Revisar `FlmError.Http`/headers `X-Routed-Via`; suele ser failover transitorio del router; hay retries. |
| `Text file busy` al instalar `flm` | Un proceso `flm` viejo retiene el binario: `pkill -x flm` y reinstalar. |
| Intro demasiado largo / CI | `FLM_NO_INTRO=1` o enviar cualquier tecla. |
| Reduced motion / accesibilidad | `FLM_REDUCED_MOTION=1` muestra el frame final estático ~1.2 s. |
| Intro distinto en terminal sin braille | Probar `FLM_INTRO_LOOK=blocks|dots|ascii`; `FLM_INTRO_THEME=mono` para paleta monocroma. |
| Router local sobre `http://` | `main.blood` habilita `with_allow_http(true)` en `Client.Reactor`; verificar `baseURL`/`modelsAPI` con `/v1`. |
| No aparecen tools en modelos | El router expone `supported_parameters: ["tools"]`; `model_has_tools` también acepta `supports_tools`. |
| Worker no compila por servicio | Un `fork` no puede usar servicios no-shareable (p. ej. `std.sys.Env`); usar `std.sys.command("sh")` u otro patrón. |
| TLS con CA interna falla | Verificar trust bundle (CA del router presente) y que `tls.Unaudited` esté en `provide`. |
| Modelos colgados en loading | El ticker requiere `std.sys.Clock` en `needs` de `run_tui` y `main.run`. |
| No aparece `.flm/logs/flm.jsonl` | Los logs de archivo son opt-in: ejecutar con `FLM_LOG=1` (o `FLM_LOG_FILE=ruta`); por defecto `std.Log` usa el sink nulo. |
| `flm doctor` reporta toolchain ausente | Es solo aviso para binarios precompilados; para compilar/testear exportar `~/.blood/bin` y clang/lld (sección 3). |

## 11. Observabilidad, métricas, doctor y evals

### Métricas (`telemetry.blood`)

Cada corrida de `flm agent` y cada turno de la TUI acumula contadores en
`.flm/metrics.json` (escritura atómica, patrón de `todo.json`): `agent_runs`/`tui_turns`,
`steps`, `tool_calls`/`tool_errors`, `denials`, `hook_blocks`, `stop_checks`/`stop_failures`/
`stop_retries`, tokens (`tokens_prompt`/`completion`/`total`) y `duration_ms`; `recent`
conserva los últimos 20 eventos compactos. El documento es local (`.flm/` está ignorado por
git) y si se corrompe se trata como vacío.

- `flm stats` imprime el resumen actual; `flm stats --json` vuelca el documento de métricas y
  `flm metrics` lo expone en formato **Prometheus/OpenMetrics** (`flm_*_total`, labels `kind` de
  tokens, gauge `flm_recent_events`), listo para redirigir a un `.prom`/node-exporter.
- La clasificación de resultados (`result_is_error`/`result_is_denial`/`result_is_hook_block`)
  y la acumulación (`metrics_record_turn`) son funciones puras cubiertas por
  `telemetry_tests.blood`; la persistencia se testea sobre `std.sys.MemFs`.

### Doctor (`doctor.blood`)

`flm doctor` hace un chequeo **offline** e imprime una lista `✓/!/✗`:

- toolchain: `blood`, `clang`, `lld`/`ld.lld`, `git` (solo avisos si faltan; un `flm` precompilado no necesita clang);
- configuración activa (`config_path` + parse, modo/modelo/hooks) y presencia de API key (nunca imprime su valor);
- workspace `.flm/`, número de sesiones, overlay `.flm/config.json`, métricas y logs.

Sale con código `1` solo si la config no se puede parsear o falta la API key.

### Logs estructurados (`std.Log` + paquete first-party `log`)

El código instrumentado usa la facade `std.Log` (`info`/`warn`) en puntos de orquestación
(inicio/fin de turno, denies, bloqueos de hooks, stop checks). Por defecto el provide raíz usa
`std.Log.Null`: no se crea ningún archivo y el comportamiento es idéntico. Con `FLM_LOG=1`
—o `FLM_LOG_FILE=<ruta>`— `main.blood` compone una capa `log.File` (JSONL append, rotación a
~1 MB con 3 backups) que escribe en `.flm/logs/flm.jsonl`; cada línea es JSON con
`ts`/`level`/`kind`/`msg`. La capa se construye de forma anidada sobre `std.Log.Null` (mismo
patrón que los tests del paquete `log`) y un error al abrir el archivo avisa por stderr sin
impedir que `flm` arranque.

### Evals con router stub (`evals/`)

Además de los tests unitarios con `http.Client.Stub` (rutas estáticas), `evals/` ejecuta
escenarios **end-to-end contra el binario real** con un router OpenAI-compatible scripted:

```sh
blood build -o flm
./evals/run.sh                 # todos los escenarios
./evals/run.sh read-file       # uno o varios por nombre
KEEP_EVAL=1 ./evals/run.sh     # conserva workspaces/logs temporales
```

- `evals/lib/stub.mjs`: servidor Node que responde un **script secuencial** de respuestas
  (`final` o `tool_calls`) y vuelca cada request del agente a un JSONL.
- `evals/run.mjs` (+ `run.sh`): por cada `evals/scenarios/<name>/` crea un workspace y un
  `FLM_CONFIG` aislados, levanta el stub en un puerto libre, corre `./flm agent` y ejecuta el
  `check.sh` del escenario con `$WORK`, `$REQUESTS`, `$OUT`, `$ERR`.
- Cada escenario es `scenario.json` (`prompt`, `max_steps`, `mode`/`write`/`shell`,
  `config` con hooks/permissions, y `responses`), una carpeta `workspace/` semilla y
  `check.sh` con aserciones (`grep`, `test`, conteo de requests). Los incluidos:
  `read-file`, `write-file`, `deny-command` (deny en modo `yolo`) y `stop-retry`
  (hook que falla la primera vez y fuerza un segundo request).
- Requiere Node ≥ 18 y bash. El workflow manual
  [`.github/workflows/evals.yml`](../.github/workflows/evals.yml) (`workflow_dispatch`)
  instala Blood, compila `flm` y corre la misma suite.

## 12. Referencias internas

- [`README.md`](../README.md) — overview y quick start.
- [`docs/BRAND.md`](BRAND.md) — marca FLM (Fast, Lean, Minimal), lockup, paleta y microcopy.
- [`docs/INTRO.md`](../docs/INTRO.md) — intro, look/tema, convergencia al Home y timeline.
- [`home_layout.blood`](../home_layout.blood) — geometría compartida del Home y del frame final del intro.
- [`COMMITS.md`](../COMMITS.md) — convención y leyenda de commits.
- [`CHANGELOG.md`](../CHANGELOG.md) — cambios.
- [`CONTRIBUTING.md`](../CONTRIBUTING.md) — flujo de contribución.
- [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) — atribuciones.
- `skills/` — skills operativas del proyecto.
