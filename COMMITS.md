# Convención de commits con emoji

Formato obligatorio del **subject** (primera línea):

```
<emoji> <type>(<scope>): <summary>
```

- `<type>` en inglés, minúsculas, de la tabla de tipos.
- `<scope>` opcional pero recomendado (entre paréntesis), minúsculas.
- `<summary>` imperativo, conciso, sin punto final; total de la línea ≤ 72 caracteres.
- `BREAKING CHANGE:` va en el footer, no en el subject.
- **No** se agrega trailer de co-autor del agente (`Co-authored-by: ... bot/agent`) — regla del
  proyecto: los commits llevan únicamente autoría humana.

Ejemplos:

```
🎬 feat(intro): add falling drop prelude with splash sync
💬 feat(chat): render markdown code fences with gutter
🐛 fix(freellm): capture usage from trailing SSE chunk
📝 docs(guide): document Yggdrasil tunnel and retry policy
🧠 chore(skills): add flm-tui official project skill
🩸 style(tui): switch accent to Blood dc1f3a and pulse composer
```

## Leyenda de tipos (emoji)

| Emoji | Tipo | Cuándo usarlo | Ejemplo |
| --- | --- | --- | --- |
| ✨ | `feat` | Nueva funcionalidad general | `✨ feat(cli): add flm models --json` |
| 💬 | `feat` | Cambios de chat: rendering, streaming, entrega de mensajes | `💬 feat(chat): pending stream cursor` |
| 🎬 | `feat` | Intro animado / onboarding / splash | `🎬 feat(intro): gloss sweep across wordmark` |
| 🎨 | `style` | Layout, spacing, jerarquía visual sin cambiar comportamiento | `🎨 style(tui): pad modal card to 2x2` |
| 🩸 | `style` | Tokens/paleta Blood, acento arterial, tema visual | `🩸 style(tui): blood accent dc1f3a` |
| ⚡ | `perf` | Rendimiento, frames, allocations | `⚡ perf(intro): precompute shade indices` |
| ♻️ | `refactor` | Reestructurar código sin cambiar comportamiento | `♻️ refactor(tui): extract markdown renderer` |
| 🐛 | `fix` | Corrección de bug | `🐛 fix(chat): keep tool groups compact` |
| 🚑 | `fix` | Hotfix urgente / bloqueante | `🚑 fix(main): restore clock wiring` |
| 📝 | `docs` | README, guía, comentarios de documentación | `📝 docs(readme): add architecture diagram` |
| ✅ | `test` | Tests nuevos o ajustes de tests | `✅ test(tui): cover markdown inline spans` |
| 🧠 | `chore` | Skills oficiales del proyecto, guías para agentes | `🧠 chore(skills): add flm-freellmapi skill` |
| 🔧 | `chore` | Mantenimiento, scripts, configuración no-build | `🔧 chore(repo): add commit validator script` |
| 📦 | `build` | `package.blood`, lockfile, binario, toolchain | `📦 build(deps): pin tui 0.1.0` |
| 🚀 | `ci` | Pipelines, checks automáticos | `🚀 ci: run blood check/test/lint` |
| 🔒 | `security` | Endurecimiento, permisos, secretos | `🔒 security(config): enforce api-key 0600` |
| 🌐 | `feat`/`fix` | Red, HTTP, TLS, router, integración externa | `🌐 fix(http): allow private IPv6 Ygg peers` |
| 🧹 | `chore`/`style` | Limpieza, lint, código muerto | `🧹 chore(lint): clear clone-in-loop warnings` |
| ⏪ | `revert` | Revertir un commit | `⏪ revert: feat(chat): experimental table render` |
| ⬆️ | `build` | Actualizar toolchain/dependencias | `⬆️ build(toolchain): bump Blood to 0.0.29` |
| ⬇️ | `build` | Bajar versión de dependencia | `⬇️ build(deps): pin tui to previous tag` |
| 🔥 | `chore` | Eliminar archivos/código obsoleto | `🔥 chore(legacy): remove old rose logo` |
| 🎉 | `chore` | Commit inicial / hitos del repo | `🎉 chore(repo): initial flm-harness commit` |

## Scopes recomendados

`cli`, `tui`, `chat`, `intro`, `pool`, `models`, `tools`, `agent`, `freellm`, `http`, `tls`,
`config`, `docs`, `guide`, `changelog`, `skills`, `commits`, `build`, `deps`, `lint`.

## Reglas para el cuerpo (opcional)

Separado por una línea en blanco del subject. Explicar **qué** y **por qué**, no repetir el diff:

```
🐛 fix(freellm): capture usage from trailing SSE chunk

The router emits a usage-only chunk with an empty choices array before
[DONE]. Previously it was skipped; now it feeds the TUI statusline.
```

- Líneas ≤ 72 caracteres.
- Vinetas con `-`.
- Si hay breaking change: footer `BREAKING CHANGE: <descripción>`.
- Referencias: `Refs: #12` (sin `Co-authored-by` de agentes/bots).

## Atomicidad

- Un commit por intención lógica (chat / intro / docs / skills…).
- No mezclar refactors masivos con features.
- El árbol debe quedar verde en cada commit: `blood check && blood test && blood lint`.

## Validación local

```sh
scripts/validate-commit.sh "💬 feat(chat): add streaming cursor"
# o directamente sobre el último commit
scripts/validate-commit.sh "$(git log -1 --pretty=%B)"
```

El script rechaza subjects sin emoji/formato y trailers de co-autor de agentes. También se puede
instalar como hook `commit-msg` copiándolo a `.git/hooks/commit-msg`.
