// SubagentStop: sensors and exits. Hooks, not agents, write the evidence.
// RED phase:   the suite must FAIL. On failure, writes .harness/runs/<task>-red.log and lets the agent stop.
// GREEN phase: typecheck and the full suite must PASS. On success, writes .harness/runs/<task>-green.log.
// Exits: the same failure twice, maxAttempts, or the time budget -> BLOCKED in PROGRESS.md for a human.
import { createHash } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import {
  readStdinJson, projectRoot, isHarnessProject, currentTask, loadConfig, appendLine,
  loadState, saveState, overBudget, runCommand, tail,
} from "./lib.mjs";

const input = readStdinJson();
const root = projectRoot(input);
if (!isHarnessProject(root)) process.exit(0);
const task = currentTask(root);
if (!task) process.exit(0);

const cfg = loadConfig(root);
const runs = join(root, ".harness", "runs");
mkdirSync(runs, { recursive: true });
const stamp = () => `# ${new Date().toISOString()} ${task.path} phase=${task.phase}\n`;

function blocked(why) {
  appendLine(join(root, ".harness", "PROGRESS.md"), `- BLOCKED ${task.path} (${task.phase}): ${why}. See .harness/runs/. Needs a human.`);
  process.stderr.write(`Exit: ${why}. Recorded as BLOCKED in PROGRESS.md. Stop and report what fact you are missing.\n`);
  process.exit(0);
}

if (overBudget(root, task, cfg)) blocked(`over the ${cfg.budgetMinutes}-minute budget`);

/** Counts an attempt; returns a reason to block if this was the last allowed one. */
function recordAttempt(output) {
  const state = loadState(root);
  const entry = (state[task.path] ||= {});
  const phase = (entry[task.phase] ||= { count: 0, lastHash: null });
  const hash = createHash("sha1").update(output.replace(/\d+(\.\d+)?\s*m?s\b/g, "").replace(/\d+/g, "N")).digest("hex");
  const same = phase.lastHash === hash;
  phase.count += 1;
  phase.lastHash = hash;
  saveState(root, state);
  writeFileSync(join(runs, `${task.slug}-${task.phase}-attempt-${phase.count}.log`), stamp() + output);
  if (same) return "same failure twice";
  if (phase.count >= cfg.maxAttempts) return `${phase.count} attempts`;
  return null;
}

if (task.phase === "red") {
  const r = runCommand(cfg.test, root);
  if (!r.ok) {
    writeFileSync(join(runs, `${task.slug}-red.log`), stamp() + r.output);
    process.exit(0);
  }
  const why = recordAttempt(r.output);
  if (why) blocked(`tests never went red (${why})`);
  process.stderr.write(`Not done: the test suite PASSES, so the new tests do not prove anything yet. They must fail before the implementation exists.\n`);
  process.exit(2);
}

// GREEN
for (const cmd of [cfg.typecheck, cfg.test].filter(Boolean)) {
  const r = runCommand(cmd, root);
  if (r.ok) continue;
  const why = recordAttempt(`$ ${cmd}\n${r.output}`);
  if (why) blocked(`${why} on \`${cmd}\``);
  process.stderr.write(`Not done (attempt ${loadState(root)[task.path].green.count}/${cfg.maxAttempts}): \`${cmd}\` fails. The full suite must be green.\n\n${tail(r.output, 40)}\n`);
  process.exit(2);
}
const final = runCommand(cfg.test, root);
writeFileSync(join(runs, `${task.slug}-green.log`), stamp() + tail(final.output, 300));
process.exit(0);
