# flm-harness

**FLM** (*Fast · Lean · Minimal*) es un harness de agentes para la terminal, escrito en **Blood**
y distribuido como un **binario único**. El proyecto es **flm-harness** y el comando es `flm`:
abre una TUI full-screen para conversar con modelos compatibles con OpenAI mediante un router
configurable, con streaming en tiempo real, herramientas locales (lectura/escritura de archivos y
comandos) bajo permisos explícitos y un panel lateral con diff antes de escribir.
Interfaz minimalista y oscura con identidad **Blood** (acento arterial `#DC1F3A`).

![flm-harness — chat con panel lateral de archivo/diff, tarjeta de tool, H1 en pill, listas, code frame, tabla GFM y footer de turno](docs/assets/chat.png)

```
❯ Responde en espanol con un titulo markdown, una lista y un bloque de codigo

⏺ Ejemplo de Código en Blood

  • Breve introducción al lenguaje Blood.
  • Cómo se declara una variable y se imprime.
  • Un pequeño ejemplo funcional.

  │ # Declarar una variable y mostrarla
  │ msg = "¡Hola, mundo!"
  │ print(msg)
```

## Highlights

- **Un comando, un binario**: `flm` abre la TUI; `flm models`, `flm chat`, `flm agent` y `flm help`
  siguen disponibles para scripting.
- **Home**: lockup y tagline centrados con menú de opciones (Chat, Models, permisos, salir).
- **Panel lateral + aprobación**: al escribir un archivo con `write_file` aparece un modal
  desplazable con el diff y `y` aprobar / `n` rechazar / `a` aprobar el resto del turno; con
  `run_command` se pide confirmación mostrando el comando en shell. Tras aprobar, el archivo se
  muestra en un panel lateral 60/40 (cuando `cols >= 108`) con tabs para los archivos cacheados
  (`ctrl+n`/`ctrl+p`), diff coloreado o contenido con números de línea, barra de scroll y fallback
  a tarjeta inline (`ctrl+b` ocultar/mostrar, `ctrl+t` diff/archivo, `ctrl+u`/`ctrl+d` scroll).
- **Modos de operación**: `plan` (solo lectura + plan), `build` (write/shell con aprobación),
  `auto` (escritura auto-aprobada, shell con confirmación) y `yolo` (todo auto-aprobado). Se
  cambian con `shift+tab`, `/mode <name>` o `--mode`/`mode` en config; pill en la statusline.
- **Chat estructurado**: markdown enriquecido (H1 en pill, headings sobrios, listas,
  negrita/énfasis, code fences con números de línea, syntax highlight y wrap visible, diffs y
  tablas GFM), tool cards con icono/duración/agrupación y diff inline, riel de turno, burbuja de
  prompt ajustada al contenido, footer de turno, streaming con cursor, historial de prompts con
  `↑`/`↓`, rail de scroll, empty state efímero, composer multilínea con popup `/`, `ctrl+y` copia
  el último bloque de código y `ctrl+o` expande outputs.
- **Cliente OpenAI-compatible**: streaming SSE con reintentos/backoff, catálogo de modelos con
  detección de tools vía `supported_parameters` y headers de trazabilidad `X-Routed-Via` /
  `X-Request-Id`.
- **Tool policy y modos**: por defecto arranca en `build` (write/shell permitidos con aprobación);
  `plan` bloquea escrituras/shell, `plan`/`build`/`auto`/`yolo` se reflejan en la statusline y
  `write`/`shell` se pueden restringir con `/write`, `/shell` o `space` en el menú.
- **Tema monocromo**: `FLM_THEME=mono` (o `NO_COLOR`) convierte la TUI (y el intro) a una rampa
  gris; `FLM_INTRO_THEME` sigue funcionando como fallback para el intro.
- **Docs y skills oficiales**: guía completa en [`docs/GUIDE.md`](docs/GUIDE.md), marca en
  [`docs/BRAND.md`](docs/BRAND.md), intro en [`docs/INTRO.md`](docs/INTRO.md), skills en `skills/`.

## Quick start

### Requisitos

