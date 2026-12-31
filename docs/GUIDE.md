# Guía profesional de flm-harness

Esta guía cubre el proyecto completo: arquitectura, configuración, protocolo del router,
desarrollo, testing, extensión y operación. Para inicio rápido ver [`README.md`](../README.md).

## 1. Visión general

**FLM** (*Fast · Lean · Minimal*) es un harness de agentes escrito íntegramente en Blood que combina:

- un **router HTTP** compatible con OpenAI sobre IPv6 privado/TLS (o HTTP local),
- un **loop de tools** (`read_file`, `list_dir`, `write_file`, `run_command`) con aprobación de
  escritura y **panel lateral de archivo/diff**,
- una **TUI full-screen** minimalista con identidad Blood,
- un **intro animado** con gota braille, impacto radial + chispas, lockup braille
  halftone/dither, ambiente de lluvia/motas, gloss doble y **convergencia al Home sin modal**
  (el frame final coincide con el primer frame de la TUI).

Se compila a un binario único (`flm`, ~3.0 MB) sin dependencias de runtime.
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
│   fork ticker_loop: Clock.sleep(80ms) → TuiMsg.Tick               │
│ }                                                                 │
└───────┬───────────────────────────────┬───────────────────────────┘
        │ http.Client                  │ tools.blood
        ▼                              ▼
 router.blood                  read_file / list_dir / write_file /
 (models, complete,            run_command (ToolPolicy gates)
  stream_complete SSE)         config.blood (config + api-key)
```

### Responsabilidades por archivo

| Archivo | Rol |
| --- | --- |
| `main.blood` | Parseo CLI, wiring de servicios y `provide` root. |
| `config.blood` | `Config` desde `config.json`, `load_api_key`. |
| `router.blood` | Cliente HTTP compatible con OpenAI (`models`, `complete`, `stream_complete`, `usage`). |
| `tools.blood` | Schemas y dispatch de herramientas; `ToolPolicy { write, shell }`. |
| `agent.blood` | Loop headless usado por `flm agent`. |
| `tui_app.blood` | Estado TUI, reducer, renderer markdown, panel/aprobación, layout, worker y ticker. |
| `ascii_logo.blood` | Lockup braille FLM: geometría wordmark, gota halftone/dither, look modes, hash y paleta. |
| `home_layout.blood` | Layout compartido Home/intro: `home_layout(rows, art_h, big)` (logo, tagline, divisores, menú, hints, `top_gap`). |
| `intro.blood` | Renderer raw del intro (ambiente, decode, gloss doble, onda, flechas, convergencia al Home, look/tema). |
| `*_tests.blood` | Suite offline (config, router, tools, agent, tui, intro). |

## 3. Toolchain y build

- Blood **0.0.28** fijado (`package.blood`, `package.lock`); es pre-alpha y no hay compatibilidad
  hacia atrás.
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

Campos:

- `baseURL`: base del router, p. ej. `https://api.example.com/v1`.
- `modelsAPI`: endpoint de catálogo (por defecto `${baseURL}/models`).
- `envVar`: variable de entorno de la key (p. ej. `ROUTER_API_KEY`).
- `defaultModel`: modelo inicial (`auto`).
- `provider`, `name`: metadatos.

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
- Límite de pasos del agente: 8 iteraciones por turno; al exceder se emite `TurnError`.

### Uso de tokens

`Usage` (`prompt_tokens`, `completion_tokens`, `total_tokens`) se propaga:
`StreamChunk.usage → CompletionOutcome.usage → run_job (suma por turno) → TuiMsg.TurnDone.tokens →
statusline`.

## 6. TUI en detalle

### Estado y mensajes

- `TuiState`: `model`, `cwd`, `transcript`, `input`, `pending`, `busy`, `status`, `policy`,
  `scroll`, `spin`, `turn_spin`, `tool_running`, `last_tokens`, `last_ms`, pantalla, cursor de
  menú/models, `expand_tools`, `prompt_history`, `history_pos`, `history_draft`, `files`,
  `file_idx`, `panel_open`, `panel_mode`, `panel_scroll`, `approval_active`, `approval_path`,
  `approval_diff`, `approval_added`, `approval_removed`, `approval_auto`.
