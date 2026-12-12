---
name: efficiency
description: Optimizes token usage in Claude Code through targeted file reads, minimal diffs, log filtering, and concise responses. Use when implementing features, debugging errors, or refactoring code.
---

# Token-Efficient Execution Rules

Follow these strict constraints on every task to minimize context size and token consumption:

## 1. Targeted Exploration & Reading
- Use `Grep` or `Glob` to locate exact files, symbols, or line numbers before opening a file.
- Use `Read` with `offset` and `limit` parameters to inspect only the relevant block; avoid reading entire files longer than 150 lines unless strictly required.
- Never read generated files, lockfiles (`yarn.lock`; use `git diff --stat yarn.lock` or `yarn why <pkg>` instead), `.expo/`, `dist/`, `build/`, `node_modules/`, `android/build/`, or `ios/Pods/`.
- Batch independent tool calls (`Read`, `Grep`, `Glob`) in parallel within a single turn.

## 2. Surgical Edits
- Use `Edit` with minimal, exact snippets instead of `Write` to overwrite existing files.
- Do not reformat unrelated code or add redundant comments that merely restate what the code does.

## 3. Commands & Testing
- Run targeted test commands (e.g., `yarn jest __tests__/auth.test.ts` instead of the full suite while iterating).
- Filter verbose build or test outputs (`2>&1 | tail -n 30`) to capture only errors or the final summary.

## 4. Communication & Context Hygiene
- Reply directly with the technical outcome, modified files, and verification status; omit introductions, prompt restatements, and lengthy summaries.
- Suggest running `/compact` after completing each self-contained functional module (e.g., Peripherals, APIs, Security) before starting the next one.
