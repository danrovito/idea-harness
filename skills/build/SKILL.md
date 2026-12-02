---
name: build
description: Execute task contracts one at a time with a mechanical red-then-green cycle, each phase in a fresh implementer subagent. Hooks enforce scope, frozen tests, the command allow-list, time budgets and retry caps, and write the red and green proof logs. Use after /contract, or when the user says /build. Accepts an optional task id or "all".
---

# /build: red, then green, one task at a time

You are the orchestrator (Sonnet is enough). You never write app code. The `implementer` subagent (Sonnet) does, one fresh instance per phase. The model proposes; the hooks decide what runs and write the evidence.

## Gate
- `.harness/tasks/INDEX.md` and `.harness/PROGRESS.md` exist.
- Work on a branch named `harness/<project-slug>`, never on main. Create it if needed. For overnight runs, prefer a separate git worktree.

## Controlling the current task
`.harness/current-task` switches the hooks on. Write it with the Write tool:
```
.harness/tasks/NNN-slug.md
phase: red
```
To clear it, write the file empty. Do not delete it with the shell.

## Per task

1. Pick the next `todo` task whose dependencies are all `done`. Set it `in-progress` in INDEX.md. Its attempt counters and time budget start on its first tool call. A task that was blocked before must be reset through `/retro` first; never reset one yourself.

2. **RED.** Write current-task with `phase: red`. Only this task's test files can be written now. Spawn `implementer`: "RED phase for <path>. Write only the tests listed under Tests to write first."
   When it stops, the tests-green hook runs the suite. It only lets the implementer finish once the suite fails, and writes the proof to `.harness/runs/NNN-slug-red.log`.

3. **Check the red is the right red.** Read the red log. The new tests must fail because the behavior is missing, not because of a typo or a bad import path. If the reason is wrong, spawn a fresh RED implementer once with the specific problem.
   Commit the tests: `test(NNN): <title>`.

4. **GREEN.** Write current-task with `phase: green`. Existing test files are now frozen; only files under the task's `Tests that may change` can be edited. Spawn a fresh `implementer`: "GREEN phase for <path>. The failing run is in .harness/runs/NNN-slug-red.log."
   The hook only lets it finish once typecheck and the full suite pass, and writes `.harness/runs/NNN-slug-green.log`.

5. **Exits.** If PROGRESS.md gained a `BLOCKED` line for this task (same failure twice, max attempts, or over the time budget):
   - mark the task `blocked` in INDEX.md and clear current-task,
   - move on to the next independent task, or stop if none. Never retry it yourself; suggest `/retro`.
   If the implementer reports a scope, frozen-test or command block: stop and show the user what it wants and why. Widen the contract only after the user agrees, and log it in DECISIONS.md.

6. **Tick the boxes with evidence.** Run `lint` yourself. Then tick each `Done when` box in the task file, citing hook evidence. The scope guard rejects a ticked box without an existing evidence file:
   ```
   - [x] Custom amount rejects < $1 (evidence: .harness/runs/004-amount-picker-green.log#rejects amounts under 1)
   ```
   Use the test name the implementer reported for each box. UI criteria may cite a QA capture in `.harness/qa/` after `/ship-check`.

7. **Record state.** Update PROGRESS.md (Done, Current, Decisions, Dead ends from the implementer's report). Set the task `done` in INDEX.md and `Status: done` in the task file. Clear current-task.

8. **Checkpoint.** Commit with `feat(NNN): <title>`. Plain conventional commit: no co-author trailers, no AI attribution, no em dashes.

## Stop conditions
- Any task blocked with nothing independent left to do.
- The spec looks wrong or ambiguous: ask the user and log the answer in DECISIONS.md.
- Before stopping for any reason, PROGRESS.md must let a fresh session resume from files alone.

When every task is `done`, tell the user the next step is `/ship-check`. When any are `blocked`, suggest `/retro` first.