- **Blood 0.0.28** (fijado en `package.lock`) con el binario `blood` en `PATH`.
- **Clang 16+** y `lld` en `PATH` para `blood check` / `blood build` (instálalos con el gestor de
  paquetes de tu sistema).

Si instalaste el toolchain de Blood en `~/.blood`, añádelo al `PATH`:

```sh
export PATH="$HOME/.blood/bin:$PATH"
```

### Build e instalación

```sh
blood check && blood test && blood lint
blood build -o flm
mkdir -p ~/.local/bin && cp flm ~/.local/bin/flm
flm
```

El binario resultante (~3.0 MB) no tiene dependencias de runtime.

### Configuración

`config.json` (o `$FLM_CONFIG`) describe el router compatible con OpenAI:

```json
{
  "provider": "openai-compatible",
  "name": "Mi Router",
  "baseURL": "https://api.example.com/v1",
  "modelsAPI": "https://api.example.com/v1/models",
  "envVar": "ROUTER_API_KEY",
  "defaultModel": "auto",
  "mode": "build"
}
```

- Copia desplegable: `~/.config/flm-harness/config.json`.
- `mode` es opcional (`plan`, `build`, `auto`, `yolo`); si falta o es inválido se usa `build` y
  `--mode` en la CLI lo sobreescribe por sesión.
- API key: la variable de entorno indicada en `envVar` (por ejemplo `ROUTER_API_KEY`) o
  `~/.config/flm-harness/api-key` (modo `0600`).
- TLS: `http.tls.Live` + `tls.Unaudited` con el trust bundle del sistema.

## Comandos

```sh
flm [--mode M]                                # TUI: Menu · Chat · Models (+ intro)
flm tui [--mode M]                            # alias explícito de la TUI
flm models                                    # catálogo: total / ready / ready+tools
flm chat [--model M] [--stream] <texto>       # completion; --stream usa SSE
flm agent [--model M] [--mode M] [--write] [--shell] [--max-steps N] <texto>
                                              # loop de tool-calling
flm help                                      # ayuda
```

`--mode` acepta `plan`, `build`, `auto` o `yolo`. En `flm agent` (headless, sin aprobaciones
interactivas): `plan` fuerza solo lectura, `build` respeta `--write`/`--shell`, `auto` habilita
escritura y `yolo` habilita ambas tools.

Cada request CLI imprime en stderr `routed-via`, `served-model` y `request-id`.

## TUI

### Flujo y pantallas

![Home de flm-harness](docs/assets/home.png)

- **Menu**: `j/k` o `↑/↓` navega, `enter` entra, `space` activa/desactiva `write_file` /
  `run_command`, `q` sale. Opciones: Chat, Models, write_file, run_command, Clear transcript, Quit.
- **Chat**: `enter` envía, `shift+enter`/`ctrl+j` inserta salto de línea (composer multilínea
  hasta 4 filas), `↑/↓` recorre el historial de prompts (input vacío: último prompt; `↓` vuelve al
  borrador), `PgUp/PgDn` ±10 líneas, `Home`/`End` van al tope/final, `esc` cancela el turno en
  curso mientras trabaja o vuelve al menú/limpia el input si está idle, `/` abre el autocompletado
  de comandos (`↑/↓`, `tab`/`enter` para aplicar, `esc` para cerrar), `ctrl+y` copia el último
  bloque de código, `ctrl+o` expande/colapsa outputs de tools, `ctrl+n`/`ctrl+p` cambian de archivo
  en el panel, `shift+tab` cicla el modo, `Ctrl-C` sale.
- **Models**: catálogo real con contexto (`128k`), tools y estado ready; fila seleccionada con
  fondo `#18181B`; `j/k` mueve, `enter` fija, `r` recarga, `esc` vuelve.

### Slash commands

| Comando | Acción |
| --- | --- |
| `/help` | Lista de comandos y teclas |
| `/mode [plan\|build\|auto\|yolo]` | Muestra o fija el modo de operación |
| `/model [id]` | Fija el modelo o abre el picker si no lleva id |
| `/clear` | Limpia el transcript |
| `/write` | Alterna permiso `write_file` (bloqueado en `plan`) |
| `/shell` | Alterna permiso `run_command` (bloqueado en `plan`) |
| `/quit` | Sale de la TUI |

