# idea-harness

A Claude Code plugin that takes a rough idea to a shipped TypeScript app. The prompts say why; the hooks make it true on the night nobody is watching.

```
/idea  ->  /spec  ->  /plan  ->  /build  ->  /ship-check
                                   |
                                /retro   (any failure becomes a harness fix)
```

| Phase | Model | Writes | Gate to enter |
|---|---|---|---|
| `/idea` | Opus | `IDEA.md`, `DIRECTIONS.md` | none |
| `/spec` | Opus | `SPEC.md`, `config.json`, `DECISIONS.md` | a direction is chosen |
| `/plan` | Opus (planner) | task contracts, `INDEX.md`, `PROGRESS.md`, `AGENTS.md` | spec locked, no blocking questions |
| `/build` | Sonnet (orchestrator + implementer) | tests, code, run logs, commits | task index exists |
| `/ship-check` | Sonnet QA, Opus security, Sonnet simplifier | `SHIP-REPORT.md`, `qa/` | all tasks done, suite green |
| `/retro` | Opus | `HARNESS-LOG.md`, harness changes | a failure happened |

Everything lives in `.harness/` in the project. A fresh session can resume from files alone. Commit it with the code.

## The seven failures, and what fixes each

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

## Hooks

All hooks are no-ops unless `.harness/config.json` exists, so the plugin does not affect other projects.

| Hook | Event | Always (harness project) | During a task |
|---|---|---|---|
| session-context | SessionStart | injects PROGRESS.md | plus the current task contract |
| scope-guard | PreToolUse Edit/Write | blocks `protected` paths | Allowed files only, Never blocked, test files only in red phase |
| bash-guard | PreToolUse Bash | blocks `irreversible` commands | allow-list only, no redirects or shell file writes, no dependency changes unless package.json is in scope |
| trace | PostToolUse | | logs to `.harness/traces/` |
| tests-green | SubagentStop | | green phase: blocks finishing on red; exits after same failure twice or maxAttempts |

## Stack defaults

TypeScript strict, pnpm, Vitest, Playwright, ESLint, Prettier, zod at boundaries. The framework is chosen per project in `/spec`.

## Install

Requires Node 20+ for the hooks, and the Playwright MCP server for `/ship-check`:

```
claude mcp add playwright -- npx @playwright/mcp@latest
```

Install the plugin from this repo:

```
/plugin marketplace add danrovito/idea-harness
/plugin install idea-harness@danrovito
```

For local development, point `marketplace add` at the folder path instead.

## Tuning

Add harness parts when a real failure pays for them, not before. `/retro` logs each one in `HARNESS-LOG.md`.

- Per project: `.harness/config.json` (`allowedCommands`, `protected`, `irreversible`, `maxAttempts`), AGENTS.md, lint rules.
- Every project: change this plugin.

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
