// SessionStart (startup, resume, compact): put state back in front of the model.
// Compaction drops details; this re-injects them from files.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { readStdinJson, projectRoot, isHarnessProject, currentTask, loadConfig, minutesSpent } from "./lib.mjs";

const input = readStdinJson();
const root = projectRoot(input);
if (!isHarnessProject(root)) process.exit(0);

const parts = ["# Harness state (from files, not memory)"];
const progress = join(root, ".harness", "PROGRESS.md");
if (existsSync(progress)) parts.push(readFileSync(progress, "utf8").trim());

const task = currentTask(root);
if (task) {
  const cfg = loadConfig(root);
  const spent = Math.round(minutesSpent(root, task));
  parts.push(`## In progress\n${task.path} (phase: ${task.phase}, ${spent} of ${cfg.budgetMinutes} budget minutes used)`);
  const taskFile = join(root, task.path);
  if (existsSync(taskFile)) parts.push(readFileSync(taskFile, "utf8").trim());
}

parts.push("Rules map: AGENTS.md. If it is not in a file, it did not happen.");
process.stdout.write(parts.join("\n\n") + "\n");
process.exit(0);
