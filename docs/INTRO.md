# Intro animado y lockup FLM

El intro se reproduce antes de `tui.run` en alt-screen raw con `terminal.Host` +
`terminal.Screen` (diff encoder nativo), a 30 fps (`FRAME_NS = 33 ms`), 90 frames (~3 s). El mismo
lockup braille se usa en el menú principal de la TUI.

![Lockup braille FLM al final del intro](assets/intro.png)

## Implementado

1. **Lockup braille de alta resolución** (`ascii_logo.blood`): cada celda es un glifo braille
   `U+2800..U+28FF` con subpíxeles 2×4. Tres tamaños con la misma geometría normalizada:
   - **Large** `74×10` (`LARGE_W`/`LARGE_H`): gota `12×10` + gap 2 + wordmark `60×10`.
   - **Standard** `60×8` (`LOGO_W`/`LOGO_H`): gota `10×8` + gap 2 + wordmark `48×8`.
   - **Compact** `46×6`: gota `8×6` + gap 2 + wordmark `36×6`.
2. **Wordmark `FLM` geométrico**: definido en unidades normalizadas `96×32` (trazo `3.8`, barras
   de F/L, diagonales de M por distancia a segmento); se rasteriza a la rejilla braille de cada
   tamaño; color hueso → rojo sangre (`WORD_RAMP`).
3. **Gota halftone**: silueta implícita (bulbo circular + cono curvo), iluminación suave con
   highlight y **dither ordenado Bayer 4×4** por subpíxel; densidad y color (`DROP_RAMP`) siguen la
   luminancia.
4. **Reveal radial**: `LogoCell.rank = 0.62·dist_normalizada + 0.38·hash`, con distancia desde el
   centro del lockup (eje Y pesado ×2 por la relación de aspecto de celda) y `ease_out_cubic` al
   fijar cada celda. Las celdas sin fijar muestran ruido braille que se densifica; al fijarse emiten
   un flash `FLASH_RGB` que decae en 8 frames.
5. **Preludio de gota + impacto**: frames 0–12 una gota braille `⢿` cae desde el borde superior al
   centro del lockup con easing `t²`, dejando una estela de puntos `⠄`; al impactar
   (`IMPACT_FRAME = 12`) un anillo de puntos se expande (16 frames) y 28 chispas salen disparadas
   (28 frames, gravedad lateral y vida cuadrática) mientras arranca el reveal radial.
6. **Ambiente**: columnas braille tenues tipo lluvia (`paint_background`, 18 columnas × 3 celdas,
   fade-in 18 frames) y 16 motas flotantes con parpadeo (`paint_motes`) en sangre oscura, siempre
   detrás del lockup y apagadas en el outro.
7. **Gloss doble y pulso**: gloss diagonal `smoothstep` (`exp(-d²/5)·0.72`) en 36–54 y un segundo
   gloss contra-direccional en 48–66; pulso más marcado del highlight de la gota
   (`0.12 + 0.18·sin`) desde frame 48.
8. **Tagline escalonada**: `FLM 0.1.0 · Fast · Lean · Minimal` se revela carácter por carácter
   (0.25 frame/carácter, color `#3F3F46 → #A1A1AA`); hint `any key to skip` con fade.
9. **Look y tema**: `FLM_INTRO_LOOK` elige el glifo de cada patrón braille:
   `braille` (default), `blocks` (cuadrantes `▘▝▀…`), `dots` (`·`/`•`/`●`) o `ascii` (rampa
   `. : ; + = x X #`). `FLM_INTRO_THEME=mono` convierte colores a una rampa monocroma hueso por
   luminancia (`tint_rgb`); `arterial` (default) mantiene la paleta Blood.
10. **Timeline** (`intro.blood`):

| Frames | Fase |
| --- | --- |
| 0–12 | gota `⢿` cae con estela; fondo y motas hacen fade-in; pantalla limpia en `#09090B` |
| 12 | impacto: anillo radial de puntos, 28 sparkles y arranque del reveal radial |
| 12–48 | reveal radial con easing y flash; ruido braille en celdas pendientes |
| 26+ | **onda braille** bajo el lockup (senos + Bayer), fade-in de 14 frames |
| 36–54 / 48–66 | **gloss sweep** diagonal y segundo gloss contra-direccional |
| 48+ | pulso del highlight de la gota |
| 50+ | tagline escalonada `FLM 0.1.0 · Fast · Lean · Minimal` |
| 58+ | hint `any key to skip` con fade de 8 frames |
| 78–89 | **outro fade**: todos los colores mezclan a `#09090B` para entrar al menú |

