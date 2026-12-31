# Intro ASCII / animado y lockup FLM

El intro se reproduce antes de `tui.run` en alt-screen raw con `terminal.Host` +
`terminal.Screen` (diff encoder nativo), a 30 fps (`FRAME_NS = 33 ms`), 90 frames (~3 s). El mismo
lockup braille se usa en el menú principal de la TUI.

![Lockup braille FLM al final del intro](../assets/intro.png)

## Implementado

1. **Lockup braille de alta resolución** (`ascii_logo.blood`): cada celda es un glifo braille
   `U+2800..U+28FF` con subpíxeles 2×4. Dos tamaños:
   - **Big** `60×8` celdas: gota `10×8` + gap 2 + wordmark `48×8` (`LOGO_W`/`LOGO_H`).
   - **Compact** `46×6`: gota `8×6` + gap 2 + wordmark `36×6` (`COMPACT_W`/`COMPACT_H`).
2. **Wordmark `FLM` geométrico**: definido en unidades normalizadas `96×32` (trazo `3.8`, barras
   de F/L, diagonales de M por distancia a segmento). Se rasteriza a la rejilla braille de cada
   tamaño; el color interpola verticalmente hueso → rojo sangre (`WORD_RAMP`).
3. **Gota halftone**: silueta implícita (bulbo circular + cono curvo), iluminación suave con
   highlight y **dither ordenado Bayer 4×4** por subpíxel; densidad y color (`DROP_RAMP`) siguen
   la luminancia. Se ve como un teardrop de puntos con volumen en vez de un bloque sólido.
4. **Timeline del intro** (`intro.blood`):

| Frames | Fase |
| --- | --- |
| 0–4 | pantalla en `#09090B` |
| 2–52 | **decode**: las celdas aún no fijadas muestran ruido braille disperso que se densifica; cada celda se fija según `rank = 0.58·col + 0.42·hash` |
| 4–52 | reveal progresivo; cada celda fija emite un flash `FLASH_RGB` que decae en 8 frames |
| 36–62 | **gloss sweep** diagonal: banda blanca suave (`exp(-d²/5)·0.72`) recorre el lockup |
| 22+ | **onda braille** bajo el lockup: línea de puntos animada con senos + Bayer, fade-in de 18 frames |
| 54+ | tagline `flm-harness 0.1.0 · Agents · Blood` con fade de 8 frames |
| 62+ | hint `any key to skip` con fade de 8 frames |
| 58+ | pulso suave del highlight de la gota |

5. **Menú principal** (`tui_app.blood`, `draw_logo`): el lockup se dibuja con spans por color
   (big `60×8` si `rows >= 36 && cols >= 70`; compacto `46×6` en caso contrario).
6. **Skip/accesibilidad**: cualquier tecla sale, `FLM_NO_INTRO=1` omite el intro; si el terminal
   no es TTY o no cabe ni el lockup compacto, retorna sin dibujar.

## Cómo ajustar

- Timeline: `REVEAL_START`, `REVEAL_END`, `GLOSS_START`, `GLOSS_END`, `TAGLINE_FRAME`,
  `HINT_FRAME`, `TOTAL_FRAMES` en `intro.blood`.
- Geometría/colores: `ascii_logo.blood` (`build_logo`, `word_shape`, `drop_field`, `WORD_RAMP`,
  `DROP_RAMP`, `BAYER4`, `mix_rgb`, `hash01`).
- Animación: `paint_logo_cell` en `intro.blood` (reveal, flash, gloss, pulso, ruido) y
  `wave_glyph` en `ascii_logo.blood`.

## Propuestas para siguientes iteraciones

| # | Propuesta | Impacto | Esfuerzo | Notas |
| --- | --- | --- | --- | --- |
| 1 | **Modos de look** (`FLM_INTRO_LOOK=ascii|braille|blocks|dots`): render con rampa de caracteres densa o cuadrantes `▚▞` en vez de braille | Alto | Medio | Alternativa ASCII clásica; reutiliza la misma máscara de luminancia. |
| 2 | **ASCII shape con contornos** (`/ \ | _`) alrededor de la gota y letras | Medio | Medio | Look más artesanal para terminales sin braille. |
| 3 | **Temas de color** (`FLM_INTRO_THEME=mono|arterial`): rampa monocroma hueso o más saturada | Bajo | Bajo | `mix_rgb`/`WORD_RAMP` ya parametrizan la paleta. |
| 4 | **Reduced motion** (`FLM_REDUCED_MOTION=1`): salta el decode y muestra el frame final estático | Bajo | Muy bajo | Mejora accesibilidad. |
| 5 | **Partículas/sparkle** opcionales en el reveal o polvo flotante tenue | Medio | Medio | Mantener densidad baja y contraste bajo. |
| 6 | **Transición intro → menú**: fade de 6 frames a `#09090B` | Medio | Medio | Hoy el cambio es directo. |
| 7 | **Onboarding first-run**: flag en `~/.config/flm-harness/seen-intro` | Medio | Bajo | Combinar con `--intro`/`--no-intro`. |
| 8 | **Logo animado en Home**: pulso sutil del highlight de la gota mientras está idle | Bajo | Medio | Requiere redraw con ticker; cuidar CPU en idle. |

## Referencias

- `ascii_logo.blood` — geometría braille, dithering, paleta y helpers.
- `intro.blood` — renderer raw, timeline y fases.
- `intro_tests.blood` — lockup, dimensiones, mixing/hash y bounds del timeline.
