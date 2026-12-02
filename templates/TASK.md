# NNN: <task title>

Depends on: <ids or "none">
Covers: <SC-n, SC-m>
Status: todo

## Goal
<one or two sentences: the behavior this task adds>

## Done when
<!-- The most important section. If it cannot be written, the task cannot finish, only stop. -->
- [ ] Every test below failed before the change (red run logged in .harness/runs/) and passes after
- [ ] <observable, testable statement>
- [ ] <observable, testable statement>
- [ ] Full test suite, typecheck and lint green

## Allowed files
<!-- Enforced by the scope guard. One glob per line. Include the test files. -->
- src/<area>/<thing>.ts
- src/<area>/<thing>.test.ts

## Never
<!-- Enforced. Paths this task must not touch even if they look related. -->
- src/auth/**
- src/db/schema.ts

## Tests to write first
- `src/<area>/<thing>.test.ts`
  - <case>
  - <case>

## Notes
<constraints, links to DECISIONS.md entries, which AGENTS.md rules apply>