11. **Responsive**: el intro elige Large si `cols >= 80 && rows >= 17`, Standard si
    `cols >= 64 && rows >= 15`, Compact si `cols >= 48 && rows >= 12`; si nada cabe retorna sin
    dibujar. El menú elige Large si `rows >= 40 && cols >= 86`, Standard si
    `rows >= 36 && cols >= 70`, Compact en otro caso.
12. **Accesibilidad y entrada**: `FLM_NO_INTRO=1` omite el intro; `FLM_REDUCED_MOTION=1` muestra un
    frame final estático (sin decode/gloss/outro) durante ~1.2 s o hasta cualquier tecla; cualquier
    tecla real cancela la animación normal. El loop ignora eventos de terminal que no son teclas
    (focus-in/out `ESC[I`/`ESC[O`, mouse SGR/X10, respuestas OSC/CSI) y teclas residuales de
    lanzamiento durante los primeros ~200 ms; si el host reporta tamaño `0×0` usa `120×40`.
13. **Menú principal** (`tui_app.blood`): lockup braille responsive + filas `menu_entry` con
    descripción alineada (`abrir chat`, `catálogo de modelos`, `permitir escritura`, …), banda
    `select_bg` en la selección, checkbox `[x]`/`[ ]` y pie `key_hints_line` con keycaps. En Home el
    highlight de la gota pulsa en idle (ticker redibuja cada 4 ticks ≈ 3 fps).

## Variables de entorno

| Variable | Valores | Efecto |
| --- | --- | --- |
| `FLM_NO_INTRO` | `1`/`true` | omite el intro por completo |
| `FLM_REDUCED_MOTION` | `1`/`true` | frame final estático ~1.2 s o hasta tecla |
| `FLM_INTRO_LOOK` | `braille` (default), `blocks`, `dots`, `ascii` | glifo de cada celda braille |
| `FLM_INTRO_THEME` | `arterial` (default), `mono` | paleta arterial o monocroma hueso |

## Cómo ajustar

- Timeline: `DROP_FRAMES`, `IMPACT_FRAME`, `REVEAL_START`, `REVEAL_END`, `WAVE_START`,
  `GLOSS_START`, `GLOSS_END`, `GLOSS2_START`, `GLOSS2_END`, `PULSE_FRAME`, `TAGLINE_FRAME`,
  `HINT_FRAME`, `OUTRO_START`, `TOTAL_FRAMES` en `intro.blood`.
- Geometría/colores: `ascii_logo.blood` (`build_logo`, `build_logo_large`, `word_shape`,
  `drop_field`, `WORD_RAMP`, `DROP_RAMP`, `BAYER4`, `mix_rgb`, `hash01`, `reveal_rank`,
  `glyph_for_pattern`, `tint_rgb`).
- Animación: `paint_background`, `paint_motes`, `paint_prelude`, `paint_logo_cell`,
  `paint_staggered`, `outro_mix`, `ease_out_cubic`, `gloss_at` en `intro.blood` y `wave_glyph` en
  `ascii_logo.blood`.

## Propuestas para siguientes iteraciones

| # | Propuesta | Impacto | Esfuerzo | Notas |
| --- | --- | --- | --- | --- |
| 1 | **Slide/crossfade intro → card del menú** (no solo fade a negro) | Medio | Medio | Requiere coordinar el primer frame de `tui.run` con el lockup del menú. |
| 2 | **Onboarding first-run**: flag en `~/.config/flm-harness/seen-intro` | Medio | Bajo | Combinar con `--intro`/`--no-intro`. |
| 3 | **ASCII shape con contornos** (`/ \ | _`) alrededor de la gota/letras | Medio | Medio | Variante artesanal además de los look modes. |

## Referencias

- `ascii_logo.blood` — geometría braille, dithering, look modes, paleta y helpers.
- `intro.blood` — renderer raw, ambiente, prelude, timeline, look/theme, outro y reduced motion.
- `intro_tests.blood` — lockup (standard/compact/large), mixing/hash, look modes y bounds del timeline.
- [`docs/BRAND.md`](BRAND.md) — definición de marca FLM y microcopy.
