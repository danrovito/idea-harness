---
name: contract
description: Break a locked spec into small task contracts, each with a Done when, Allowed files, Never list and tests to write first. Writes .harness/tasks/NNN-*.md, PROGRESS.md and the AGENTS.md map. Use after /lock, or when the user says /contract or asks to plan the tasks.
---

# /contract: small task contracts

Model: Opus (via the `planner` agent).

## Gate
- `.harness/SPEC.md` must say `Status: locked` and contain no `[blocking]` items under Open questions. If not, stop and tell the user what is still open.

## Steps

1. Delegate to the `planner` subagent: read `.harness/SPEC.md`, `.harness/DECISIONS.md` and `.harness/config.json`, then write task files to `.harness/tasks/` using `${CLAUDE_PLUGIN_ROOT}/templates/TASK.md`.

2. Review the plan yourself and send it back with specifics if any check fails:
   - For a new repo, task `000-scaffold` sets up the stack, test runner, lint, typecheck, one passing smoke test, `AGENTS.md` (from `${CLAUDE_PLUGIN_ROOT}/templates/AGENTS.md`) and a `CLAUDE.md` containing only `@AGENTS.md`. Every other task depends on it.
   - Every SC-n is covered by at least one task.
   - Every task has a `Done when` that a command or a screenshot could prove false.
   - Allowed files lists are short and precise, include the test files, and do not overlap between tasks that could run back to back without a dependency.
   - Every task has a `Never` list naming the nearby areas it might be tempted to "clean up".
   - Project rules that can be mechanical (error format, import boundaries, naming) become lint rules or tests in an early task, and get listed in AGENTS.md.
   - Dependencies form a valid order with no cycles.

3. Write `.harness/tasks/INDEX.md` (id, title, depends on, SC covered, status `todo`) and create `.harness/PROGRESS.md` from `${CLAUDE_PLUGIN_ROOT}/templates/PROGRESS.md`.

4. Show the user the INDEX table and ask for changes. Then tell them the next step is `/build`.
