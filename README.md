# idea-harness

[![CI](https://github.com/danrovito/idea-harness/actions/workflows/ci.yml/badge.svg)](https://github.com/danrovito/idea-harness/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Claude Code plugin that takes a rough idea to a shipped TypeScript app.

You describe an idea. Claude interviews you, proposes three directions, locks down a spec, breaks it into small tasks, builds each one test-first, then opens the app in a browser, reviews it for security and simplifies the code. Hooks enforce the important rules (scope, tests, retries, dangerous commands) so they hold even when nobody is watching.

```
/idea  ->  /spec  ->  /plan  ->  /build  ->  /ship-check
                                   |
                                /retro   (when something fails)
```

---

## Install

**Prerequisites**
- [Claude Code](https://claude.com/claude-code)
- Node 20+ (the hooks are Node scripts)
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
3. `/spec`, choose a framework, and answer the blocking questions.
4. `/plan`, review the task list, and ask for changes if anything is too big.
5. `/build all` and let it work. Check back when it stops.
6. `/ship-check`, then read `.harness/SHIP-REPORT.md`.
7. Push the branch yourself (see "Things that will surprise you").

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

### 2. `/spec`: lock it down
**Use Opus.** Requires a chosen direction.

| You | Claude |
|---|---|
| Choose the framework from 2 or 3 options | Drafts the spec with numbered success criteria (SC-1, SC-2...) |
| Answer each blocking question | Tags every unknown as blocking or non-blocking |
| | Marks the spec `locked` when no blocking questions remain |

Success criteria must be checkable: not "checkout is easy" but "a donor completes a $25 donation in 3 screens or fewer". QA tests these exact criteria at the end, so they are worth getting right.

Files: `SPEC.md`, `config.json` (the commands the hooks use), `DECISIONS.md`

### 3. `/plan`: task contracts
**Use Opus.** Requires a locked spec.

| You | Claude |
|---|---|
| Review the task table | Writes one contract per task |
| Ask to split, merge or reorder tasks | Checks every SC is covered and every task is small |

Each task file says what "done" means, which files it may touch, which files it must never touch, and which tests to write first. For a new repo, task 000 sets up the project and a short `AGENTS.md` that points to where the rules live.

Files: `tasks/NNN-*.md`, `tasks/INDEX.md`, `PROGRESS.md`

### 4. `/build`: red, then green
**Sonnet is enough.** Run `/build all` for everything, or `/build 004` for one task.

For each task, Claude:
1. Writes only the tests (hooks block any other file).
2. Runs them and saves proof that they fail.
3. Starts a fresh agent to write the code, which cannot finish until the whole suite and typecheck are green.
4. Updates `PROGRESS.md` and commits.

You mostly wait. You step in when:
- **It asks for a file outside the task's scope.** Say yes or no. If yes, the file is added to the task and the decision is logged.
- **A task is marked BLOCKED.** It hit the same failure twice or ran out of attempts. See "Common situations".
- **It says the spec looks wrong.** Answer the question; it is logged in `DECISIONS.md`.

It works on a `harness/<project>` branch, never on main.

### 5. `/ship-check`: final pass
Requires every task done and a green suite.

- A QA agent opens the app in a real browser and walks every SC, with screenshots in `.harness/qa/`.
- A security agent reviews the code and rates findings high, medium or low.
- High and medium findings become new fix tasks, which go through `/build`.
- A simplifier agent removes dead code and needless abstraction, keeping tests green.

Read `.harness/SHIP-REPORT.md` for the result.

### 6. `/retro`: when something fails
Run it after a blocked task or any result you did not like. It reads the traces and logs, asks three questions (could Claude see what it needed, could it act, could it tell it was wrong), and proposes a fix to the harness rather than to the code: a lint rule, a protected path, a note in `AGENTS.md`, a tighter task contract. Each fix is logged in `HARNESS-LOG.md`.

---

## Common situations

**Picking up where you left off.** Open Claude Code in the project folder. A hook loads `PROGRESS.md` and the current task automatically. Run `/build all` to continue.

**A task is BLOCKED.** Look at the `BLOCKED` line in `PROGRESS.md` and the logs in `.harness/runs/`. Run `/retro`, accept the fix, then `/build <id>` to retry. Do not just rerun it; if it failed the same way twice, a third try will not be different.

**Claude says a hook blocked it.** That is the harness working. Claude should stop and tell you what it needed. Decide whether the task's scope should grow.

**Adding a feature to an existing repo.** Run `/idea` with the feature as the idea. The planner skips the scaffold task and plans against the existing code. Make sure `config.json` has your repo's real test and typecheck commands.

**Changing the spec mid-build.** Tell Claude what changed. It updates `SPEC.md`, logs it in `DECISIONS.md`, and you may need to `/plan` again for the affected tasks.

**Turning the hooks off for one project.** Remove `.harness/config.json`. Every hook is a no-op without it. To turn the plugin off everywhere, use `/plugin`.

---

## Things that will surprise you

- **`git push` is blocked** in harness projects, along with deploys, `rm -rf`, `curl` and a few others. Irreversible actions are for a human. Push yourself, or edit `irreversible` in `.harness/config.json`.
- **`.env` files, migrations, CI config and the lockfile are read-only to Claude** (the `protected` list in config.json).
- **During a task, Claude cannot run arbitrary shell commands** or write files through the shell. Only the commands in `allowedCommands` run.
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
  tasks/             one contract per task + INDEX.md
  runs/              red/green proof logs, attempt logs
  traces/            one line per tool call, per task
  qa/                browser screenshots
  SHIP-REPORT.md     final report
  HARNESS-LOG.md     harness fixes from /retro
```

Commit `.harness/` with your code; it is the project's memory. You may want to gitignore `runs/` and `traces/`.

---

## Reference

### Phases

| Phase | Model | Writes | Gate to enter |
|---|---|---|---|
| `/idea` | Opus | `IDEA.md`, `DIRECTIONS.md` | none |
| `/spec` | Opus | `SPEC.md`, `config.json`, `DECISIONS.md` | a direction is chosen |
| `/plan` | Opus (planner) | task contracts, `INDEX.md`, `PROGRESS.md`, `AGENTS.md` | spec locked, no blocking questions |
| `/build` | Sonnet (orchestrator + implementer) | tests, code, run logs, commits | task index exists |
| `/ship-check` | Sonnet QA, Opus security, Sonnet simplifier | `SHIP-REPORT.md`, `qa/` | all tasks done, suite green |
| `/retro` | Opus | `HARNESS-LOG.md`, harness changes | a failure happened |

### The seven failures, and what fixes each

| Failure you blame on the model | Harness part | Where |
|---|---|---|
| Solves a different task | **Contract**: Done when, Allowed files, Never | `templates/TASK.md`, scope-guard |
| Ignores project rules | **Map**: short AGENTS.md, details next to code, rules as lint | `templates/AGENTS.md` |
| Wrong tool | **Narrow tools**: command allow-list, no shell file writes | bash-guard |
| Forgets decisions | **State**: PROGRESS.md re-injected on start and after compaction, a commit per task | session-context |
| Says done when not | **Sensors**: red run logged before green is allowed, green suite gate, separate QA agent | scope-guard (red phase), tests-green |
| Retries forever | **Exits**: same failure twice or maxAttempts -> BLOCKED for a human | tests-green |
| Touches what it shouldn't | **Walls**: protected paths, irreversible commands blocked, branch per build | scope-guard, bash-guard |
| Cannot explain itself | **Traces**: one JSONL line per tool call during a task | trace |

### Hooks

All hooks do nothing unless `.harness/config.json` exists, so the plugin does not affect other projects.

| Hook | Event | Always (harness project) | During a task |
|---|---|---|---|
| session-context | SessionStart | injects PROGRESS.md | plus the current task contract |
| scope-guard | PreToolUse Edit/Write | blocks `protected` paths | Allowed files only, Never blocked, test files only in red phase |
| bash-guard | PreToolUse Bash | blocks `irreversible` commands | allow-list only, no redirects or shell file writes, no dependency changes unless package.json is in scope |
| trace | PostToolUse | | logs to `.harness/traces/` |
| tests-green | SubagentStop | | green phase: blocks finishing on red; exits after same failure twice or maxAttempts |

### config.json

| Key | Purpose |
|---|---|
| `test`, `typecheck`, `lint`, `e2e`, `dev` | Commands for this project |
| `appUrl` | Where QA opens the app |
| `maxAttempts` | Green-phase attempts before a task is BLOCKED (default 3) |
| `alwaysAllowed` | Paths writable during any task (default `.harness/**`) |
| `protected` | Paths Claude can never edit |
| `testFileGlobs` | What counts as a test file in the red phase |
| `allowedCommands` | Command prefixes allowed during a task |
| `irreversible` | Commands always blocked |

### Stack defaults

TypeScript strict, pnpm, Vitest, Playwright, ESLint, Prettier, zod at boundaries. The framework is chosen per project in `/spec`.

---

## Tuning

Add harness parts when a real failure pays for them, not before. `/retro` logs each one in `HARNESS-LOG.md`.

- **One project:** `.harness/config.json`, `AGENTS.md`, lint rules, tests.
- **Every project:** change this plugin's skills, agents, templates or hooks.

## Checklist before trusting an overnight run

- [ ] Done when is written before the run starts
- [ ] Rules are findable through AGENTS.md without loading all of them
- [ ] Every command does one job and fails loudly
- [ ] Progress lives in PROGRESS.md and commits, not the conversation
- [ ] Every piece of evidence could have come back red
- [ ] Every loop has a cap and an escalation path
- [ ] Dangerous actions are blocked by hooks, not prose
- [ ] Irreversible actions require a human
- [ ] A fresh session can resume from files alone
- [ ] The last failure changed a contract, tool, check or permission

## Contributing and license

Issues and PRs welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Report hook bypasses privately per [SECURITY.md](SECURITY.md). MIT licensed.
