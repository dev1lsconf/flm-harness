# flm-harness

**flm-harness** es un asistente de código para la terminal, escrito en **Blood** y distribuido como
un **binario único**. Ejecutar `flm` abre una TUI full-screen para conversar con modelos
compatibles con OpenAI mediante un router configurable, con streaming en tiempo real y
herramientas locales (lectura/escritura de archivos y comandos) bajo permisos explícitos.
Interfaz minimalista y oscura con identidad **Blood** (acento arterial `#DC1F3A`).

![flm-harness — chat con tarjeta de tool, H1 en pill, listas, code frame, tabla GFM, diff y footer de turno](docs/assets/chat.png)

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
- **Intro ASCII Blood**: gota braille con estela que cae, impacta y dispara una onda radial; el
  lockup braille de alta resolución (gota halftone/dither + `FLM` geométrico, responsive
  `74×10`/`60×8`/`46×6`) se revela desde el centro con easing y flash, gloss sweep, onda braille
  animada, tagline/hint con fade y salida suave al menú. Se omite con cualquier tecla,
  `FLM_NO_INTRO=1` o `FLM_REDUCED_MOTION=1` (frame estático).
- **Chat estructurado**: markdown enriquecido (H1 en pill, headings con color, listas,
  negrita/énfasis, code fences en tarjeta `┌─ lang`, diffs y tablas GFM), tool calls como tarjetas
  con badges de estado, burbuja de prompt, footer de turno, streaming con cursor y `ctrl+o` para
  expandir outputs.
- **Cliente OpenAI-compatible**: streaming SSE con reintentos/backoff, catálogo de modelos con
  detección de tools vía `supported_parameters` y headers de trazabilidad `X-Routed-Via` /
  `X-Request-Id`.
- **Tool policy segura**: `write_file` y `run_command` están **OFF por defecto** (`/write`,
  `/shell` o `space` en el menú para activar).
- **Docs y skills oficiales**: guía completa en [`docs/GUIDE.md`](docs/GUIDE.md), propuestas de
  intro en [`docs/INTRO.md`](docs/INTRO.md), skills en `.commandcode/skills/`.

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

El binario resultante (~2.9 MB) no tiene dependencias de runtime.

### Configuración

`config.json` (o `$FLM_CONFIG`) describe el router compatible con OpenAI:

```json
{
  "provider": "openai-compatible",
  "name": "Mi Router",
  "baseURL": "https://api.example.com/v1",
  "modelsAPI": "https://api.example.com/v1/models",
  "envVar": "ROUTER_API_KEY",
  "defaultModel": "auto"
}
```

- Copia desplegable: `~/.config/flm-harness/config.json`.
- API key: la variable de entorno indicada en `envVar` (por ejemplo `ROUTER_API_KEY`) o
  `~/.config/flm-harness/api-key` (modo `0600`).
- TLS: `http.tls.Live` + `tls.Unaudited` con el trust bundle del sistema.

## Comandos

```sh
flm                                           # TUI: Menu · Chat · Models (+ intro)
flm tui                                       # alias explícito de la TUI
flm models                                    # catálogo: total / ready / ready+tools
flm chat [--model M] [--stream] <texto>       # completion; --stream usa SSE
flm agent [--model M] [--write] [--shell] [--max-steps N] <texto>
                                              # loop de tool-calling
flm help                                      # ayuda
```

Cada request CLI imprime en stderr `routed-via`, `served-model` y `request-id`.

## TUI

### Flujo y pantallas

![Menú principal de flm-harness con lockup braille FLM y card de opciones](docs/assets/home.png)

- **Intro** (`~2.6 s`, skippable con cualquier tecla; `FLM_NO_INTRO=1` lo desactiva,
  `FLM_REDUCED_MOTION=1` muestra el frame final estático): gota braille cayendo con estela →
  impacto y onda radial → reveal radial con easing y flash → gloss sweep → onda braille →
  tagline/hint → fade al menú.
- **Menu**: `j/k` o `↑/↓` navega, `enter` entra, `space` activa/desactiva `write_file` /
  `run_command`, `q` sale. Card con lockup braille grande responsive, filas con descripción
  (`abrir chat`, `permitir escritura`, …), banda `select_bg` en la selección y keycaps de ayuda.
  Opciones: Chat, Models, write_file, run_command, Clear transcript, Quit.
- **Chat**: `enter` envía, `↑/↓` recorre el historial de prompts enviados (input vacío: último
  prompt; `↓` vuelve al borrador), `PgUp/PgDn` ±10 líneas, `Home`/`End` van al tope/final,
  `esc` vuelve al menú (o limpia el input), `ctrl+o` expande/colapsa outputs de tools, `Ctrl-C`
  sale.
- **Models**: catálogo real con contexto (`128k`), tools y estado ready; fila seleccionada con
  fondo `#18181B`; `j/k` mueve, `enter` fija, `r` recarga, `esc` vuelve.

### Slash commands

| Comando | Acción |
| --- | --- |
| `/help` | Lista de comandos y teclas |
| `/model [id]` | Fija el modelo o abre el picker si no lleva id |
| `/clear` | Limpia el transcript |
| `/write` | Alterna permiso `write_file` |
| `/shell` | Alterna permiso `run_command` |
| `/quit` | Sale de la TUI |

Comandos desconocidos no se envían al modelo: generan una nota local.

