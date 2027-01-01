# Security Policy

## FLM Harness Security Model

FLM implements a defense-in-depth security model for terminal-based agent interactions.

### Principles

1. **Default Deny**: All write and shell operations require explicit approval by default (build mode)
2. **Least Privilege**: Tools operate with minimal required permissions
3. **Separation of Concerns**: Worker fork cannot access non-shareable services directly
4. **Audit Trail**: All tool calls and decisions are logged in the transcript

### Modes and Permissions

| Mode | write_file | run_command | Approval Required |
|------|------------|-------------|-------------------|
| `plan` | ❌ Deniable | ❌ Deniable | N/A (read-only) |
| `build` | ✅ Conditional | ✅ Conditional | Yes (diff/cmd shown) |
| `auto` | ✅ Automatic | ✅ Conditional | Shell only |
| `yolo` | ✅ Automatic | ✅ Automatic | No |

### Guardrails

#### Tool Policy Enforcement
- `ToolPolicy.write`: controla herramientas que modifican estado local (por ejemplo `write_file`, `edit_file`, `apply_patch`, `blood_build`, `todo`).
- `ToolPolicy.shell`: controla `run_command`.
- La policy se deriva de `AgentMode` y de los toggles de UI (`/write`, `/shell`), con aprobación según el modo.
- Otras herramientas de solo lectura/red (`read_file`, `list_dir`, `search_files`, git read-only, `web_fetch`, `web_search`, `http_request` GET/HEAD, etc.) se exponen según el modo/tool specs; no deben asumirse como write-gated salvo el código.

#### Path Security
- Las herramientas de archivos validan rutas de workspace (relativas, sin traversal/absolutas) y rechazan componentes symlink en las rutas comprobadas.
- Esto reduce escapes del workspace, pero no equivale a un sandbox completo del sistema.

#### Command Execution
- `run_command` ejecuta comandos vía `sh -c` y devuelve salida/estado.
- Los comandos aprobados/autorizados pueden modificar el sistema según permisos del usuario; no hay aislamiento de sandbox.

#### Configuration Security
- La API key se carga desde la variable configurada (`envVar`) o desde `~/.config/flm-harness/api-key`.
- Recomendado: permisos `0600` para el archivo de key.
- TLS por defecto para routers remotos; `allow_http` se usa para compatibilidad local HTTP.

### Reporting Security Issues

Si encontrás una vulnerabilidad, reportala de forma responsable:

1. **No** abras un issue público con detalles explotables.
2. Contactá a los mantenedores por un canal privado del repositorio/proyecto.
3. Incluí pasos para reproducir e impacto.
4. Da tiempo razonable para aplicar un fix antes de divulgar detalles.

### Consideraciones de seguridad conocidas

1. **Portapapeles**: el pegado usa el evento de paste de la terminal; como fallback se invocan
   comandos del sistema (`wl-paste`, `xclip`, `xsel`, `pbpaste`), que deben estar instalados.
2. **TLS del router**: el wiring usa `tls.Unaudited` + `http.tls.Live` (TLS de Blood); si el router
   usa una CA interna, el bundle de confianza del sistema debe incluirla.
3. **HTTP sin TLS**: `with_allow_http(true)` habilita URLs `http://`, pensado para routers
   locales/self-hosted; el flag no restringe por sí solo a direcciones locales, así que no conviene
   usar HTTP para endpoints remotos que transporten la API key.

### Estado de las defensas

- **Path traversal (CWE-22)**: las tools de archivo aplican confinamiento a rutas relativas del
  workspace y rechazo de symlinks en las rutas comprobadas; no es un sandbox de sistema.
- **Credenciales (CWE-798)**: no hay credenciales hardcodeadas; la key viene de una variable de
  entorno o de un archivo local.
- **Comandos (CWE-78)**: `run_command` es una shell intencional y aprobada por el usuario; el gate
  de modo/policy y el timeout reducen el riesgo, pero un comando aprobado corre con los permisos
  del usuario: el harness no "previene" la ejecución de comandos, la media con aprobación.
- **SSRF**: las tools de fetch validan IPs privadas/locales y los redirects; el riesgo de red del
  entorno donde corre el binario sigue existiendo.

## Registro de la sesión (transcript)

La TUI mantiene en memoria el transcript de la sesión con:

- Rol de cada entrada (usuario, assistant, tool, sistema/error).
- Texto, diffs y resultado de las tools.
- Duración de turno/tool y tokens cuando el router los reporta.
- Resultado de las aprobaciones (ejecutado o denegado), reflejado en el mensaje de la tool.

No es un log de auditoría append-only ni se persiste entre sesiones. El único estado en disco que
escriben las tools es `.flm/todo.json` y el journal de `apply_patch` (`.flm/patch-journal.txt`)
usado para backup/rollback de parches.