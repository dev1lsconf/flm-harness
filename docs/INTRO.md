# Intro ASCII / animado — diseño y propuestas

El intro se reproduce antes de `tui.run` en `alt-screen` raw con `terminal.Host` +
`terminal.Screen` (diff encoder nativo), a 30 fps (`FRAME_NS = 33 ms`), 90 frames (~3 s).

## Implementado (v0.1.0)

1. **Mar de sangre físico** (`blood_pool.blood`): campo de altura a 2 px por celda (half-blocks
   `▀`), ecuaciones de onda viscosas, bordes reflectantes, cuantización a 64 tonos con histéresis,
   rampa negra → maroon → arterial → rojo húmedo, gotas/lluvia ambientales.
2. **Preludio de gota**: frames 0–5 una gota (`█`) con estela (`▄`) cae por el centro; el impacto
   en `LOGO_START` (frame 6) dispara el splash central (0.17) que abre el reveal.
3. **Reveal por filas con oleadas**: cada fila del logo aparece cada 3 frames (8 filas) y dispara
   tres impulsos Gaussianos en el líquido (drop, centro del wordmark, borde derecho): las crestas
   acompañan el sangrado de las letras.
4. **Gloss sweep**: frames 30–52 una banda de 3 columnas recorre el wordmark mezclando el color de
   fila hacia blanco (55 %).
5. **Drips con impacto**: 6 drips (`▄`) se desprenden de puntos concretos de la base del wordmark
   (gota + stems de F/L/M) a partir del frame 31; caen una celda por frame y al tocar el fondo
   inyectan un splash (0.045, σ 2.0) con onda visible.
6. **Tipografía**: gota 8×8 en gradiente rojo Blood; `FLM` 38×8 en gradiente hueso → sangre
   (`#FAFAFA` → `#DC1F3A` → `#B5122C`), máscaras bit a bit (independientes del ancho del
   emulador).
7. **Tagline/hint**: `flm-harness 0.1.0 · Agents · Blood` y `any key to skip` aparecen con fade
   (mezcla RGB en 8 frames), sobre strip `#09090B`; cualquier tecla sale y `FLM_NO_INTRO=1` omite
   todo.

## Propuestas para siguientes iteraciones

Ordenadas por impacto visual / esfuerzo. Las marcadas ✅ ya están implementadas arriba.

| # | Propuesta | Impacto | Esfuerzo | Notas |
| - | --- | --- | --- | --- |
| ✅ | Gota de preludio + splash sincronizado | Alto | Bajo | Narrativa clara de entrada |
| ✅ | Drips del wordmark con ondas | Alto | Bajo | Conecta ASCII con la simulación |
| ✅ | Gloss sweep | Medio | Bajo | Brillo húmedo profesional, sutil |
| ✅ | Fade del tagline y hint | Bajo | Bajo | Evita pop visual |
| 1 | **Dithering / sub-pixel braille** (`⣿`, cuadrantes `▚▞` según luminancia) | Alto | Medio | Más resolución percibida y look "ASCII art" real; requiere mapear 2×4 subpíxeles por celda y un renderer de glifos por patrón. |
| 2 | **Reveal disolvente por celda** (máscara ruido + ordenadas por columna) en vez de filas completas | Alto | Medio | Las letras "burbujean" desde el líquido; usar hash determinista por celda y ventana de 2–3 frames. |
| 3 | **Splash por letra**: al completar cada letra (F, L, M) un splash Ricker direccional bajo su base | Medio | Bajo | Añade ritmo en tres tiempos; reutiliza `Liquid.splash` con pares positivos/negativos. |
| 4 | **Lluvia ASCII de fondo** (glifos `|`, `;`, `:` que caen y perturban el líquido) | Medio | Medio | Muy "Blood"; mantener baja densidad y tono oscuro para no ensuciar el logo. |
| 5 | **Tema alternativo** (`FLM_INTRO_THEME=mono|arterial`) | Bajo | Bajo | Rampa monocroma hueso/sangre o más saturada; ya hay `blend_rgb` y rampa de 64. |
| 6 | **Reduced motion** (`FLM_REDUCED_MOTION=1`) | Bajo | Muy bajo | Salta intro o muestra logo estático + tagline (accesibilidad). |
| 7 | **Transición intro → modal**: fade del mar hacia `#09090B` en 6 frames y slide del card | Medio | Medio | Hoy el cambio es directo; un fundido de 0.2 s suaviza el paso a la TUI. |
| 8 | **Splash final al completar el logo** con onda circular desde el centro del wordmark | Medio | Bajo | Cierra el reveal; encaja con el gloss sweep al frame 30. |
| 9 | **ASCII puro opcional** (`FLM_INTRO_ASCII=1`): solo caracteres (`#`, `@`, `+`, `.`) sin half-blocks | Medio | Medio | Para terminales sin Unicode o estética retro; reutiliza la rampa eligiendo ramp chars por índice. |
| 10 | **Onboarding first-run**: guardar flag en `~/.config/flm-harness/seen-intro` y mostrar hints extra una sola vez | Medio | Bajo | Combinar con `--intro` / `--no-intro` en CLI. |

## Cómo ajustar

- Timeline: constantes `LOGO_START`, `LOGO_ROW_STEP`, `TAGLINE_FRAME`, `TOTAL_FRAMES`,
  `DRIP_SPAWN`, `DRIP_COL` en `intro.blood`.
- Logo: `DROP_MASK`/`WORD_MASK` (u64 por fila; bit `j` = columna) y `DROP_COLORS`/`WORD_COLORS`.
- Física: constantes de `blood_pool.blood` (`WAVE_C2`, `VEL_DAMP`, `VISCOSITY`, `SHADE_*`,
  rampa `blood_ramp`).
- Splashes: amplitudes/σ en `run_intro()`; para nuevos eventos usa `liquid.splash(x, y, amp, sigma)`
  en coordenadas de píxel (`2 × fila_celda`).

## Referencias

- `blood_pool.blood` — simulación y shading.
- `intro.blood` — renderer y timeline.
- `intro_tests.blood` — máscaras, rampa, schedule y blending.
