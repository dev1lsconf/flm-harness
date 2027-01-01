# flm-harness

**FLM** (*Fast · Lean · Minimal*) es un harness de agentes para la terminal, escrito en **Blood** y distribuido como un solo binario.

`flm` abre una TUI para trabajar con modelos compatibles con OpenAI: chat con streaming, herramientas locales bajo permisos explícitos y revisión de cambios antes de aplicarlos.

![FLM — chat con panel de diff y herramientas](docs/assets/chat.png)

## Qué incluye

- **Un binario**: `flm` (TUI) y también `flm chat` / `flm agent` / `flm models` para scripts.
- **Herramientas locales**: lectura/búsqueda/edición/shell (y web/git/blood según modo), con aprobación según permisos.
- **Modos**: `plan` (solo lectura), `build` (aprueba escrituras/shell), `auto` (auto-aprueba escrituras), `yolo` (auto-aprueba todo). Cambio con `shift+tab`, `/mode` o `--mode`.
- **TUI enfocada**: markdown, diff coloreado, panel lateral de archivos, historial, autocompletado de comandos y estado de contexto/modelo.
- **Router OpenAI-compatible**: streaming SSE, catálogo de modelos y trazabilidad (`X-Routed-Via`, `X-Request-Id`).

## Inicio rápido

### Requisitos

- [Blood 0.0.28](https://blood-lang.org) (`blood` en `PATH`)
- `clang` 16+ y `lld` en `PATH`

```sh
export PATH="$HOME/.blood/bin:$PATH"
```

### Compilar

```sh
blood check && blood test && blood lint
blood build -o flm
install -Dm755 flm ~/.local/bin/flm
```

Binario nativo (~3.6 MB), sin dependencias de runtime.

### Configurar

`flm` lee `config.json` (o `$FLM_CONFIG`, o `~/.config/flm-harness/config.json`):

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

- API key: variable indicada por `envVar` (ej. `ROUTER_API_KEY`) o `~/.config/flm-harness/api-key` (`0600`).
- `mode` opcional: `plan` | `build` | `auto` | `yolo` (`build` por defecto).

## Uso

```sh
flm                                          # TUI
flm --mode plan                              # TUI en modo plan
flm models                                   # listar modelos
flm chat --stream "explica este repo"        # chat por CLI
flm agent --mode build --write "agrega tests" # agente con tools
```

## TUI

![Home de FLM](docs/assets/home.png)

**Menú:** `j/k` o flechas navegan, `Enter` selecciona, `Space` alterna `write/shell`, `q` sale.

**Chat:** `Enter` envía, `Shift+Enter`/`Ctrl+J` nueva línea, `↑/↓` historial, `Esc` cancela o vuelve, `Ctrl+C` sale.

Atajos útiles:

| Tecla / comando | Acción |
| --- | --- |
| `shift+tab` / `/mode` | Cambiar modo |
| `/model [id]` | Elegir modelo |
| `/write` `/shell` | Alternar permisos |
| `/clear` `/help` `/quit` | Limpiar, ayuda, salir |
| `ctrl+y` | Copiar último bloque de código |
| `ctrl+o` | Expandir/colapsar salida de tools |
| `ctrl+n` / `ctrl+p` | Cambiar archivo en el panel |
| `ctrl+b` / `ctrl+t` | Mostrar panel / alternar diff-archivo |

## Arquitectura

```text
main.blood        CLI y wiring
config.blood      config + API key
router.blood      cliente OpenAI-compatible (SSE)
tools.blood       tools locales + policy
mode.blood        modos y reglas de aprobación
agent.blood       loop headless (`flm agent`)
tui_app.blood     estado, render y worker de la TUI
syntax.blood      resaltado simple de código
intro/home_*.blood  intro y layout del home
```

## Documentación

- [docs/GUIDE.md](docs/GUIDE.md) — guía técnica
- [docs/BRAND.md](docs/BRAND.md) — marca y UI
- [CHANGELOG.md](CHANGELOG.md) — cambios
- [CONTRIBUTING.md](CONTRIBUTING.md) — contribución

## Estado

`v0.1.0` (pre-alpha). Ver [CHANGELOG.md](CHANGELOG.md).

## Créditos

- [Blood](https://blood-lang.org) — lenguaje y toolchain.
- Tokens de color basados en [BloodUI](https://blood-ui.com/docs/).
