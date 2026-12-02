# Changelog

## 0.2.0 (2026-12-02)

- Renamed `/spec` to `/lock` and `/plan` to `/contract`
- Frozen tests: in the green phase, existing test files cannot be edited unless the task lists them under `Tests that may change`
- Hook-written evidence: the tests-green hook now proves the red run and writes `<task>-red.log` and `<task>-green.log`; agents cannot edit `.harness/runs/` or `.harness/traces/`
- Evidence-backed checkboxes: a ticked `Done when` box must cite an existing file in `.harness/runs/` or `.harness/qa/`
- Time budgets: `budgetMinutes` per task; over budget, edits and non-read-only commands are blocked and the task is marked BLOCKED
- Traceability matrix: `scripts/matrix.mjs` writes `.harness/TRACE.md` (SC to tasks to tests to proof to QA), used by `/ship-check`
- `/doctor`: audits a project against the harness checklist (`scripts/doctor.mjs`)
- `scripts/reset-task.mjs` to retry a blocked task after `/retro`
- Clearing `.harness/current-task` is done by writing it empty

## 0.1.0 (2026-12-02)

First release.

- Phases: `/idea`, `/spec`, `/plan`, `/build`, `/ship-check`, `/retro`
- Agents: planner, implementer, qa-browser, security, simplifier
- Hooks: scope-guard, bash-guard, tests-green, session-context, trace
- Templates: DIRECTIONS, SPEC, TASK, PROGRESS, AGENTS, config.json
- TypeScript-first stack defaults (pnpm, Vitest, Playwright, zod)
