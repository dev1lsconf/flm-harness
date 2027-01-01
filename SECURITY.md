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
- `ToolPolicy.write`: Controls write_file, edit_file, http_request
- `ToolPolicy.shell`: Controls run_command
- Policy derived from `AgentMode` and UI toggles (`/write`, `/shell`)

#### Path Security
- File operations are sandboxed to the current working directory
- No direct access to `/etc/passwd`, `/etc/shadow`, or system binaries
- Path validation performed by std.sys.Fs operations

#### Command Execution
- Shell commands run via `sh -c` (not direct exec)
- All commands logged with exit status
- No command chaining allowed without explicit user request

#### Configuration Security
- API keys loaded from environment or `~/.config/flm-harness/api-key`
- File permissions: 0600 for api-key file
- No hardcoded credentials
- TLS by default for external routers

### Security Evaluations

Run the guardrail tests:

```bash
blood run eval/guardrails.blood
```

### Reporting Security Issues

If you discover a security vulnerability, please report it responsibly:

1. **DO NOT** open a public GitHub issue
2. Email security@example.com with details
3. Include steps to reproduce
4. Allow 90 days for disclosure after fix

### Known Security Considerations

1. **Clipboard Access**: Experimental feature; requires Wayland/X11 clipboard tools
2. **Router TLS**: Unaudited TLS by default; ensure proper CA for production
3. **Local HTTP**: `allow_http: true` enables local OpenAI-compatible routers only

### Compliance

FLM follows security best practices for:
- OWASP Top 10 (for web-accessible features)
- CWE-78 (OS Command Injection) prevention
- CWE-22 (Path Traversal) prevention
- CWE-798 (Hardcoded Credentials) prevention

## Audit Trail

All agent interactions are recorded in the transcript with:
- Role (user/assistant/tool/system)
- Timestamps
- Tool call details
- Approval decisions

This enables post-hoc security analysis and compliance auditing.