Comandos desconocidos no se envían al modelo: generan una nota local.

### Render del chat

- **Jerarquía sobria**: prosa regular (`#FAFAFA`), bold reservado a headings, énfasis, inline code
  y badges; el acento Blood queda para usuario/foco/activo y amber/teal/red solo semánticos.
- **Markdown estructurado**:
  - H1 como pill `▌ Título` sobre `accent_dim` con regla `━`; H2 `▌` bone bold; H3+ `▸` / `·`
    peach.
  - Listas `●` (nivel 0) y `▸` (anidadas) con sangría colgante; `**negrita**` en sangre,
    `*énfasis*`, `~~tachado~~`, código inline con fondo `code_bg` y `[enlaces](url)` subrayados.
  - Fences ```` ```lang ```` en tarjeta `┌─ lang ───` / `│` / `└───`; a partir de 4 líneas
    muestran gutter de números (`line_no`), wrap visible (`↳`) y syntax highlight liviano para
    JSON/JS/TS/PY/SH; fences `diff`/`patch` con `+` verde, `-` rojo, `@@` ámbar y cabeceras dim.
    `ctrl+y` copia el último bloque.
  - Tablas GFM dibujadas con rejilla `┌┬┐` / `├┼┤` / `└┴┘`, cabeceras bone bold y alineación
    `:---` / `---:` / `:---:`; celdas con wrap automático si la tabla no cabe.
  - Blockquotes con barra `▌` y reglas horizontales `─`.
- **Burbuja de prompt**: banda `select_bg` ajustada al contenido (máx. ~80% del ancho) con barra
  `▌` en acento y texto regular; el resto del turno se agrupa con un riel vertical tenue `│`.
- **Tool cards**: icono por tool (`✎` write, `◫` read, `▤` list, `❯` bash), badge de estado con
  duración (`⠋ running` / `✓ 84ms` / `✓ done`), preview inline `  ⎿ …`, diff inline coloreado en
  write y hint `… +N lines · ctrl+o to expand`; tools consecutivas se agrupan (`1 read · 1 write`)
  y `ctrl+o` expande las cards individuales.
- **Errores como tarjetas** `╭─ ✗ error ───` con borde y texto rojos.
- **Footer de turno**: `◷ 2.7s · 908 tok · via p/m` debajo de la respuesta (única fuente de las
  métricas por turno; la statusline ya no las duplica).
- **Streaming**: bloque `⏺` en vivo con markdown parcial, cursor `▌` parpadeante y spinner en la
  statusline con verbo rotativo + tiempo transcurrido; mientras trabaja muestra `esc cancelar` y
  `cancelando…` al pedir cancelación (el worker corta el stream en el próximo chunk).
- **Empty state y scroll**: al abrir Chat vacío aparece un saludo efímero con chips `/model`,
  `/mode`, `/write`, `/shell`; con transcript largo hay rail de scroll en el borde derecho y pill
  `↑ N líneas` en el header cuando estás scrolleado.
- **Chrome**: header con la marca `⢿ flm` (dot braille en Blood + wordmark bone), breadcrumb `›` y
  pill suave ` CHAT `; statusline con pill de modo (`plan`/`build`/`auto`/`yolo`), pill del
  modelo, cwd bold, `write`/`shell` `ON` en ámbar, y a la derecha contexto (`▰▰▱▱ 8.2k/128k`
  cuando hay ventana de modelo y tokens) + `● ready`; se compacta por debajo de ~78 columnas.
- **Composer**: caja redondeada de altura dinámica (hasta 4 filas) con borde que pulsa mientras
  `busy` y popup de autocompletado para comandos `/`.
- **Tema**: `FLM_THEME=mono` / `NO_COLOR` (o `FLM_INTRO_THEME=mono` como fallback) cambia la paleta
  a una rampa gris; el layout reduce el padding horizontal por debajo de 60 columnas.
- **Animaciones minimalistas**: ticker a ~12.5 fps solo mientras hay trabajo (`Tick` 80 ms), pulso
  sutil del borde del composer, cursor de streaming y toasts breves (~2 s); sin redraws en idle.
- **Reglas de estilo**: sin etiquetas `you`/`me` en el transcript; el header muestra la marca
  `⢿ flm` y la pantalla; línea de ayuda persistente eliminada.

### Tipografía recomendada

La TUI no puede cambiar la fuente del emulador; la prosa va en peso regular y los headings,
énfasis y badges en bold. Recomendamos **JetBrainsMono Nerd Font 15–16 px**. Recomendado:

```ini
# Ghostty / kitty / Alacritty
font-family = "JetBrainsMono Nerd Font"
font-size   = 16
```

## Arquitectura

```
main.blood          CLI + wiring de servicios (HTTP Reactor, TLS, terminal, Clock)
config.blood        carga de config.json y API key
router.blood        cliente HTTP compatible con OpenAI: models, complete, stream_complete (SSE + usage)
tools.blood         schemas y dispatch de read_file/list_dir/write_file/run_command + ToolPolicy
mode.blood          modos (plan/build/auto/yolo): policy, aprobaciones, prompts y tool specs
agent.blood         loop headless para `flm agent`
syntax.blood        syntax highlight liviano por línea (json/ts/js/py/sh)
tui_app.blood       TUI: estado, reducer, markdown renderer, panel/aprobación, layout, worker y ticker
ascii_logo.blood    lockup braille FLM: geometría, halftone/dither, look modes y paleta
home_layout.blood   geometría compartida del Home (posiciones del lockup, tagline y menú)
intro.blood         renderer raw del intro (ambiente, decode, gloss doble, convergencia al Home)
*_tests.blood       tests de config, router, tools, agent, TUI e intro
```

El worker de red/tools corre en `scope` + `fork` y streamea `TuiMsg` a la UI por canal +
`WakeChannel`. Un ticker ligero (`80 ms`) emite `TuiMsg.Tick`; el reducer solo pide `Redraw`
cuando hay trabajo activo (o ~3 fps en Home para el pulso de la gota). El intro corre en raw antes
de `tui.run` usando `terminal.Host` y `terminal.Screen` (diff encoder nativo) y su frame final se
calcula con el mismo `home_layout()` que dibuja Home, por lo que el relevo a la TUI no tiene salto
de layout.

## Documentación

- [`docs/GUIDE.md`](docs/GUIDE.md) — guía profesional: arquitectura, configuración, protocolo del
  router, workflows de desarrollo, extensión y troubleshooting.
- [`docs/BRAND.md`](docs/BRAND.md) — marca FLM (*Fast, Lean, Minimal*), lockup, paleta, voz y microcopy.
- [`docs/INTRO.md`](docs/INTRO.md) — diseño y detalles del intro, lockup, look/tema y timeline.
- [`CHANGELOG.md`](CHANGELOG.md) — historial de cambios (Keep a Changelog).
- [`COMMITS.md`](COMMITS.md) — convención de commits con emoji y leyenda completa.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — flujo de contribución y calidad.
- [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) — atribuciones (toolchain de Blood).
- `skills/` — skills oficiales del proyecto para agentes.

## Notas técnicas

- **Routers locales/IPv6 privado**: `http.Client.Reactor` con `allow_private_ips: true` y
  `allow_http: true` (soporta routers `http://` locales además de HTTPS); el SSE usa `Client.open`
  + `read_body` + `SseParser` para evitar la limitación de `HttpStream.open`.
- **Retries**: `http.Client.Retry` con 4 intentos, backoff 250 ms → 4 s, deadline 120 s y respeto
  de `Retry-After`.
- **Selección de modelos**: el flag de tools viene en `supported_parameters`, no en
  `supports_tools`; `ready` viene de `execution_status`.
- **Tests offline**: `http.Client.Stub`, `std.sys.MemFs`, `std.sys.Process.Test`,
  `std.sys.Env.Fixed`, `tui.TestApp`.

## Estado

Versión `0.1.0` — pre-alpha, igual que Blood. Ver [`CHANGELOG.md`](CHANGELOG.md).

## Créditos

- **Blood** — lenguaje, toolchain y paquetes estándar del proyecto:
  [blood-lang.org](https://blood-lang.org) · [GitHub](https://github.com/anomalyco/blood).
- Tokens de color basados en [BloodUI](https://blood-ui.com/docs/).
