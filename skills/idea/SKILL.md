---
name: idea
description: Start a new product idea. Interviews the user about a rough idea, then proposes 3 distinct directions in .harness/DIRECTIONS.md. Use when the user says /idea, "new idea", or wants to explore something before building.
---

# /idea: interview, then 3 directions

Model: Opus. This phase is judgment-heavy; do not delegate it.

## Rules
- Write nothing to `src/` in this phase. Only `.harness/` files.
- Ask ONE question at a time. Wait for the answer. 5 to 8 questions total, fewer if the answers are rich.
- Adapt each question to the previous answer. Do not read off a fixed list.
- No em dashes in anything you write.

## Steps

1. Create `.harness/` if missing. If `.harness/IDEA.md` already exists, ask whether to resume or start over.

2. Restate the idea in one sentence and ask if that is right.

3. Interview. Cover these areas, in whatever order the conversation makes natural:
   - **Who**: the specific user, and the moment they feel the pain
   - **Today**: how they solve it now, and what is bad about that
   - **Win**: what would make the user say "this is exactly it"
   - **v1 cut**: what is explicitly out of scope for the first version
   - **Constraints**: deadline, budget, hosting, solo or team, must-integrate systems
   - **Business**: free, paid, open source, internal tool
   - **Risk**: the one thing most likely to make this fail

4. Write `.harness/IDEA.md`: a short, factual summary of the answers in the user's words. No recommendations here.

5. Write `.harness/DIRECTIONS.md` using `${CLAUDE_PLUGIN_ROOT}/templates/DIRECTIONS.md`. The 3 directions must differ in kind, not just size. Good axes to vary: target user, core mechanic, delivery surface (web app, CLI, extension, API), business model, build-vs-integrate. Each gets a scope, a tradeoff, a rough size in tasks, the biggest risk, and a "pick this if" line.

6. Show a compact summary of the 3 directions in chat and ask the user to pick one, merge two, or push back. Record the choice at the bottom of DIRECTIONS.md under `## Chosen`.

7. Tell the user the next step is `/lock`.
