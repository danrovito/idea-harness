// SubagentStop: a sensor plus an exit.
// GREEN phase: the subagent cannot finish while typecheck or tests fail.
// Exit: the same failure twice, or maxAttempts reached, lets it stop and records BLOCKED for a human.
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { readStdinJson, projectRoot, isHarnessProject, currentTask, loadConfig, appendLine } from "./lib.mjs";

const input = readStdinJson();
const root = projectRoot(input);
if (!isHarnessProject(root)) process.exit(0);
const task = currentTask(root);
if (!task || task.phase !== "green") process.exit(0);

const cfg = loadConfig(root);
const runsDir = join(root, ".harness", "runs");
mkdirSync(runsDir, { recursive: true });
const attemptsFile = join(runsDir, "attempts.json");
const attempts = existsSync(attemptsFile) ? JSON.parse(readFileSync(attemptsFile, "utf8")) : {};

let failure = null;
for (const cmd of [cfg.typecheck, cfg.test].filter(Boolean)) {
  try {
    execSync(cmd, { cwd: root, stdio: "pipe", encoding: "utf8", timeout: 540_000 });
  } catch (err) {
    const tail = `${err.stdout || ""}\n${err.stderr || ""}`.trim().split("\n").slice(-40).join("\n");
    failure = { cmd, tail };
    break;
  }
}

if (!failure) {
  delete attempts[task.path];
  writeFileSync(attemptsFile, JSON.stringify(attempts, null, 2));
  process.exit(0);
}

// Normalize timings and counts so "the same error" compares equal across runs.
const hash = createHash("sha1").update(failure.tail.replace(/\d+(\.\d+)?\s*m?s\b/g, "").replace(/\d+/g, "N")).digest("hex");
const prev = attempts[task.path] || { count: 0, lastHash: null };
const count = prev.count + 1;
const sameTwice = prev.lastHash === hash;
attempts[task.path] = { count, lastHash: hash };
writeFileSync(attemptsFile, JSON.stringify(attempts, null, 2));
writeFileSync(join(runsDir, `${task.path.split("/").pop().replace(/\.md$/, "")}-attempt-${count}.log`), failure.tail);

if (sameTwice || count >= cfg.maxAttempts) {
  const why = sameTwice ? "same failure twice" : `${count} attempts`;
  appendLine(join(root, ".harness", "PROGRESS.md"), `- BLOCKED ${task.path}: ${why} on \`${failure.cmd}\`. See .harness/runs/. Needs a human.`);
  process.stderr.write(`Exit: ${why}. Recorded as BLOCKED in PROGRESS.md. Stop and report what fact you are missing.\n`);
  process.exit(0);
}

process.stderr.write(
  `Not done (attempt ${count}/${cfg.maxAttempts}): \`${failure.cmd}\` fails for ${task.path}. The full suite must be green.\n\n${failure.tail}\n`,
);
process.exit(2);
