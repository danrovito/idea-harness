// PreToolUse (Edit/Write/MultiEdit/NotebookEdit): walls on files.
// Always (harness projects):
//   - protected paths and hook-owned evidence (.harness/runs, .harness/traces) are read-only
//   - a ticked "Done when" box must cite evidence that exists under .harness/runs or .harness/qa
// During a task:
//   - over the time budget: only .harness/ files may change
//   - only the task's Allowed files, minus its Never list
//   - red phase: only test files
//   - green phase: existing test files are frozen unless listed under "Tests that may change"
import { readFileSync, existsSync } from "node:fs";
import { join, relative, isAbsolute, resolve } from "node:path";
import {
  readStdinJson, projectRoot, isHarnessProject, currentTask, loadConfig, section, sectionLines,
  matchesAny, overBudget, HOOK_OWNED,
} from "./lib.mjs";

const input = readStdinJson();
const root = projectRoot(input);
if (!isHarnessProject(root)) process.exit(0);

const ti = input.tool_input || {};
const target = ti.file_path || ti.notebook_path;
if (!target) process.exit(0);

const abs = isAbsolute(target) ? target : resolve(root, target);
const rel = relative(root, abs).split("\\").join("/");
const cfg = loadConfig(root);

function block(msg) {
  process.stderr.write(`Scope guard: ${msg}\nDo not work around this. Stop and report what you needed and why.\n`);
  process.exit(2);
}

if (rel.startsWith("..")) block(`${target} is outside the project.`);
if (matchesAny(rel, HOOK_OWNED)) block(`${rel} is written by hooks only. Evidence and traces cannot be edited.`);
if (matchesAny(rel, cfg.protected)) block(`${rel} is protected (config.json "protected"). A human edits it.`);

// Evidence-backed checkboxes on any task contract.
if (/^\.harness\/tasks\/(?!INDEX\.md$)[^/]+\.md$/.test(rel)) {
  const after = resultingContent(abs, ti);
  if (after !== null) {
    for (const line of sectionLines(after, "Done when")) {
      if (!/^\s*[-*]\s+\[[xX]\]/.test(line)) continue;
      const m = line.match(/\(evidence:\s*([^)#\s]+)(?:#[^)]*)?\)/);
      if (!m) block(`a ticked "Done when" box needs "(evidence: <path>)". Line: ${line.trim()}`);
      const ev = m[1].replace(/^\.\//, "");
      if (!/^\.harness\/(runs|qa)\//.test(ev)) block(`evidence must be a hook log in .harness/runs/ or a QA capture in .harness/qa/, not ${ev}.`);
      if (!existsSync(join(root, ev))) block(`evidence file ${ev} does not exist.`);
    }
  }
}

const task = currentTask(root);
if (!task) process.exit(0);
if (matchesAny(rel, cfg.alwaysAllowed)) process.exit(0);

if (overBudget(root, task, cfg)) {
  block(`${task.path} is over its ${cfg.budgetMinutes}-minute budget. Stop and report where you got stuck.`);
}

const taskFile = join(root, task.path);
if (!existsSync(taskFile)) block(`.harness/current-task points to ${task.path}, which does not exist.`);
const text = readFileSync(taskFile, "utf8");

if (matchesAny(rel, section(text, "Never"))) block(`${rel} is on the Never list for ${task.path}.`);

const allowed = section(text, "Allowed files");
if (!matchesAny(rel, allowed)) block(`${rel} is not in the Allowed files for ${task.path}.\nAllowed: ${allowed.join(", ")}`);

const isTest = matchesAny(rel, cfg.testFileGlobs);
if (task.phase === "red" && !isTest) {
  block(`${task.path} is in the RED phase. Only test files may be written until a failing run is recorded.`);
}
if (task.phase === "green" && isTest && existsSync(abs) && !matchesAny(rel, section(text, "Tests that may change"))) {
  block(`${rel} is frozen in the GREEN phase. Make the code pass the tests; do not change the tests.`);
}
process.exit(0);

/** The file's content after this tool call, or null if it cannot be computed. */
function resultingContent(file, ti) {
  if (typeof ti.content === "string") return ti.content;
  let text = existsSync(file) ? readFileSync(file, "utf8") : "";
  const edits = Array.isArray(ti.edits) ? ti.edits : typeof ti.old_string === "string" ? [ti] : null;
  if (!edits) return null;
  for (const e of edits) {
    if (typeof e.old_string !== "string" || !text.includes(e.old_string)) return null;
    text = e.replace_all ? text.split(e.old_string).join(e.new_string) : text.replace(e.old_string, () => e.new_string);
  }
  return text;
}
