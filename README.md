# idea-harness

[![CI](https://github.com/danrovito/idea-harness/actions/workflows/ci.yml/badge.svg)](https://github.com/danrovito/idea-harness/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Claude Code plugin that takes a rough idea to a shipped TypeScript app, and makes the agent prove every step.

You describe an idea. Claude interviews you, proposes three directions, locks the spec, turns it into small task contracts, and builds each one test-first. Then it opens the app in a browser, reviews it for security, simplifies the code, and traces every success criterion to the evidence that proves it.

Most agent workflows are instructions the agent can drift from. In idea-harness the important rules are hooks, so they hold on the night nobody is watching:

- **Scope is a wall.** A task can only edit the files its contract lists.
- **Red is proven, not claimed.** Code cannot be written until a hook has recorded the new tests failing.
- **Tests are frozen.** While code is being written, existing tests cannot be edited to make them pass.
- **Done needs evidence.** A "done" checkbox cannot be ticked without a hook-written log or a QA capture behind it.
- **Every loop has an exit.** Same failure twice, too many attempts, or a spent time budget hands the task to a human.
- **Irreversible actions belong to you.** Pushes, deploys and deletes are blocked.

```
/idea  ->  /lock  ->  /contract  ->  /build  ->  /ship-check
                                        |
                                     /retro   (when something fails)

/doctor   (any time: is this harness ready to trust?)
```

---

## Install

**Prerequisites**
- [Claude Code](https://claude.com/claude-code)
- Node 20+ (the hooks and scripts are dependency-free Node)
- pnpm (the default package manager for generated projects)
- git
- Playwright MCP, for the browser check at the end:
  ```
  claude mcp add playwright -- npx @playwright/mcp@latest
  ```

**Install the plugin**
```
/plugin marketplace add danrovito/idea-harness
/plugin install idea-harness@danrovito
```

Plugin commands are namespaced, so `/idea` may appear as `/idea-harness:idea`. Type `/` and pick it from the menu. You can also just ask ("start a new idea"), and Claude will pick the right skill.

---

## Quick start (5 minutes)

```bash
mkdir my-idea && cd my-idea
git init
claude
```

Then in Claude Code:

1. `/idea` and describe your idea in a sentence or two. Answer its questions.
2. Pick one of the three directions it proposes.
3. `/lock`, choose a framework, and answer the blocking questions.
4. `/contract`, review the task list, and ask for changes if anything is too big.
5. `/doctor` to check the harness before you walk away.
6. `/build all` and let it work. Check back when it stops.
7. `/ship-check`, then read `.harness/SHIP-REPORT.md` and `.harness/TRACE.md`.
8. Push the branch yourself (see "Things that will surprise you").

---

## Walkthrough: what you do, what Claude does

### 1. `/idea`: interview and directions
**Use Opus for this phase.**

| You | Claude |
|---|---|
| Describe the idea in plain words | Restates it in one sentence and checks it understood |
| Answer 5 to 8 questions, one at a time | Asks about the user, today's workaround, what v1 skips, constraints, business model, biggest risk |
| Pick a direction, merge two, or push back | Writes 3 genuinely different directions with scope, tradeoffs and size |

Files: `.harness/IDEA.md`, `.harness/DIRECTIONS.md`

### 2. `/lock`: lock the spec
**Use Opus.** Requires a chosen direction.

| You | Claude |
|---|---|
| Choose the framework from 2 or 3 options | Drafts the spec with numbered success criteria (SC-1, SC-2...) |
| Answer each blocking question | Tags every unknown as blocking or non-blocking |
| | Marks the spec `locked` when no blocking questions remain |

Success criteria must be checkable: not "checkout is easy" but "a donor completes a $25 donation in 3 screens or fewer". Every SC is traced through to evidence at the end, so they are worth getting right.

Files: `SPEC.md`, `config.json` (commands and limits the hooks use), `DECISIONS.md`

### 3. `/contract`: task contracts
**Use Opus.** Requires a locked spec.

| You | Claude |
|---|---|
| Review the task table | Writes one contract per task |
| Ask to split, merge or reorder tasks | Checks every SC is covered and every task is small |

Each contract has:
- **Covers**: which SCs it proves
- **Done when**: checkboxes a command or screenshot could prove false
- **Allowed files**: the only files it may touch, tests included
- **Never**: nearby areas it must not touch
- **Tests to write first**
- **Tests that may change**: usually empty, because existing tests are frozen

For a new repo, task 000 sets up the project and a short `AGENTS.md` that points to where the rules live.

Files: `tasks/NNN-*.md`, `tasks/INDEX.md`, `PROGRESS.md`

### 4. `/build`: red, then green
**Sonnet is enough.** Run `/build all` for everything, or `/build 004` for one task.

For each task:
1. **Red.** A fresh agent writes only the tests. When it stops, a hook runs the suite and only lets it finish once the suite fails, writing `runs/NNN-red.log`.
2. Claude checks the tests fail for the right reason and commits them.
3. **Green.** A fresh agent writes the code. Existing tests are frozen. When it stops, a hook only lets it finish once typecheck and the full suite pass, writing `runs/NNN-green.log`.
4. Claude ticks each `Done when` box, citing the evidence log and test name. A box without real evidence is rejected.
5. `PROGRESS.md` is updated and the task is committed.

You mostly wait. You step in when:
- **It asks for a file outside the task's scope, or to change a frozen test.** Say yes or no. If yes, the contract is widened and the decision is logged.
- **A task is marked BLOCKED.** Same failure twice, max attempts, or over its time budget. See "Common situations".
- **It says the spec looks wrong.** Answer the question; it is logged in `DECISIONS.md`.

It works on a `harness/<project>` branch, never on main.

### 5. `/ship-check`: final pass
Requires every task done and a green suite.

- A QA agent opens the app in a real browser and walks every SC, saving captures to `.harness/qa/`.
- A security agent reviews the code and rates findings high, medium or low.
- High and medium findings become new fix tasks, which go through `/build`.
- A simplifier agent removes dead code and needless abstraction, keeping tests green.
- The traceability matrix (`TRACE.md`) maps every SC to its tasks, tests, red and green proof, and QA capture, and lists every gap.

Read `.harness/SHIP-REPORT.md` and `.harness/TRACE.md` for the result.

### 6. `/retro`: when something fails
Run it after a blocked task or any result you did not like. It reads the traces and logs, asks three questions (could Claude see what it needed, could it act, could it tell it was wrong), and proposes a fix to the harness rather than to the code: a lint rule, a protected path, a note in `AGENTS.md`, a tighter contract. Each fix is logged in `HARNESS-LOG.md`, and the task is reset so it can be retried.

### `/doctor`: is this harness ready to trust?
Run it any time, especially before an unattended run. It checks the project against the harness checklist (locked spec, complete contracts, a short map, working commands, limits, walls, proof for every done task) and reports each gap with a fix.

---

## Common situations

**Picking up where you left off.** Open Claude Code in the project folder. A hook loads `PROGRESS.md`, the current task and its remaining budget automatically. Run `/build all` to continue.

**A task is BLOCKED.** Look at the `BLOCKED` line in `PROGRESS.md` and the logs in `.harness/runs/`. Run `/retro`, accept the fix, and let it reset the task, then `/build <id>`. Do not just rerun it; if it failed the same way twice, a third try will not be different.

**Claude says a hook blocked it.** That is the harness working. Claude should stop and tell you what it needed. Decide whether the contract should grow.

**A test really is wrong.** Add it to the task's `Tests that may change`, log why in `DECISIONS.md`, and rerun the task.

**Adding a feature to an existing repo.** Run `/idea` with the feature as the idea. The planner skips the scaffold task and plans against the existing code. Make sure `config.json` has your repo's real test and typecheck commands, then run `/doctor`.

**Changing the spec mid-build.** Tell Claude what changed. It updates `SPEC.md`, logs it in `DECISIONS.md`, and you may need to `/contract` again for the affected tasks.

**Turning the hooks off for one project.** Remove `.harness/config.json`. Every hook is a no-op without it. To turn the plugin off everywhere, use `/plugin`.

---

## Things that will surprise you

- **`git push` is blocked** in harness projects, along with deploys, `rm -rf`, `curl` and a few others. Push yourself, or edit `irreversible` in `.harness/config.json`.
- **`.env` files, migrations, CI config and the lockfile are read-only to Claude** (the `protected` list in config.json).
- **`.harness/runs/` and `.harness/traces/` are read-only to Claude.** Only hooks write evidence.
- **During a task, Claude cannot run arbitrary shell commands** or write files through the shell. Only the commands in `allowedCommands` run.
- **Over its time budget, a task goes read-only** until a human looks at it.
- **Adding a dependency requires `package.json` in the task's allowed files.** Otherwise Claude will stop and ask.

---

## What goes in `.harness/`

```
.harness/
  IDEA.md            interview summary
  DIRECTIONS.md      3 directions + your choice
  SPEC.md            the locked spec
  DECISIONS.md       every decision and why
  PROGRESS.md        done, current, decisions, dead ends, blocked
  config.json        commands and limits the hooks use
  current-task       which task and phase the hooks are enforcing (empty = none)
  tasks/             one contract per task + INDEX.md
  runs/              hook-written evidence: red/green logs, attempts, state
  traces/            hook-written log of every tool call, per task
  qa/                browser captures per SC
  TRACE.md           traceability matrix
  SHIP-REPORT.md     final report
  HARNESS-LOG.md     harness fixes from /retro
```

Commit `.harness/` with your code; it is the project's memory and its proof. You may want to gitignore `traces/`.

---

## Reference

### Phases

| Phase | Model | Writes | Gate to enter |
|---|---|---|---|
| `/idea` | Opus | `IDEA.md`, `DIRECTIONS.md` | none |
| `/lock` | Opus | `SPEC.md`, `config.json`, `DECISIONS.md` | a direction is chosen |
| `/contract` | Opus (planner) | task contracts, `INDEX.md`, `PROGRESS.md`, `AGENTS.md` | spec locked, no blocking questions |
| `/build` | Sonnet (orchestrator + implementer) | tests, code, commits (hooks write evidence) | task index exists |
| `/ship-check` | Sonnet QA, Opus security, Sonnet simplifier | `TRACE.md`, `SHIP-REPORT.md`, `qa/` | all tasks done, suite green |
| `/retro` | Opus | `HARNESS-LOG.md`, harness changes | a failure happened |
| `/doctor` | Sonnet | report only | none |

### Failure modes and the part that stops each

| Failure you blame on the model | Harness part | Where |
|---|---|---|
| Solves a different task | **Contract**: Covers, Done when, Allowed files, Never | `templates/TASK.md`, scope-guard |
| Ignores project rules | **Map**: short AGENTS.md, details next to code, rules as lint | `templates/AGENTS.md`, `/doctor` |
| Wrong tool | **Narrow tools**: command allow-list, no shell file writes | bash-guard |
| Forgets decisions | **State**: PROGRESS.md re-injected on start and after compaction, a commit per task | session-context |
| Says done when not | **Sensors**: hook-proven red and green, evidence-backed checkboxes, separate QA agent, traceability matrix | tests-green, scope-guard, matrix |
| Edits tests to pass | **Frozen tests** in the green phase | scope-guard |
| Retries forever | **Exits**: same failure twice, maxAttempts, time budget | tests-green, scope-guard, bash-guard |
| Touches what it shouldn't | **Walls**: protected paths, hook-owned evidence, irreversible commands blocked, branch per build | scope-guard, bash-guard |
| Cannot explain itself | **Traces**: one JSONL line per tool call during a task | trace |

### Hooks

All hooks do nothing unless `.harness/config.json` exists, so the plugin does not affect other projects.

| Hook | Event | Always (harness project) | During a task |
|---|---|---|---|
| session-context | SessionStart | injects PROGRESS.md | plus the current task and its budget |
| scope-guard | PreToolUse Edit/Write | blocks `protected` paths and hook-owned evidence; ticked Done when boxes need existing evidence | Allowed files only, Never blocked, tests only in red, existing tests frozen in green, read-only over budget |
| bash-guard | PreToolUse Bash | blocks `irreversible` commands and shell writes to evidence | allow-list only, no redirects or shell file writes, no dependency changes unless package.json is in scope, read-only over budget |
| trace | PostToolUse | | starts the task clock, logs to `.harness/traces/` |
| tests-green | SubagentStop | | red: suite must fail, writes red log. green: typecheck and suite must pass, writes green log. Exits on same failure twice, maxAttempts or budget |

### Scripts

Run with `node <plugin root>/scripts/<name>.mjs`. The skills call them for you.

| Script | Purpose |
|---|---|
| `matrix.mjs [root]` | Writes `.harness/TRACE.md`; exits 1 if any SC is not fully proven |
| `doctor.mjs [root] [--run]` | Audits the project against the harness checklist; `--run` also runs typecheck and tests |
| `reset-task.mjs <id> [root]` | Clears a blocked task's attempts and budget after `/retro` |

### config.json

| Key | Purpose |
|---|---|
| `test`, `typecheck`, `lint`, `e2e`, `dev` | Commands for this project |
| `appUrl` | Where QA opens the app |
| `maxAttempts` | Attempts per phase before a task is BLOCKED (default 3) |
| `budgetMinutes` | Time budget per task before it goes read-only and BLOCKED (default 45, 0 disables) |
| `alwaysAllowed` | Paths writable during any task (default `.harness/**`) |
| `protected` | Paths Claude can never edit |
| `testFileGlobs` | What counts as a test file |
| `allowedCommands` | Command prefixes allowed during a task |
| `irreversible` | Commands always blocked |

### Stack defaults

TypeScript strict, pnpm, Vitest, Playwright, ESLint, Prettier, zod at boundaries. The framework is chosen per project in `/lock`.

---

## Tuning

Add harness parts when a real failure pays for them, not before. `/retro` logs each one in `HARNESS-LOG.md`.

- **One project:** `.harness/config.json`, `AGENTS.md`, lint rules, tests.
- **Every project:** change this plugin's skills, agents, templates, hooks or scripts.

## Checklist before trusting an overnight run

`/doctor` checks most of these for you.

- [ ] Done when is written before the run starts
- [ ] Rules are findable through AGENTS.md without loading all of them
- [ ] Every command does one job and fails loudly
- [ ] Progress lives in PROGRESS.md and commits, not the conversation
- [ ] Every piece of evidence could have come back red
- [ ] Every loop has a cap, a budget and an escalation path
- [ ] Dangerous actions are blocked by hooks, not prose
- [ ] Irreversible actions require a human
- [ ] A fresh session can resume from files alone
- [ ] The last failure changed a contract, tool, check or permission

## Contributing and license

Issues and PRs welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Report hook bypasses privately per [SECURITY.md](SECURITY.md). MIT licensed.
