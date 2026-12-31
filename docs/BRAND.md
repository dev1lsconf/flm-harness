# Marca FLM

## Nombre

- **FLM** — nombre de la marca; acrónimo de **Fast · Lean · Minimal**.
- **flm-harness** — nombre del proyecto y del repositorio (https://github.com/dev1lsconf/flm-harness).
- **flm** — nombre del comando, del binario y del lockup compacto en el header de la TUI.

## Definición y posicionamiento

**FLM (Fast, Lean, Minimal)** es un harness de agentes para la terminal, escrito en **Blood** y
distribuido como un binario único. Es rápido en arrancar y responder, liviano en dependencias y
minimalista en interfaz y permisos: una TUI full-screen para conversar con cualquier router
compatible con OpenAI, con streaming en tiempo real, herramientas locales bajo control explícito y
un panel lateral para revisar diffs antes de escribir.

La frase canónica es **Fast · Lean · Minimal** (tres palabras separadas por punto medio), siempre
en inglés porque abre el acrónimo. La descripción larga puede ser en español o inglés:

- ES: *Harness de agentes para terminal — fast, lean, minimal — escrito en Blood.*
- EN: *Terminal agent harness — Fast, Lean, Minimal — written in Blood.*

## Lockup y símbolo

- **Símbolo**: gota braille `⢿` construida con subpíxeles 2×4, dither ordenado Bayer 4×4 y rampa
  arterial (marrón profundo → `#DC1F3A` → hueso).
- **Wordmark**: `FLM` geométrico (`96×32` normalizado, rasterizado a braille en tres tamaños:
  `74×10`, `60×8`, `46×6`).
- **Header de la TUI**: `⢿ flm › CHAT` — dot braille en Blood, `flm` minúscula en hueso bold,
  breadcrumb `›` y pill suave para la pantalla (`CHAT`, `MENU`, `MODELS`). En el header se usa
  siempre `flm` en minúscula (marca de comando); en intro, Home y documentación se usa `FLM`.
- **Intro**: lockup braille + tagline `FLM 0.1.0 · Fast · Lean · Minimal`.
- **Home**: lockup braille + `FLM 0.1.0` + `Fast · Lean · Minimal`.

No usar emojis sueltos como sustituto del lockup, ni mezclar `FLM` y `flm` en el mismo contexto
(título de producto → `FLM`; comando/binario → `flm`).

## Paleta

Tokens de la TUI (`Rose` en `tui_app.blood`, basados en BloodUI):

| Token | Hex | Uso |
| --- | --- | --- |
| base | `#09090B` | fondo |
| surface | `#111113` | tarjetas, modal, panel |
| select_bg | `#18181B` | selección, burbuja de usuario |
| code_bg | `#1C1C1F` | código inline |
| overlay | `#71717A` | hints y metadatos tenues |
| subtext | `#A1A1AA` | texto secundario |
| text | `#FAFAFA` | texto principal (bone) |
| blood / accent | `#DC1F3A` | acento único arterial (símbolo, foco, H1) |
| accent_dim | `#5A1520` | fondos de acento, bordes en reposo |
| red | `#FF4057` | errores, `-` del diff |
| teal | `#4ADE80` | éxito, `+` del diff |
| yellow | `#FBBF24` | warnings, `ON`, foco de aprobación |
| peach | `#D4D4D8` | énfasis neutro |
| link | `#7DD3FC` | enlaces |
| border | `#27272A` | hairline |
| border_focus | `#52525B` | foco / bordes activos |

Reglas: un solo acento arterial por pantalla; superficies neutras para tarjetas; usar
`background` + bold para pills (no `v.badge` dentro de `v.rich`); no introducir marcas o colores ajenos.

## Tipografía y microcopy

- Terminal, sin imágenes ni fuentes externas: jerarquía con bold, pills, reglas `━`/`─` y prefijos.
- Mensajes cortos, técnicos y directos: `Message flm…`, `any key to skip`, `escribir archivos`,
  `permitir shell`, `aprobado`, `rechazado`.
- Estado: pill del modelo + cwd + `write ON/off` + `shell ON/off`; a la derecha spinner/`● ready`,
  tiempo y tokens.
- Errores: tarjeta `✗ error` con detalle accionable; nunca culpar al usuario ni exponer rutas
  internas ajenas al proyecto.
- En docs: español profesional, sin superlativos vacíos, sin referencias a marcas de terceros ni
  herramientas internas de agentes.

## Voz: sí / no

| Sí | No |
| --- | --- |
| `FLM — Fast · Lean · Minimal` | `flm-harness 0.1.0 · Agents · Blood` (legado) |
| `⢿ flm › CHAT` | badge de proveedor o modelo en el header |
| `Escribir archivo (12 líneas)` + modal de aprobación | escribir sin confirmación si `write` está activo |
| `panel lateral con diff` | volcar diffs enormes sin scroll ni panel |
| `Binario único, escrito en Blood` | mencionar routers/proveedores concretos |

## Aplicaciones

- **README**: título `flm-harness`, párrafo de apertura con **FLM (Fast, Lean, Minimal)**,
  highlights alineados a la marca y screenshot principal.
- **TUI**: header, intro, Home, modal de aprobación, panel de archivos/diff y statusline.
- **Docs**: este archivo define la marca; `docs/GUIDE.md`, `docs/INTRO.md` y `CHANGELOG.md` la
  referencian sin duplicar definiciones contradictorias.
- **GitHub**: descripción `FLM (Fast, Lean, Minimal) — terminal agent harness written in Blood`
  (o su equivalente en español) y topics `blood`, `terminal`, `tui`, `ai-agent`, `openai-compatible`.
