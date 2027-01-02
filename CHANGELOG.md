# Changelog

Todos los cambios relevantes se documentan aquí. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el versionado
[SemVer](https://semver.org/lang/es/).

## [Unreleased]

### Security

- **Documentación de seguridad** (`SECURITY.md`): guía completa con:
  - Modelo de seguridad por modos (plan/build/auto/yolo)
  - Tabla de permisos por modo con aprobación diferencial
  - Guardrails de tool policy y path security
  - Consideraciones de ejecución de comandos
  - Proceso de reporte de vulnerabilidades
  - Principios de defensa en profundidad
- **Hardening de herramientas** (`tools.blood`): confinamiento de rutas al workspace (solo
  relativas, sin traversal/absolutas) y rechazo de componentes symlink en las rutas comprobadas;
  validación SSRF para `web_fetch`/`http_request` (IPs privadas/locales y resolución DNS) con
  redirects manuales (máx. 5) revalidando cada destino; `run_command` envuelve `sh -c` con
  `timeout --signal=KILL 30s`; `apply_patch` es transaccional con journal, backup y rollback.

### Fixed

- **Crashes UTF-8**: el wrap de markdown del TUI y el quote JSON del router respetan fronteras de
  carácter (`floor_char_boundary`/`ceil_char_boundary`), evitando pánicos con texto multibyte.
- **Timer del statusline**: el tiempo transcurrido en un turno ocupaba 80 ms por tick cuando el
  ticker real es de 120 ms; ahora calcula `ticks × 120`.

- **Tests de TUI**: corregir firma de `handle_event` para aceptar parámetro `raw: [u8]` adicional;
  actualizar todas las llamadas en los tests para pasar array vacío `[]` como argumento.

- **TUI/portapapeles**: agregar `JobKind.ReadClipboard` y manejo de pegado en chat; el evento de
  pegado inserta el texto y, si no llega payload, se intenta leer el portapapeles del sistema por
  comandos disponibles (`wl-paste`/`xclip`/`xsel`/`pbpaste`).

### Added

- **MCP HTTP/Streamable y resources** (`mcp_hub.blood`, `config.blood`, `agent.blood`,
  `tui_app.blood`, `package.blood`): los servidores MCP aceptan `url` (transporte
  Streamable-HTTP vía `mcp.http`, con `bearer` opcional) además de `command`/`args` (stdio);
  las tools se siguen exponiendo como `mcp__<server>__<tool>`. Nuevas tools de solo lectura
  `list_mcp_resources` y `read_mcp_resource` (args `server`/`uri`) que listan y leen
  `resources/list` + `resources/read` en ambos transportes, extrayendo contenido `Text` y
  marcando `Blob`. Evals nuevas `mcp-http` (servidor HTTP MCP en Node) y `mcp-resources`
  (stdio): suite **7/7**.
- **Observabilidad avanzada** (`telemetry.blood`, `main.blood`): `flm metrics` exporta las
  métricas acumuladas en formato Prometheus/OpenMetrics (`flm_*_total`, labels `kind` de
  tokens, gauge de eventos); `flm stats --json` imprime el documento crudo; los logs de fin de
  turno incluyen `duration_ms`. Test nuevo de exposición (**93 tests**).
- **Cliente MCP (fase 1: stdio + tools namespaced)** (`mcp_hub.blood` nuevo,
  `config.blood`, `agent.blood`, `tui_app.blood`, `main.blood`, `package.blood`):
  - `mcp_servers` opcional en `config.json`: `{ name, command, args[], enabled? }`; al
    iniciar el agente/TUI se conecta por stdio (paquetes first-party `mcp`, `mcp.client`,
    `mcp.process`), completa el handshake y lista tools; un server caído se registra como
    error y no tumba la sesión.
  - Las tools MCP se exponen como `mcp__<server>__<tool>` con su `inputSchema` como schema
    de función; cada llamada abre una conexión stdio, ejecuta `tools/call` y cierra (v1 sin
    pool persistente). Resultados de texto MCP se reinyectan al modelo.
  - Política: las tools MCP se tratan como acción externa bajo el permiso `shell`; en `plan`
    no se exponen, headless obedece `--shell`/modo y la TUI reutiliza el modal de aprobación
    (build/auto) con `y`/`n`/`a`; también pasan por deny rules y hooks pre/post.
  - 5 tests offline nuevos (92 en total), `blood lint` en 0; eval E2E `mcp-echo` con un
    servidor MCP stdio mínimo en Node (la suite queda en 5/5).
- **Observabilidad, `flm doctor` y evals con router stub** (`telemetry.blood`, `doctor.blood`,
  `evals/`, `agent.blood`, `tui_app.blood`, `main.blood`, `package.blood`):
  - métricas acumuladas de cada corrida de `flm agent` y cada turno TUI en
    `.flm/metrics.json` (runs/turnos, pasos, tools/errores, denies, bloqueos de hooks,
    stop checks/fallos/reintentos, tokens y duración) con trail acotado de 20 eventos;
    `flm stats` imprime el resumen;
  - `flm doctor`: chequeo offline de `blood`/`clang`/`lld`/`git`, config activa, API key
    (solo presencia), `.flm/`, sesiones, overlay y métricas; exit 1 solo por config/key;
  - logs estructurados con la facade `std.Log` y el paquete first-party `log`: sink JSONL
    opt-in mediante `FLM_LOG=1` (`.flm/logs/flm.jsonl`, rotación ~1 MB/3 backups) o
    `FLM_LOG_FILE=<ruta>`; por defecto se usa `std.Log.Null` y no se crea archivo;
  - suite de **evals** (`evals/run.sh` + `evals/run.mjs` + `evals/lib/stub.mjs`) contra el
    binario real con stub OpenAI-compatible secuencial y escenarios `read-file`, `write-file`,
    `deny-command` (deny en `yolo`) y `stop-retry`; workflow manual
    `.github/workflows/evals.yml` (`workflow_dispatch`);
  - 6 tests offline nuevos (87 en total), `blood lint` en 0.
- **Hooks deterministas, deny rules y check de fin de turno** (`hooks.blood` nuevo,
  `config.blood`, `agent.blood`, `tui_app.blood`):
  - `permissions.deny_tools` (nombres exactos, `*` o listas `a|b,c`) y
    `permissions.deny_commands` (prefijos sobre el comando completo y sobre cada segmento
    separado por `;`, `|`, `&` o saltos de línea, para cubrir comandos encadenados); el bloqueo
    es determinista y anterior a cualquier aprobación, incluso en `yolo`.
  - Hooks `pre_tool`/`post_tool` con `matcher` por tool y `timeout_secs`: un `pre_tool` que falla
    bloquea la ejecución y devuelve su salida al modelo; los fallos `post_tool` se anexan como nota
    al resultado. El contexto de la tool viaja como `$1` (nombre) y `$2` (argumentos JSON recortados).
  - **Stop hooks** (`hooks.stop`, p. ej. `blood check`/`blood test`) al final de cada turno: si
    fallan, el harness realimenta stdout/stderr al modelo como mensaje `user` y reintenta sin cerrar
    el turno hasta `stop_max_retries` (2 por defecto); en la TUI se muestran como tarjetas
    `⚙ StopCheck` y la respuesta previa queda como burbuja propia.
  - Overlay de proyecto `.flm/config.json` (solo `permissions`/`hooks`) que se mergea con la config
    activa: los arrays se concatenan base → proyecto; el archivo se ignora por git (`.flm/`).
  - Sin `hooks`/`permissions` configurados el comportamiento es idéntico al anterior. 9 tests
    nuevos (81 en total), `blood lint` en 0 y validación E2E con stub router (reintento de stop,
    deny en `yolo`, bloqueo por `pre_tool`) y humo TUI en tmux.
- **Set ampliado de herramientas** (`tools.blood`, de 4 a 18 tools): además de `read_file`,
  `list_dir`, `write_file` y `run_command`, el agente dispone de `edit_file`, `apply_patch`
  (transaccional), `search_files` (`rg`/`grep`), `web_fetch`, `web_search`, `http_request`
  (solo GET/HEAD), `git_status`/`git_diff`/`git_log`, `blood_check`/`blood_test`/`blood_build`,
  `todo` (`.flm/todo.json`) y `read_image` (con aviso si el modelo no parece soportar visión);
  `mode.blood` filtra el subset de solo lectura en `plan`.
- **Modos de operación** (`mode.blood`, `config.blood`, `main.blood`, `agent.blood`, `tui_app.blood`):
  `plan` (solo lectura, tool specs read/list, prompt de planificación), `build` (write/shell con
  aprobación por diff/comando), `auto` (escritura auto-aprobada, shell con confirmación) y `yolo`
  (todo auto-aprobado). Cambio con `shift+tab` (cicla y resetea policy), `/mode [plan|build|auto|yolo]`
  y pill en la statusline; `mode` opcional en `config.json` (fallback `build`) y `--mode` en la CLI
  (`flm [tui] --mode M`, `flm agent --mode M`). `ToolApproval` ahora generaliza write/shell y `a`
  aprueba sólo el resto del turno actual (sin `approval_auto` persistente).
- **Chat UI renovada** (`tui_app.blood`, `syntax.blood`):
  - composer multilínea hasta 4 filas (`enter` envía, `shift+enter`/`ctrl+j` salto), popup de
    autocompletado `/` con selección por `↑/↓`/`tab`/`enter`, `esc cancelar` durante streaming
    (flag compartido por canal + `router.stream_complete_cancel`, corta en el próximo chunk) y
    `ctrl+y` para copiar el último bloque de código (OSC 52 + toast);
  - statusline con pill de modo y gauge de contexto (`▰▰▱▱ 8.2k/128k`, sin duplicar tokens/tiempo
    del footer), rail de scroll + indicador `↑ N líneas`, empty state efímero con chips y riel
    vertical de turno `│`;
  - panel lateral con tabs de archivos cacheados (`ctrl+n`/`ctrl+p`, `‹ i/n ›`), rail de scroll y
    posición `a–b/N`; modal de aprobación scrollable (`approval_scroll`) para diffs y comandos
    shell;
  - jerarquía sobria: prosa regular y bold reservado, H2/tablas en bone bold, burbuja de usuario
    ajustada al contenido (80%) con barra `▌`, tool cards con iconos (`✎`/`◫`/`▤`/`❯`), duración
    por tool, agrupación de tools consecutivas (`1 read · 1 write`) y diff inline coloreado;
  - code fences con números de línea (≥4 líneas), wrap visible `↳`, syntax highlight liviano
    (json/ts/js/py/sh) y `ctrl+y`;
  - responsive: `layout_metrics(cols)` con padding 1 bajo 60 columnas y statusline por prioridades
    (oculta contexto <96, cwd <78); tema `FLM_THEME=mono`/`NO_COLOR` para TUI e intro con fallback
    `FLM_INTRO_THEME`.
- **Intro → Home sin modal** (`intro.blood`, `home_layout.blood`, `tui_app.blood`): timeline de
  126 frames (~4.2 s) con fase de convergencia 78–104 y hold 104–125; ambiente/hint/onda se apagan,
  el logo y la tagline quedan fijos en su posición centrada y aparecen header, statusline y menú
  anclado abajo; el frame final coincide con el primer frame de la TUI. Home rediseñado sin
  card/modal (contenido directo sobre `#09090B`, tagline centrada, filas no seleccionadas sobre
  `base`, sin divisor rojo ni línea de keycaps) compartiendo `home_layout(rows, art_h, big)` con el
  intro; `FLM_REDUCED_MOTION=1` muestra el Home final estático.
- **Branding FLM** (`docs/BRAND.md`): **FLM = Fast · Lean · Minimal**; tagline unificada
  `FLM 0.1.0 · Fast · Lean · Minimal` en intro y Home, `FLM` en el lockup/README y `⢿ flm` en el
  header; paleta, lockup, voz y microcopy documentados. `flm help` abre con la marca.
- **Panel lateral de archivo/diff + aprobación** (`tui_app.blood`):
  - modal centrado de aprobación (`write_file`/`run_command` según modo, `y` aprobar, `n`/`esc`
    rechazar, `a` aprobar el resto del turno) con diff `+`/`-`, contadores y atajos; el worker
    espera `JobKind.ToolDecision` y solo ejecuta tras aprobar;
  - panel lateral 60/40 cuando `cols >= 108` (`PANEL_MIN_COLS`) con header `✎ ruta +N −M [DIFF]` y
    tabs `‹ i/n ›`, modo `DIFF`/`FILE`, números de línea, wrap y scroll; fallback a tarjeta inline
    en terminales angostos; `ctrl+b` ocultar/mostrar, `ctrl+t` diff/archivo, `ctrl+u`/`ctrl+d`
    scroll, `ctrl+n`/`ctrl+p` cambiar de archivo;
  - `build_diff(before, after)` (prefijo/sufijo + contexto), `TuiMsg.ToolApproval`/`FilePreview` y
    `FilePreview` cache por ruta (la aprobación por modo se detalla arriba).
- **Intro ambient pack + look/tema + Home animado**:
  - gota a 12 frames, impacto con anillo + 28 sparkles, lluvia braille de fondo (18 columnas),
    16 motas flotantes, gloss doble (arterial + contra-direccional), pulso más marcado, tagline
    escalonada carácter por carácter y convergencia posterior al Home (~4.2 s);
  - `FLM_INTRO_LOOK=braille|blocks|dots|ascii` (`glyph_for_pattern`) y
    `FLM_INTRO_THEME=arterial|mono` (`tint_rgb`); `FLM_REDUCED_MOTION=1` sigue mostrando el frame
    final estático;
  - Home pulsa el highlight de la gota en idle (ticker `Redraw` cada 4 ticks ≈ 3 fps).
- **Router genérico**: módulo del router renombrado a `router.blood` (con `router_tests.blood`) y
  skill `flm-router`; `config.json` y tests con ejemplo neutro `openai-compatible`; eliminados
  headers específicos de proveedor; `Client.Reactor` habilita `allow_http: true` para routers
  `http://` locales además de IPv6 privado/TLS.
- **Intro ASCII renovado** (`ascii_logo.blood`, `intro.blood`): preludio de gota braille `⢿` con
  estela e impacto/onda radial; reveal radial con easing y flash; lockup braille responsive
  (`74×10`/`60×8`/`46×6`); gloss sweep con `smoothstep`, onda braille animada, pulso de la gota,
  fade de tagline/hint y `FLM_REDUCED_MOTION=1` (frame estático ~1.2 s); extendido luego con la
  convergencia al Home en la entrada «Intro → Home sin modal» (126 frames).
- **Menú principal renovado** (`tui_app.blood`): lockup braille grande responsive (`74×10` en
  terminales amplios), filas con descripción alineada (`abrir chat`, `catálogo de modelos`,
  `permitir escritura`, …), selección con banda `select_bg` y checkboxes `[x]`/`[ ]`.
- **Historial de prompts en chat** (`TuiState`): `prompt_history`, `history_pos` y
  `history_draft`; con input vacío `↑` recuerda el último prompt y navega hacia atrás, `↓` avanza
  y restaura el borrador al final; `PgUp/PgDn` mantienen el scroll del transcript.
- **Chat estructurado** (`tui_app.blood`):
  - tipografía bold en prosa, listas, celdas y encabezados; H1 como pill `▌ Título` sobre
    `accent_dim` + regla `━`, H2 `▌` ámbar, H3+ `▸` / `·`;
  - markdown ampliado: `*énfasis*`, `~~tachado~~`, enlaces `[label](url)`, code fences en tarjeta
    `┌─ lang` / `│` / `└───`, fences `diff`/`patch` con `+`/`-`/`@@` coloreados, tablas GFM con
    rejilla box-drawn, alineación por columna y wrap de celdas, blockquotes con barra `▌`;
  - burbuja de prompt sobre `select_bg` con padding vertical; tool calls y errores como tarjetas
    redondeadas con badges de estado (`⠋ running` / `✓ done`), preview inline y `ctrl+o`;
  - footer de turno `◷ 2.7s · 908 tok · via p/m` bajo la respuesta;
  - header y statusline con pills (`flm`, pantalla, modelo, `ON`).
- **Chat en vivo y streaming** (`tui_app.blood`):
  - renderer markdown en vivo: headings, listas con sangría colgante, `**negrita**`, código
    inline y bloques ```` ``` ```` con gutter `│` y fondo `surface`;
  - bloque de streaming `⏺` con cursor `▌` parpadeante;
  - tool calls con spinner de ejecución, grupos compactos y colapso
    `… +N lines · ctrl+o to expand` (expansión completa con `ctrl+o`, tope 400 líneas);
  - statusline con tokens (`usage` SSE) y duración del turno (`12.3k tok · 1.5s · ● ready`) y
    tiempo transcurrido mientras trabaja;
  - `/help`, manejo local de slash desconocidos, scroll con `PgUp/PgDn/Home/End`;
  - ticker de animación (80 ms) con spinner continuo, pulso sutil del borde del composer y cursor
    de streaming; sin redraws en idle.
- **Models picker**: fila seleccionada con fondo `#18181B`, contexto compacto (`128k`), estado de
  carga con spinner y `—` para valores ausentes.
- **Documentación profesional**: `README.md` reescrito, `docs/GUIDE.md`, `docs/INTRO.md` con
  propuestas, `CHANGELOG.md`, `COMMITS.md` (convención + leyenda de emojis), `CONTRIBUTING.md`,
  `THIRD-PARTY-NOTICES.md`.
- **Skills oficiales del proyecto** en `skills/`.
- **Screenshots**: `docs/assets/chat.png`, `docs/assets/home.png` y `docs/assets/intro.png`.
- **Scripts**: `scripts/validate-commit.sh` para validar el formato de commits.

### Changed

- **Toolchain Blood 0.0.28 → 0.0.30** (rama `chore/blood-0.0.30`): `blood pkg update` mueve
  `package.lock` a los paquetes `refs/tags/v0.0.30` (commit `c28f0905`); los rewrites automáticos
  `to-0.0.29`/`to-0.0.30` no modifican el código. Verificado con Blood 0.0.30: `blood check` ok,
  92/92 tests, `blood lint` 0 findings, build y los 5 evals verdes. CI (`.github/workflows/ci.yml`,
  `evals.yml`), README, CONTRIBUTING, GUIDE y el hint de `flm doctor` actualizados a 0.0.30.
- **Transición intro → Home** (`intro.blood`, `home_layout.blood`, `tui_app.blood`): el lockup y la
  tagline permanecen en su posición centrada (no suben al converger) y el menú queda anclado al
  borde inferior; se eliminaron el divisor acento rojo, el divisor inferior y la línea de keycaps
  (`j/k mover · enter abrir · space toggle · q salir`) de Home e intro.
- **Repo hygiene**: `.commandcode/` y `.empryo/` añadidos a `.gitignore` y `.commandcode`
  desindexado; las skills oficiales se movieron a `skills/` versionado.
- **Marca del header**: `⢿ flm` (dot braille en Blood + wordmark bone bold) con breadcrumb `›` y
  pill suave ` CHAT `; reemplaza el bloque rojo sólido y armoniza con el lockup braille.
- **Header sin ruta duplicada**: se quitó el badge superior derecho `via <routed>` (junto con
  `TuiState.routed`); el modelo queda en la statusline y la ruta del turno en el footer `◷`.
- **Documentación genérica**: requisitos de build (Blood, Clang 16+ y `lld` en `PATH`) sin rutas
  específicas de entorno; README, `CONTRIBUTING.md`, `docs/GUIDE.md` y skills actualizados.
- **Descripción y créditos genéricos**: README y guía sin referencias a proveedores ni marcas
  externas; créditos con **Blood** (web y GitHub) y BloodUI; configuración de ejemplo neutra y
  profesional.
- **Lockup ASCII compartido**: `ascii_logo.blood` (braille 2×4, wordmark geométrico normalizado y
  gota halftone) alimenta el intro y el menú (`74×10` / `60×8` / compacto `46×6`, rank radial de
  reveal); se retiraron el logo de bloques anterior y `blood_pool.blood`.
- **Render del chat**: `build_display` calcula `line_w = cols - 8`, tarjetas/edges a `line_w`,
  contenido de tool card a `body_cols - 2`, burbuja a `body_cols + 2`; spacer entre todos los
  bloques y `TranscriptEntry.meta` opcional para el footer del turno (`TurnDone` guarda duración,
  tokens y ruta).
- **Padding horizontal**: root a `2×1` y dos columnas extra en header, transcript, Models y
  statusline; el prompt `❯` del transcript queda alineado con el interior del composer y el wrap
  del chat usa `cols - 12`.
- `router.blood`: `CompletionOutcome` ahora incluye `usage` capturado del chunk SSE final;
  `Usage` deriva `std.Eq`.
- `TuiMsg.TurnDone` incluye `elapsed_ms` y `tokens`; el worker mide duración y suma tokens por
  turno.
- `Rose` amplía tokens (`select_bg`, `code_bg`, `code_fg`, `accent_dim`, `link`) y deja de derivar
  `Copy` por tamaño.
- `run_tui()` y `main.run()` requieren `std.sys.Clock` para el ticker de animación.

### Fixed

- **Intro ya no se salta con eventos de terminal**: `run_intro` ignora secuencias de foco
  (`ESC[I`/`ESC[O`), mouse SGR/X10, reportes de terminal y teclas residuales de lanzamiento en los
  primeros ~200 ms; antes cualquier byte (p. ej. focus-in de TUIOS) lo cancelaba al instante.
  También usa fallback `120×40` si `Host.size()` reporta `0×0`.
- Tool calls consecutivas ya no generan líneas en blanco entre sí.
- El worker no puede dejar el progreso de models colgado: el spinner lo anima el ticker.
- Los marcadores markdown sin cerrar durante streaming se muestran literales (sin parpadeo).

## [0.1.0] - 2026-12-31

### Added

- Proyecto Blood 0.0.28 `flm_harness` con binario único `flm`.
- Configuración del router extraída de empryo: `config.json`, `~/.config/flm-harness/config.json`
  y key en `~/.config/flm-harness/api-key` (`0600`) o en la variable de `envVar`.
- Cliente HTTP compatible con OpenAI: catálogo de modelos con detección de tools por `supported_parameters`,
  `complete`, `stream_complete` SSE con tool calls fragmentadas y reintentos con backoff +
  `Retry-After`; transporte `Client.Reactor` con `allow_private_ips` y `tls.Unaudited`.
- CLI: `flm` (TUI), `flm tui`, `flm models`, `flm chat`, `flm agent`, `flm help`.
- Loop de agente headless con `read_file`, `list_dir`, `write_file`, `run_command` y
  `ToolPolicy` (write/shell OFF por defecto).
- TUI full-screen con flujo Menu/Models/Chat (`j/k`, `space`, `enter`, `esc`), modal de inicio con
  lockup braille `FLM`, paleta BloodUI zinc + acento Blood `#DC1F3A`, composer redondeado,
  statusline sobria, conversación `❯`/`⏺` con tool calls colapsables y `ctrl+o`.
- Intro animado ASCII con lockup braille `FLM` y reveal; skippable con tecla o `FLM_NO_INTRO=1`.
- Suite de tests offline (config, router, tools, agent, TUI, intro) y `blood lint` limpio.
