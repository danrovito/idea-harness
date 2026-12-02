---
name: ship-check
description: Final pass before shipping. Opens the app in a real browser and walks every success criterion, runs a security review, then simplifies the code without changing behavior. Writes .harness/SHIP-REPORT.md. Use after /build, or when the user says /ship-check.
---

# /ship-check: browser, security, simplify

## Gate
- Every task in `.harness/tasks/INDEX.md` is `done`.
- `.harness/current-task` is empty or missing.
- The full test and typecheck commands from `.harness/config.json` pass.

## Steps (in this order)

1. **Browser QA** (`qa-browser` agent, Sonnet). It starts the app with the `dev` command from config.json and uses Playwright MCP to walk every SC-n in SPEC.md, plus obvious edge cases (empty states, bad input, refresh mid-flow, narrow viewport). It reports pass or fail per criterion, with screenshots saved to `.harness/qa/`.

2. **Security** (`security` agent, Opus). First run the built-in `/security-review` on the branch diff, then the agent's own stack checklist.

3. **Fix round.** For each QA failure and each security finding rated high or medium, write a new task file (next id, tagged `fix`) and run it through `/build`. Low findings go in the report only.

4. **Simplify** (`simplifier` agent, Sonnet). It runs only after fixes land. It must keep the full suite green, and it commits on its own as `refactor: simplify`.

5. Rerun the full suite and typecheck, then rerun QA on any criterion the fixes touched.

6. **Traceability.** Run the matrix script from this plugin (`scripts/matrix.mjs`, two folders up from this skill's base directory):
   ```
   node <plugin root>/scripts/matrix.mjs .
   ```
   It writes `.harness/TRACE.md`: every SC traced to its tasks, tests, red and green proof, and QA capture. It exits non-zero if any SC is not fully proven. Every gap it lists must be closed or explicitly accepted by the user before you call the app shippable.

7. Write `.harness/SHIP-REPORT.md` with: the TRACE.md summary line and any accepted gaps, SC pass/fail table (each linked to a screenshot or log that could have shown a failure), security findings and what happened to each, what the simplifier removed (lines before and after), anything left for later, and a **Harness** section: every blocked task or hook block during this build, and whether `/retro` turned it into a harness change. Summarize it for the user in a few lines.

## Why separate agents
The agent that built the app does not judge it. QA and security run as different agents, told to look for problems, with evidence that can come back red.
