# AGENTS.md
<!-- A table of contents, not the book. Keep this file short.
     Details live next to the code they govern and get read only when a task reaches them.
     CLAUDE.md contains one line: @AGENTS.md -->

## Project
<one line: what this is> . Spec: .harness/SPEC.md . Progress: .harness/PROGRESS.md

## Commands
test: `pnpm vitest run` . typecheck: `pnpm tsc --noEmit` . lint: `pnpm eslint .` . dev: `pnpm dev`

## Map
| Topic | Read |
|---|---|
| Architecture | docs/architecture.md |
| API rules (errors, naming, versioning) | src/api/RULES.md |
| UI rules (components, copy, a11y) | src/ui/RULES.md |
| Testing | tests/README.md |
| Decisions so far | .harness/DECISIONS.md |

## Never touch
.env files, migrations, CI config, lockfile (enforced by hooks)

## Rules that are enforced, not just written
<!-- When a rule can be a lint rule or a test, make it one and list it here. -->
- <rule> -> eslint rule <name>
