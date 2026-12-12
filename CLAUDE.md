@AGENTS.md

# Claude Code specifics

- Apply the `efficiency` skill (`.claude/skills/efficiency/SKILL.md`) on every task.
- Technical replies, code, identifiers, comments and commits in **English**; UI strings,
  `README.md`, `docs/` and `SECURITY_AUDIT.md` in **Spanish**.
- Shared permissions live in `.claude/settings.json` (verification commands allowed, `.env` reads denied).
  Personal overrides go in `.claude/settings.local.json` (gitignored).
- `.claude/AGENTS.md`, if present, is a local hand-off note (gitignored); `AGENTS.md` wins on conflicts.
