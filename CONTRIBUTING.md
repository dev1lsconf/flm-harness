# Contribuir a flm-harness

Gracias por sumar. El proyecto es pre-alpha y sigue el toolchain Blood 0.0.28; la calidad y los
tests son obligatorios en cada cambio.

## Antes de empezar

1. Leer [`docs/GUIDE.md`](docs/GUIDE.md) (arquitectura y convenciones) y [`COMMITS.md`](COMMITS.md).
2. Exportar el PATH del toolchain (Blood + clang wrapper + lld):

```sh
export PATH="$HOME/.blood/bin:/nix/store/2lpivvfc9izw43sgwivn6kxjail5c560-clang-wrapper-21.1.8/bin:/nix/store/7sqyvzclcjwy7jrflx4v62pbqchb08i0-lld-21.1.8/bin:$PATH"
```

3. Instalar las skills oficiales (ya versionadas en `.commandcode/skills/`): `flm-tui`,
   `flm-freellmapi`, `flm-intro`, `flm-release`.

## Flujo de trabajo

```sh
blood check
blood test
blood lint          # debe quedar en 0 findings
blood build -o flm
cp flm ~/.local/bin/flm
```

- Para UI: usar `tui.TestApp` en tests y verificar layout en tmux (`tmux capture-pane`).
- Para red/tools: tests offline con `http.Client.Stub`, `std.sys.MemFs`,
  `std.sys.Process.Test`, `std.sys.Env.Fixed`.
- Para intro: `FLM_NO_INTRO=1` para tests de TUI; capturas en tmux 96×40; ver `docs/INTRO.md`.

## Reglas de estilo del proyecto

- **TUI**: sin etiquetas `you`/`me` en el transcript; sin la cadena "FreeLLMAPI" en header/título;
  estética minimalista Codex/Claude Code + acento Blood `#DC1F3A`.
- **Sin comentarios** en código salvo necesidad real o atribución/licencia.
- **Tool policy**: `write_file` y `run_command` OFF por defecto.
- **Efectos**: el worker en `fork` no puede tocar servicios no-shareable (`std.sys.Env`); usar
  `std.sys.command("sh")` o pasar datos por canal.
- **Renderer**: nuevas variantes de markdown → nuevo `StyledSpan.kind` + `span_style()` + test.
- **Animaciones**: solo mientras hay trabajo (`TuiMsg.Tick` no debe forzar `Redraw` en idle).

## Documentación y changelog

- Actualizar [`CHANGELOG.md`](CHANGELOG.md) bajo `[Unreleased]` (Added / Changed / Fixed /
  Security) con cada cambio visible.
- Cambios de comportamiento o de arquitectura: actualizar [`docs/GUIDE.md`](docs/GUIDE.md).
- Cambios del intro: actualizar [`docs/INTRO.md`](docs/INTRO.md) si se añade/retira una propuesta.
- Si agregás una skill, crear `.commandcode/skills/<nombre>/SKILL.md` con frontmatter válido
  (`name` = nombre del directorio) y describir cuándo activarla en `description`.

## Commits

Usar la convención `emoji tipo(scope): resumen` de [`COMMITS.md`](COMMITS.md), validar con:

```sh
scripts/validate-commit.sh "$(git log -1 --pretty=%B)"
```

**No** agregar trailers de co-autor del agente/bot. Un commit por intento lógico y árbol verde.

## Pull requests

- Título con el mismo formato de commit.
- Descripción: qué cambia, por qué, cómo se probó (incluir salida de `blood test` y evidencia
  visual si aplica).
- Checklist: `blood check`, `blood test`, `blood lint` 0, `blood build`, tests nuevos, docs y
  changelog actualizados.
