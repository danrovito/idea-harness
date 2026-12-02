// PreToolUse (Bash): narrow tools and block irreversible actions.
// Always in harness projects: irreversible commands need a human.
// During a task: only allow-listed commands, no file writes via the shell.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { readStdinJson, projectRoot, isHarnessProject, currentTask, loadConfig, section, matchesAny } from "./lib.mjs";

const input = readStdinJson();
const root = projectRoot(input);
if (!isHarnessProject(root)) process.exit(0);

const command = String(input.tool_input?.command || "").trim();
if (!command) process.exit(0);
const cfg = loadConfig(root);

function block(msg) {
  process.stderr.write(`Bash guard: ${msg}\nStop and report what you were trying to do. A human decides.\n`);
  process.exit(2);
}

const segments = command
  .split(/&&|\|\||;|\||\n/)
  .map((s) => s.trim().replace(/^(?:[A-Z_][A-Z0-9_]*=\S*\s+)+/, ""))
  .filter(Boolean);

const startsWith = (seg, prefix) => seg === prefix || seg.startsWith(prefix + " ");

for (const seg of segments) {
  const hit = cfg.irreversible.find((p) => startsWith(seg, p) || seg.includes(" " + p + " "));
  if (hit) block(`"${hit}" is irreversible or leaves the sandbox.`);
}

const task = currentTask(root);
if (!task) process.exit(0);

if (/\$\(|`/.test(command)) block("command substitution is not allowed during a task. Run the steps separately.");

for (const seg of segments) {
  if (!cfg.allowedCommands.some((p) => startsWith(seg, p))) {
    block(`"${seg.split(" ").slice(0, 3).join(" ")}" is not on the allow-list (config.json "allowedCommands").`);
  }
  const redirect = seg.match(/(?:^|[^0-9&])>>?\s*([^\s&]+)/);
  if (redirect && redirect[1] !== "/dev/null") block("writing files from the shell is not allowed. Use Edit or Write so scope rules apply.");
  if (/^(?:tee|sed -i|perl -i|mv|cp|rm)\b/.test(seg)) block("file changes from the shell are not allowed. Use Edit or Write.");
}

// Adding or removing dependencies changes package.json and the lockfile.
if (segments.some((s) => /^(?:pnpm|npm|yarn)\s+(?:add|remove|install|i|uninstall)\b/.test(s))) {
  const taskFile = join(root, task.path);
  const allowed = existsSync(taskFile) ? section(readFileSync(taskFile, "utf8"), "Allowed files") : [];
  if (!matchesAny("package.json", allowed)) block("dependency changes are not in this task's scope (package.json is not in Allowed files).");
}
process.exit(0);
