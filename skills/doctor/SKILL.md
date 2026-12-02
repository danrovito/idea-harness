---
name: doctor
description: Audit a project against the harness checklist (contract, map, tools, state, sensors, exits, walls, traces) and report what is missing with a fix for each. Use when the user says /doctor, before an unattended run, or when a project feels unreliable.
---

# /doctor: is this harness ready to trust?

Model: Sonnet is enough.

## Steps

1. Run the audit script from this plugin. Its path is `scripts/doctor.mjs`, two folders up from this skill's base directory:
   ```
   node <plugin root>/scripts/doctor.mjs . --run
   ```
   `--run` also executes the typecheck and test commands. Drop it if the user only wants a static check.

2. Then check the items a script cannot judge, by reading the files:
   - Can every `Done when` box be proven false by a command or a screenshot? Flag vague ones ("works well", "clean code").
   - Do the `Never` lists name the areas each task is most likely to wander into?
   - Does AGENTS.md point to rules that actually exist next to the code, and are the critical ones lint rules or tests?
   - Did the last failure in HARNESS-LOG.md change a contract, tool, check or permission, or only the code?

3. Report to the user: the score line from the script, then failures grouped by area with one concrete fix each, most important first. End with the single change that would most improve reliability.

4. Offer to apply the project-level fixes. Do not change the plugin itself; propose plugin changes as a diff.
