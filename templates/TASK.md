# NNN: <task title>

Depends on: <ids or "none">
Covers: <SC-n, SC-m>
Status: todo

## Goal
<one or two sentences: the behavior this task adds>

## Done when
<!-- If it cannot be written, the task cannot finish, only stop.
     Boxes are ticked by the orchestrator with evidence; the scope guard rejects a tick without it:
     - [x] <statement> (evidence: .harness/runs/NNN-slug-green.log#<test name>) -->
- [ ] <observable, testable statement>
- [ ] <observable, testable statement>
- [ ] Failed before the change and passes after (evidence: red and green logs)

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

## Tests that may change
<!-- Existing tests are frozen in the green phase. List any that this task is meant to change. Usually empty. -->

## Notes
<constraints, links to DECISIONS.md entries, which AGENTS.md rules apply>