- Historial de prompts: `prompt_history` guarda cada prompt enviado (sin duplicar consecutivos);
  con el input vacío `↑` recuerda el último y navega hacia atrás, `↓` avanza y al pasar el final
  restaura `history_draft`; enviar, `esc` o `/clear` resetean `history_pos`. `PgUp/PgDn` conserva
  el scroll del transcript.
- `TuiMsg`: `Redraw`, `Tick`, `Delta`, `TurnDone`, `TurnError`, `ToolStarted`, `ToolFinished`,
  `ToolApproval`, `FilePreview`, `ModelsLoaded`, `ModelsError`.
- Aprobación: `ToolApproval` activa el modal con `y` (aprobar), `n`/`esc` (rechazar) y `a`
  (aprobar siempre en el turno, setea `approval_auto`). `handle_event` intercepta esas teclas
  antes que las pantallas (salvo `Ctrl-C`) y envía un `JobKind.ToolDecision` con `Job.decision`
  1/2/3 por el mismo canal de jobs; el worker espera en `wait_decision(jobs)` antes de llamar a
  `dispatch_tool` para `write_file`. `Job.approve_all` transporta `approval_auto` en los turnos
  siguientes.
- El reducer `update()` es puro/simple y devuelve `tui.Action`; los tests lo ejercitan directo.
- `handle_event()` mapea teclas por pantalla; `Ctrl-C` sale; `Ctrl-O` alterna `expand_tools`;
  `Ctrl-B` oculta/muestra el panel, `Ctrl-T` alterna `DIFF`/`FILE`, y con input vacío
  `Ctrl-U`/`Ctrl-D` hacen scroll del panel.

### Renderer de chat (`build_display`)

Cada `DisplayLine` lleva `prefix`, `body` (texto plano, útil para tests) y `spans: Vec<StyledSpan>`
(`kind` semántico). Estilos resueltos en `span_style()` / `prefix_style()` / `body_style()`;
`line_bg()` elige el fondo de fila (`base`, `surface` para tarjetas/código/tablas, `select_bg`
para la burbuja del usuario).

Anchos: `line_w = cols - 8` (interior del transcript tras root `2×1` + transcript `2×2`) y
`body_cols = line_w - 4 = cols - 12` para el prefijo máximo `  │ `/`  ⎿ ` (4 cols). Las tarjetas y
edges se dibujan a `line_w`; el contenido de tool card a `body_cols - 2`.

Markdown soportado:

- **Tipografía bold**: `text`, `you`, `assistant`, listas y celdas usan `#FAFAFA` + bold; la
  jerarquía visual usa pills/barras/reglas, no tamaño de fuente.
- **Headings** `#`–`####`: H1 pill `▌ Título` sobre `accent_dim` + regla `━`; H2 `▌` ámbar bold;
  H3 `▸` y H4 `·` peach bold.
- **Listas** `-`, `*`, `+`, `•`, `1.`: bullet `●` (nivel 0) o `▸` (anidadas) en acento; sangría
  colgante; wrap sobre el ancho disponible menos indent.
- **Inline**: `**bold**` acento sangre, `*em*` peach italic, `~~strike~~`, `` `code` `` con fondo
  `code_bg` + bold, enlaces `[label](url)` subrayados (`link` + `link_url`); marcadores sin cerrar
  se muestran literales (streaming estable).
