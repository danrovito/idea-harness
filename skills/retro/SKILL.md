---
name: retro
description: Turn an agent failure into a harness fix so it never happens the same way again. Classifies the failure with three questions (could it see, do, tell), then changes a contract, map, tool, state, sensor, exit or wall instead of the prompt. Use after a blocked task, a bad result, or when the user says /retro.
---

# /retro: fix the harness, not tonight's output

Model: Opus.

## Inputs
The failed task file, `.harness/PROGRESS.md`, `.harness/runs/` logs, `.harness/traces/<task>.jsonl`, and the git diff for the task.

## Steps

1. **Reconstruct** what happened from traces and logs, not from anyone's summary. Write a 5-line timeline.

2. **Three questions.** Answer each yes or no, with evidence:
   - **Could it see it?** Did the information it needed exist in its context or files? No -> contract, map or state.
   - **Could it do it?** Did it have a tool for the action, with permission to use it? No -> tools or walls.
   - **Could it tell?** Was there a check that would have shown it was wrong? No -> sensors or exits.
   Only if all three are yes and it still failed the same way, suspect the model. Sanity check: would a competent engineer with exactly these files and tools have failed too?

3. **Pick the fix** from this table. Prefer the right column every time:

   | Failure | Patch the run | Fix the harness |
   |---|---|---|
   | Did the wrong task | Rewrite the ask | Tighten Done when, add to Never |
   | Broke a project rule | Fix the line | AGENTS.md entry + lint rule or test |
   | Wrong tool or misread output | Tell it which one | Add a package script with one job and loud failure; adjust allowedCommands |
   | Forgot a decision | Remind it | Add to PROGRESS.md Decisions |
   | Said done but broken | Test it yourself | New test or check that is a gate |
   | Same error repeatedly | Kill the run | The missing fact goes in the task Notes or AGENTS.md |
   | Touched something dangerous | Revert | Add to protected or Never |
   | Cannot explain what happened | Guess | Improve traces or logs |

4. **Decide where the fix lives:**
   - This project only: `.harness/config.json`, AGENTS.md, a task file, lint config, tests.
   - Every future project: the idea-harness plugin itself (a skill, agent, template or hook). Write the proposed plugin change as a diff for the user; do not edit the installed plugin.

5. Show the user the diagnosis and proposed fix. Apply project-level fixes after they agree.

6. Append to `.harness/HARNESS-LOG.md`: date, task, failure, the three answers, the fix, where it lives. This log tells you which harness parts are paid for by real failures.

7. With the user's agreement, reset the task: set it to `todo` in INDEX.md and run the reset script from this plugin (`scripts/reset-task.mjs`, two folders up from this skill's base directory) to clear its attempt counters and time budget:
   ```
   node <plugin root>/scripts/reset-task.mjs <id> .
   ```
   Evidence logs are kept. Then tell the user to rerun `/build <id>`.
