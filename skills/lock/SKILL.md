---
name: lock
description: Lock down the spec for the chosen direction. Writes .harness/SPEC.md with success criteria, non-goals, the TypeScript stack, and open questions tagged blocking or non-blocking. Use after /idea, or when the user says /lock or asks to write the spec.
---

# /lock: lock the spec before any code

Model: Opus.

## Gate
- `.harness/DIRECTIONS.md` must exist and have a filled `## Chosen` section. If not, stop and tell the user to run `/idea` first.

## Steps

1. Read `.harness/IDEA.md` and `.harness/DIRECTIONS.md`.

2. Draft `.harness/SPEC.md` from `${CLAUDE_PLUGIN_ROOT}/templates/SPEC.md`.

3. **Success criteria** must be checkable by a person clicking through the app or by a test. Rewrite vague ones:
   - Bad: "Checkout is easy"
   - Good: "A donor completes a $25 donation in 3 screens or fewer"
   Number them SC-1, SC-2, ... Tasks and QA reference these IDs.

4. **Stack.** TypeScript end to end, strict mode. Fixed defaults:
   - pnpm, TypeScript `strict: true`, ESLint, Prettier
   - Vitest for unit and integration tests
   - Playwright for end-to-end and browser QA
   - zod for validating anything that crosses a boundary (HTTP, env, storage)

   The app framework is chosen per project. Ask the user, offering 2 or 3 options that fit the direction. Typical options:
   - Hono on Cloudflare Workers + React (Vite) front end
   - Next.js (App Router)
   - Node CLI or library (tsup)
   Record the choice and the reason in SPEC.md and in `.harness/DECISIONS.md`.

5. Write `.harness/config.json` from `${CLAUDE_PLUGIN_ROOT}/templates/config.json`, with the real commands for this stack. The hooks read it.

6. **Open questions.** List every unknown. Tag each `[blocking]` (the plan would change depending on the answer) or `[non-blocking]` (a sensible default exists; state it). Walk the user through the blocking ones now, one at a time, and move answered ones to `## Resolved`.

7. When zero `[blocking]` questions remain, set `Status: locked` at the top of SPEC.md and tell the user the next step is `/contract`.

## Rules
- No code, no scaffolding in this phase.
- Changes to a locked spec go through the user and get a line in DECISIONS.md.
- No em dashes.