- **Code fences** ```` ```lang ````: tarjeta `┌─ lang ───` (badge `code_lang`), líneas con prefijo
  `  │ ` y fondo `surface`, cierre `└───`; fences internos `diff`/`patch` clasifican cabeceras
  (`diff_header`), hunks (`diff_hunk`), `+` (`diff_add`), `-` (`diff_del`) y notas.
- **Tablas GFM**: `| a | b |` + separador `:---`/`---:`/`:---:` → rejilla `┌┬┐ / ├┼┤ / └┴┘` con
  cabeceras ámbar (`table_head`), alineación por columna y wrap de celdas si no cabe
  (`build_table`); si ni el mínimo cabe, se renderiza como texto.
- **Blockquotes** `> `: barra `▌` + texto italic subtext.
- **HR** `---` / `***` / `___`: línea `─` en `heading_rule`.
- **Párrafos**: líneas en blanco colapsadas a un spacer interno.

Bloques de transcript:

- **Usuario**: burbuja a todo el ancho con `you_pad` arriba/abajo sobre `select_bg`, prefijo `❯ `
  (continuación `  `) y texto bold; wrap a `body_cols + 2`.
- **Assistant**: markdown con prefijo `⏺ ` y continuación `  `; al completar el turno, si
  `TranscriptEntry.meta` no está vacío se añade `◷ 2.7s · 908 tok · via p/m` (`kind: "meta"`).
- **Tool calls**: tarjeta `╭─ ● <header> ─── ✓ done ` con badge de estado (`status_done` teal o
  `status_run` sangre + spinner), borde `card_border`/`card_border_run`; cuerpo `│ ` con preview
  inline `  ⎿ <l1>` y hint `… +N lines · ctrl+o to expand`; expandido (`ctrl+o`) muestra hasta 400
  líneas con `  ⎿ ` / `    `; cierre `╰───`. Si corre, `tool_running` pinta spinner y borde acento.
- **Error**: tarjeta `╭─ ✗ error ───` con borde/texto rojos y cuerpo `│ `.
- **Sistema/hint/result**: prefijo de rol (`· `, `  `), texto overlay/subtext.
- **Panel de archivo/diff**: con `cols >= 108` (`PANEL_MIN_COLS`) Chat divide transcript y panel
  (ancho `38%` clamped `36..64`, `border: .LeftThin`, padding `1×0`): header `✎ ruta +N −M  DIFF`
  (o `FILE`), contenido con `preview_diff_lines` (`+` teal, `-` rojo, contexto subtext) o
  `preview_content_lines` (números de línea overlay + código), scroll por `panel_scroll` y footer
  de atajos. El transcript se renderiza con `build_display_inner(s, cols - panel_w, cols)` para
  wrappear al ancho restante; en terminales angostos `build_display` agrega una tarjeta inline
  con el diff/archivo (hasta 18 líneas + hint). El modal de aprobación (`draw_approval`) usa
  `v.overlay("approval", ...)` centrado, se dimensiona al diff (cap por `rows`) y muestra keycaps
  `y`/`n`/`a`.

Streaming:

- `pending` se renderiza como markdown en vivo con prefijo `⏺ ` y cursor `▌` que parpadea con
  `(spin % 8) < 6`; el ancho de wrap reserva 1 celda para el cursor (`line_w - 1`).
- Si no hay texto aún, se muestra `⠋ <verbo>…` (Pensando, Razonando, Trabajando, Componiendo,
  Planificando, Revisando; cambia cada 24 ticks ≈ 1.9 s) en acento bold.

### Layout y tokens

- Root: `padding 2×1`, fondo `#09090B`; header, transcript, Models y statusline suman padding
  horizontal `2` para alinear `❯` (columna 5) con el interior del composer.
- Header: marca `⢿ flm` (dot braille Blood + wordmark bone bold), breadcrumb `›` en
  `border_focus` y pill ` CHAT ` / ` MENU ` / ` MODELS ` (`select_bg`); divider hairline.
- Chat: transcript `justify: .End`, composer redondeado con padding `1×1` y borde que pulsa
  (`#5A1520` ↔ `#52525B`) mientras `busy`; statusline con pill del modelo, cwd bold, `write`/
  `shell` `ON` en ámbar y spinner/`● ready` a la derecha. Se inserta un spacer entre todos los
  bloques del transcript. Con panel abierto, `v.row` contiene transcript (`Fill`) + panel
  (`fixed`); el ancho del panel se calcula antes de `build_display_inner` para que el wrap del
  transcript sea exacto.
- Alturas: `view_h = rows - 10` en Chat (header 1 + divider 1 + composer 5 + status 1 + padding
  vertical 2); `draw_models` usa `rows - 5` y descuenta header/hint.
