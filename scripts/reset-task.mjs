#!/usr/bin/env node
// Reset a task's attempt counters and time budget after a /retro fix, so it can be retried.
// Usage: node <plugin>/scripts/reset-task.mjs <task id or slug> [projectRoot]
// Evidence logs are kept. This is a deliberate human-approved action, not something agents do mid-task.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { loadState, saveState, currentTask } from "../hooks/lib.mjs";

const [id, rootArg] = process.argv.slice(2);
const root = rootArg || process.cwd();
if (!id) {
  console.error("Usage: reset-task.mjs <task id or slug> [projectRoot]");
  process.exit(2);
}
if (currentTask(root)) {
  console.error("A task is in progress (.harness/current-task is set). Clear it first.");
  process.exit(2);
}
const tasksDir = join(root, ".harness", "tasks");
const file = existsSync(tasksDir) ? readdirSync(tasksDir).find((f) => f === `${id}.md` || f.startsWith(`${id}-`)) : null;
if (!file) {
  console.error(`No task matching "${id}" in .harness/tasks/.`);
  process.exit(2);
}
const key = `.harness/tasks/${file}`;
const state = loadState(root);
const had = !!state[key];
delete state[key];
saveState(root, state);
console.log(`${had ? "Reset" : "Nothing to reset for"} ${key}. Attempts and time budget start fresh on the next /build.`);
