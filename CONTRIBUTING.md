# Contributing

Thanks for helping improve idea-harness.

## The bar for changes

Every harness part should be paid for by a real failure. The best contributions start from "here is a run that went wrong, and here is the harness change that would have caught it". If you used `/retro`, paste the relevant `HARNESS-LOG.md` entry in your PR.

Prefer making a rule mechanical (a hook, a check, a template field) over adding more prose to a skill.

## Layout

```
.claude-plugin/   plugin and marketplace manifests
skills/           one folder per phase, each with SKILL.md
agents/           subagent definitions (model set in frontmatter)
hooks/            hooks.json plus the Node hook scripts
scripts/          matrix, doctor and reset-task utilities
templates/        files the skills copy into a project's .harness/
tests/            node:test suite for the hooks
```

## Working on it locally

1. Clone the repo.
2. In Claude Code: `/plugin marketplace add /path/to/idea-harness`, then `/plugin install idea-harness@danrovito`.
3. Try it on a throwaway project.

Run the hook tests with:

```
node --test tests/*.test.mjs
```

No dependencies are needed; the hooks use only Node built-ins (Node 20+).

## Pull requests

- One change per PR, with a short description of the failure it addresses.
- Add or update a test in `tests/hooks.test.mjs` for any hook change.
- Keep hooks dependency-free and no-ops outside harness projects (no `.harness/config.json`).
- No em dashes in docs, templates or messages. CI checks this.
- CI must pass before merge. PRs are squash-merged.

## Reporting bugs

Open an issue with the bug template. Include the phase, the relevant `.harness/` files (redact anything private) and, for hook problems, the trace lines from `.harness/traces/`.