- Home sin modal: contenido directo sobre `#09090B` (sin card/borde/fondo `surface`) usando
  `home_layout(rows, art_h, big)` de `home_layout.blood`. Lockup braille responsive (`74×10` si
  `rows >= 40 && cols >= 86`, estándar `60×8` si `rows >= 36 && cols >= 70`, compacto `46×6` si no);
  columna de ancho `art.w` centrada horizontalmente, `top_gap = (rows - 5 - content_h) / 2` desde
  `y = 3` (debajo de header/divider). Contenido big: logo, spacer, tagline centrada, spacer, divider
  acento, spacer, `MENU`, spacer, 6 filas `menu_entry` (no seleccionadas con fondo `base`,
  seleccionada `select_bg`), spacer, divider `border`, spacer, keycaps. Compact: logo, tagline
  centrada, spacer, `MENU`, 6 filas, keycaps. Header y statusline se dibujan en `y=1`, `y=2` y
  `y=rows-2`; el intro replica exactamente esas filas y el menú en su frame final para que el
  relevo a la TUI no tenga salto.
- Tokens: base `#09090B`, surface `#111113`, select_bg `#18181B`, code_bg `#1C1C1F`, overlay
  `#71717A`, text `#FAFAFA`, subtext `#A1A1AA`, acento Blood `#DC1F3A`, accent_dim `#5A1520`,
  error `#FF4057`, success `#4ADE80`, warning `#FBBF24`, link `#7DD3FC`, bordes `#27272A` /
  `#52525B`.

### Concurrencia y ticker

- El worker (`fork`) no puede tocar servicios no-shareable: por eso `run_command` usa
  `std.sys.command("sh")` + `-c` en vez de `shell_command` (`std.sys.Env` bloqueaba el fork).
- El ticker (`ticker_loop`) duerme con `std.sys.Clock.sleep(std.time.nanos(80_000_000))` y envía
  `TuiMsg.Tick`; el reducer solo devuelve `Redraw` si `busy`, si Models está cargando o en Home
  cada 4 ticks (pulso de la gota). Al cerrar la TUI se cierran `jobs` e `inbox`, los forks
  terminan y se liberan sinks/canales.
- `WakeChannel` + `Waker` despiertan el loop de la TUI para cada mensaje o tick.
- `update(.Tick)` devuelve `Redraw` si `busy`, si Models está cargando, o en Home cuando
  `(spin % 4) == 0` (~3 fps) para el pulso del highlight de la gota; en el resto no redibuja.

## 7. Herramientas y seguridad

| Tool | Descripción | Gate |
| --- | --- | --- |
| `read_file` | Lee archivo (límite de tamaño en `tools.blood`) | siempre |
| `list_dir` | Lista directorio | siempre |
| `write_file` | Escribe archivo | `ToolPolicy.write` (OFF) |
| `run_command` | Ejecuta comando shell | `ToolPolicy.shell` (OFF) |

- Activación: `/write`, `/shell` en chat; `space` sobre el item en Home; flags `--write`/`--shell`
  en `flm agent`.
- Con `write` activo, la TUI pide **aprobación por escritura** (`y`/`n`/`a`) mostrando un diff
  antes de ejecutar `write_file`; `a` auto-aprueba el resto del turno y los siguientes mientras
  `approval_auto` siga activo (se guarda en `TuiState`). El `run_command` headless no cambia.
- Si una tool está denegada, el resultado devuelto al modelo explica el motivo; no se ejecuta.
- No hay eval de strings de usuario en shell fuera de `run_command`; el binario no abre red más
  allá de los endpoints configurados.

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
3. Test offline en `tools_tests`/`tui_tests` (usar `std.sys.MemFs`/`Process.Test`).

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
`CONVERGE_START..CONVERGE_END` mueve el logo a `home_layout().logo_y`, funde ambiente/hint/onda y
revela header/status/menú idénticos al Home; el hold final mantiene `settle=1` (colores Home).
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

## 11. Referencias internas

- [`README.md`](../README.md) — overview y quick start.
- [`docs/BRAND.md`](BRAND.md) — marca FLM (Fast, Lean, Minimal), lockup, paleta y microcopy.
- [`docs/INTRO.md`](../docs/INTRO.md) — intro, look/tema, convergencia al Home y timeline.
- [`home_layout.blood`](../home_layout.blood) — geometría compartida del Home y del frame final del intro.
- [`COMMITS.md`](../COMMITS.md) — convención y leyenda de commits.
- [`CHANGELOG.md`](../CHANGELOG.md) — cambios.
- [`CONTRIBUTING.md`](../CONTRIBUTING.md) — flujo de contribución.
- [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) — atribuciones.
- `skills/` — skills operativas del proyecto.
