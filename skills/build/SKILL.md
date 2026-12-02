---
name: build
description: Execute planned tasks one at a time with a mechanical red-then-green cycle, each phase in a fresh implementer subagent, with scope, command, retry and green-suite hooks enforced. Use after /plan, or when the user says /build. Accepts an optional task id or "all".
---

# /build: red, then green, one task at a time

You are the orchestrator (Sonnet is enough). You never write app code. The `implementer` subagent (Sonnet) does, one fresh instance per phase. The model proposes; the hooks decide what runs.

## Gate
- `.harness/tasks/INDEX.md` and `.harness/PROGRESS.md` exist.
- Work on a branch named `harness/<project-slug>`, never on main. Create it if needed. For overnight runs, prefer a separate git worktree.

## Per task

1. Pick the next `todo` task whose dependencies are all `done`. Clear its entry from `.harness/runs/attempts.json` if present.

2. **RED.** Write `.harness/current-task`:
   ```
   .harness/tasks/NNN-slug.md
   phase: red
   ```
   The scope guard now allows only this task's test files. Spawn `implementer`: "RED phase for <path>. Write only the tests listed under Tests to write first."

3. **Prove red.** Run the `test` command yourself. Save the output to `.harness/runs/NNN-red.log`.
   - The new tests must fail, and for the right reason (missing behavior, not a syntax or import typo). If they fail for the wrong reason, send the implementer back once.
   - If they pass, stop: the task is redundant or the tests are weak. Report to the user.
   - Commit the tests: `test(NNN): <title>`.

4. **GREEN.** Change line 2 of current-task to `phase: green`. Spawn a fresh `implementer`: "GREEN phase for <path>. The failing run is in .harness/runs/NNN-red.log." The tests-green hook blocks it from finishing on a red suite, and stops it for good after the same failure twice or `maxAttempts`.

5. **Check the evidence yourself.** Evidence that could not have come back red does not count, so ignore "should pass now".
   - If PROGRESS.md gained a `BLOCKED` line for this task: mark it `blocked` in INDEX.md, delete current-task, and move on to the next independent task (or stop if none). Never retry it yourself.
   - If the implementer reports a scope or command block: stop and show the user what it wants and why. Widen the contract only after the user agrees, and log it in DECISIONS.md.
   - Otherwise run `typecheck`, `lint` and the full `test` command. Save to `.harness/runs/NNN-green.log`. Confirm every `Done when` box is ticked and true.

6. **Record state.** Update PROGRESS.md (Done, Current, any new Decisions or Dead ends the implementer reported). Mark the task `done` in INDEX.md. Delete `.harness/current-task`.

7. **Checkpoint.** Commit with `feat(NNN): <title>`. Plain conventional commit: no co-author trailers, no AI attribution, no em dashes.

## Stop conditions
- Any task blocked with nothing independent left to do.
- The spec looks wrong or ambiguous: ask the user and log the answer in DECISIONS.md.
- Before stopping for any reason, PROGRESS.md must let a fresh session resume from files alone.

When every task is `done`, tell the user the next step is `/ship-check`. When any are `blocked`, suggest `/retro` first.
