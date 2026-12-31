# Intro ASCII / animado y lockup FLM

El intro se reproduce antes de `tui.run` en alt-screen raw con `terminal.Host` +
`terminal.Screen` (diff encoder nativo), a 30 fps (`FRAME_NS = 33 ms`), 78 frames (~2.6 s). El
mismo lockup braille se usa en el menú principal de la TUI.

![Lockup braille FLM al final del intro](../assets/intro.png)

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
5. **Preludio de gota**: frames 0–10 una gota braille `⢿` cae desde el borde superior al centro
   del lockup con easing `t²`, dejando una estela de puntos `⠄`; al impactar (`IMPACT_FRAME=10`)
   un anillo de puntos se expande durante 14 frames (radio con `ease_out_cubic`, puntos filtrados
   por hash) mientras arranca el reveal radial.
6. **Timeline** (`intro.blood`):

| Frames | Fase |
| --- | --- |
| 0–10 | gota `⢿` cae con estela; pantalla limpia en `#09090B` |
| 10 | impacto: anillo radial de puntos (hasta frame 24) y arranque del reveal radial |
| 10–44 | reveal radial con easing y flash; ruido braille en celdas pendientes |
| 22+ | **onda braille** bajo el lockup (senos + Bayer), fade-in de 14 frames |
| 32–50 | **gloss sweep** diagonal con `smoothstep`, mezcla hacia blanco `exp(-d²/5)·0.72` |
| 46+ | pulso suave del highlight de la gota |
| 46+ | tagline `flm-harness 0.1.0 · Agents · Blood` con fade de 8 frames |
| 52+ | hint `any key to skip` con fade de 8 frames |
| 68–77 | **outro fade**: todos los colores mezclan a `#09090B` para entrar al menú |

7. **Responsive**: el intro elige Large si `cols >= 80 && rows >= 17`, Standard si
   `cols >= 64 && rows >= 15`, Compact si `cols >= 48 && rows >= 12`; si nada cabe retorna sin
   dibujar. El menú elige Large si `rows >= 40 && cols >= 86`, Standard si
   `rows >= 36 && cols >= 70`, Compact en otro caso.
8. **Accesibilidad**: `FLM_NO_INTRO=1` omite el intro; `FLM_REDUCED_MOTION=1` muestra un frame
   final estático (sin decode/gloss/outro) durante ~1.2 s o hasta cualquier tecla; cualquier tecla
   cancela la animación normal.
9. **Menú principal** (`tui_app.blood`): lockup braille responsive + filas `menu_entry` con
   descripción alineada (`abrir chat`, `catálogo de modelos`, `permitir escritura`, …), banda
   `select_bg` en la selección, checkbox `[x]`/`[ ]` y pie `key_hints_line` con keycaps.

## Cómo ajustar

- Timeline: `DROP_FRAMES`, `IMPACT_FRAME`, `REVEAL_START`, `REVEAL_END`, `WAVE_START`,
  `GLOSS_START`, `GLOSS_END`, `PULSE_FRAME`, `TAGLINE_FRAME`, `HINT_FRAME`, `OUTRO_START`,
  `TOTAL_FRAMES` en `intro.blood`.
- Geometría/colores: `ascii_logo.blood` (`build_logo`, `build_logo_large`, `word_shape`,
  `drop_field`, `WORD_RAMP`, `DROP_RAMP`, `BAYER4`, `mix_rgb`, `hash01`, `reveal_rank`).
- Animación: `paint_prelude`, `paint_logo_cell`, `outro_mix`, `ease_out_cubic` en `intro.blood`
  y `wave_glyph` en `ascii_logo.blood`.

## Propuestas para siguientes iteraciones

| # | Propuesta | Impacto | Esfuerzo | Notas |
| --- | --- | --- | --- | --- |
| 1 | **Modos de look** (`FLM_INTRO_LOOK=ascii|braille|blocks|dots`): rampa densa de caracteres o cuadrantes `▚▞` | Alto | Medio | Alternativa ASCII clásica; reutiliza la máscara de luminancia. |
| 2 | **ASCII shape con contornos** (`/ \ | _`) alrededor de la gota/letras | Medio | Medio | Look más artesanal para terminales sin braille. |
| 3 | **Temas de color** (`FLM_INTRO_THEME=mono|arterial`): rampa monocroma hueso o más saturada | Bajo | Bajo | `mix_rgb`/`WORD_RAMP` ya parametrizan la paleta. |
| 4 | **Partículas/sparkle** opcionales tras el impacto o polvo flotante tenue | Medio | Medio | Mantener densidad y contraste bajos. |
| 5 | **Slide/crossfade intro → card del menú** (no solo fade a negro) | Medio | Medio | Requiere coordinar el primer frame de `tui.run` con el lockup del menú. |
| 6 | **Onboarding first-run**: flag en `~/.config/flm-harness/seen-intro` | Medio | Bajo | Combinar con `--intro`/`--no-intro`. |
| 7 | **Logo animado en Home**: pulso sutil del highlight de la gota en idle | Bajo | Medio | Requiere ticker activo solo en Home; cuidar CPU en idle. |
| 8 | **Fondo de matriz braille** de baja opacidad con reacción al impacto | Medio | Medio | Cuidar que no compita con el lockup. |

## Referencias

- `ascii_logo.blood` — geometría braille, dithering, paleta y helpers.
- `intro.blood` — renderer raw, prelude, timeline, outro y reduced motion.
- `intro_tests.blood` — lockup (standard/compact/large), mixing/hash y bounds del timeline.
