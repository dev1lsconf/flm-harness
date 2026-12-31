This is a Blood package (`package.blood` + `.blood` files).

Run `blood guide` for syntax/laws, `blood guide std` for typed stdlib signatures, and `blood guide list` for all topics.
Run `blood check` and `blood test` after edits (both auto-sync disk).

Project-specific guidance:
- Read `docs/GUIDE.md` (architecture, networking, TUI conventions) before non-trivial changes.
- Official project skills live in `skills/`: `flm-tui`, `flm-router`, `flm-intro`, `flm-tools`, `flm-release`.
- Always run `blood check`, `blood test`, `blood lint` (must stay at 0 findings) and `blood build -o flm` before finishing.
- Commits follow `COMMITS.md` (`<emoji> <type>(<scope>): <summary>`); never add agent/bot `Co-authored-by` trailers.
- Update `CHANGELOG.md` under `[Unreleased]` for user-visible changes.
- Convención de cambios: documentar primero el plan, luego ejecutar los cambios, y siempre compilar (`blood build -o flm`) para ver/validar los cambios.