### Render del chat

- **Tipografía bold**: prosa, listas y encabezados se dibujan en peso bold (`#FAFAFA`) para
  compensar la densidad del terminal; la jerarquía se agranda con pills, barras y reglas, no con
  un tamaño de fuente interno (la fuente la controla el emulador).
- **Markdown estructurado**:
  - H1 como pill `▌ Título` sobre `accent_dim` con regla `━`; H2 `▌` ámbar; H3+ `▸` / `·` peach.
  - Listas `●` (nivel 0) y `▸` (anidadas) con sangría colgante; `**negrita**` en sangre,
    `*énfasis*`, `~~tachado~~`, código inline con fondo `code_bg` y `[enlaces](url)` subrayados.
  - Fences ```` ```lang ```` en tarjeta `┌─ lang ───` / `│` / `└───`; fences `diff`/`patch` con
    `+` verde, `-` rojo, `@@` ámbar y cabeceras dim.
  - Tablas GFM dibujadas con rejilla `┌┬┐` / `├┼┤` / `└┴┘`, cabeceras ámbar y alineación
    `:---` / `---:` / `:---:`; celdas con wrap automático si la tabla no cabe.
  - Blockquotes con barra `▌` y reglas horizontales `─`.
- **Burbuja de prompt**: el mensaje del usuario va en una banda `select_bg` con padding vertical,
  `❯` en acento y texto bold.
- **Tool calls como tarjetas**: `╭─ ● Read(README.md) ───── ✓ done`, badge de estado
  (`⠋ running` / `✓ done`), preview inline `  ⎿ …`, hint `… +N lines · ctrl+o to expand`; con
  `ctrl+o` se expande a `  ⎿ ` / `    ` bajo el mismo borde `╰───`. Mientras corre, borde sangre y
  spinner.
- **Errores como tarjetas** `╭─ ✗ error ───` con borde y texto rojos.
- **Footer de turno**: `◷ 2.7s · 908 tok · via p/m` debajo de la respuesta.
- **Streaming**: bloque `⏺` en vivo con markdown parcial, cursor `▌` parpadeante y spinner en la
  statusline con verbo rotativo + tiempo transcurrido.
- **Chrome**: header con la marca `⢿ flm` (dot braille en Blood + wordmark bone), breadcrumb `›` y
  pill suave ` CHAT `; statusline con pill del modelo, cwd bold, `write`/`shell` `ON` en ámbar, y
  `12.3k tok · 1.5s · ● ready`.
- **Animaciones minimalistas**: ticker a ~12.5 fps solo mientras hay trabajo (`Tick` 80 ms), pulso
  sutil del borde del composer, cursor de streaming; sin redraws cuando está idle.
- **Reglas de estilo**: sin etiquetas `you`/`me` en el transcript; el header muestra la marca
  `⢿ flm` y la pantalla; línea de ayuda persistente eliminada.

### Tipografía recomendada

La TUI no puede cambiar la fuente del emulador. Para que el texto se vea grande y grueso,
recomendamos **JetBrainsMono Nerd Font 15–16 px** (la prosa y los encabezados ya se pintan en
bold). Recomendado:

```ini
# Ghostty / kitty / Alacritty
font-family = "JetBrainsMono Nerd Font"
font-size   = 16
```

## Arquitectura

```
main.blood          CLI + wiring de servicios (HTTP Reactor, TLS, terminal, Clock)
config.blood        carga de config.json y API key
freellm.blood       cliente HTTP compatible con OpenAI: models, complete, stream_complete (SSE + usage)
tools.blood         schemas y dispatch de read_file/list_dir/write_file/run_command + ToolPolicy
agent.blood         loop headless para `flm agent`
tui_app.blood       TUI: estado, reducer, markdown renderer, draw, worker y ticker
ascii_logo.blood    lockup braille FLM: geometría, halftone/dither y paleta
intro.blood         renderer raw del intro (decode, gloss, onda, tagline)
*_tests.blood       tests de config, freellm, tools, agent, TUI e intro
```

El worker de red/tools corre en `scope` + `fork` y streamea `TuiMsg` a la UI por canal +
`WakeChannel`. Un ticker ligero (`80 ms`) emite `TuiMsg.Tick`; el reducer solo pide `Redraw`
cuando hay trabajo activo. El intro corre en raw antes de `tui.run` usando `terminal.Host` y
`terminal.Screen` (diff encoder nativo).

## Documentación

- [`docs/GUIDE.md`](docs/GUIDE.md) — guía profesional: arquitectura, configuración, protocolo del
  router, workflows de desarrollo, extensión y troubleshooting.
- [`docs/INTRO.md`](docs/INTRO.md) — diseño y detalles del intro y lockup ASCII/animado.
- [`CHANGELOG.md`](CHANGELOG.md) — historial de cambios (Keep a Changelog).
- [`COMMITS.md`](COMMITS.md) — convención de commits con emoji y leyenda completa.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — flujo de contribución y calidad.
- [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) — atribuciones (toolchain de Blood).
- `.commandcode/skills/` — skills oficiales del proyecto para agentes.

## Notas técnicas

- **Routers en IPv6 privado**: `http.Client.Reactor` con `allow_private_ips: true`; el SSE usa
  `Client.open` + `read_body` + `SseParser` para evitar la limitación de `HttpStream.open`.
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
