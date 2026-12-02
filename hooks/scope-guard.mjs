// PreToolUse (Edit/Write): walls on files.
// Always: protected paths are read-only in harness projects.
// During a task: only the task's Allowed files, minus its Never list.
// Red phase: only test files from the Allowed list.
import { readFileSync, existsSync } from "node:fs";
import { join, relative, isAbsolute, resolve } from "node:path";
import { readStdinJson, projectRoot, isHarnessProject, currentTask, loadConfig, section, matchesAny } from "./lib.mjs";

const input = readStdinJson();
const root = projectRoot(input);
if (!isHarnessProject(root)) process.exit(0);

const target = input.tool_input?.file_path || input.tool_input?.notebook_path;
if (!target) process.exit(0);

const abs = isAbsolute(target) ? target : resolve(root, target);
const rel = relative(root, abs).split("\\").join("/");
const cfg = loadConfig(root);

function block(msg) {
  process.stderr.write(`Scope guard: ${msg}\nDo not work around this. Stop and report which file you need and why.\n`);
  process.exit(2);
}

if (rel.startsWith("..")) block(`${target} is outside the project.`);
if (matchesAny(rel, cfg.protected)) block(`${rel} is protected (config.json "protected"). A human edits it.`);

const task = currentTask(root);
if (!task) process.exit(0);
if (matchesAny(rel, cfg.alwaysAllowed)) process.exit(0);

const taskFile = join(root, task.path);
if (!existsSync(taskFile)) block(`.harness/current-task points to ${task.path}, which does not exist.`);
const text = readFileSync(taskFile, "utf8");

const never = section(text, "Never");
if (matchesAny(rel, never)) block(`${rel} is on the Never list for ${task.path}.`);

const allowed = section(text, "Allowed files");
if (!matchesAny(rel, allowed)) block(`${rel} is not in the Allowed files for ${task.path}.\nAllowed: ${allowed.join(", ")}`);

if (task.phase === "red" && !matchesAny(rel, cfg.testFileGlobs)) {
  block(`${task.path} is in the RED phase. Only test files may be written until the orchestrator records a failing run.`);
}
process.exit(0);
