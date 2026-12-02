// Tests for the harness hooks and scripts. Run with: node --test tests/*.test.mjs
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const HOOKS = join(ROOT, "hooks");
const SCRIPTS = join(ROOT, "scripts");
let dir;

function run(hook, payload) {
  const r = spawnSync("node", [join(HOOKS, hook)], {
    input: JSON.stringify({ cwd: dir, ...payload }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: "" },
  });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}
function script(name, ...args) {
  const r = spawnSync("node", [join(SCRIPTS, name), ...args], { encoding: "utf8" });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}
const edit = (file, extra = {}) => run("scope-guard.mjs", { tool_input: { file_path: file, ...extra } }).code;
const bash = (command) => run("bash-guard.mjs", { tool_input: { command } }).code;
const h = (...p) => join(dir, ".harness", ...p);

function setTask(phase) {
  writeFileSync(h("current-task"), `.harness/tasks/001-x.md\nphase: ${phase}\n`);
}
function setConfig(cfg) {
  writeFileSync(h("config.json"), JSON.stringify({ test: "true", typecheck: "true", maxAttempts: 3, budgetMinutes: 45, ...cfg }));
}
function setState(state) {
  mkdirSync(h("runs"), { recursive: true });
  writeFileSync(h("runs", "state.json"), JSON.stringify(state));
}
function touch(rel, content = "x") {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), content);
}

const TASK = [
  "# 001", "Covers: SC-1", "Status: todo",
  "## Done when", "- [ ] rejects amounts under 1",
  "## Allowed files", "- src/donate/**", "- `src/donate/a.test.ts`", "- src/old.test.ts",
  "## Never", "- src/donate/legacy/**",
  "## Tests to write first", "- `src/donate/a.test.ts`",
  "## Tests that may change", "- src/old.test.ts",
].join("\n");

beforeEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = mkdtempSync(join(tmpdir(), "harness-"));
  mkdirSync(h("tasks"), { recursive: true });
  writeFileSync(h("tasks", "001-x.md"), TASK);
  setConfig({});
});

// Basics

test("non-harness projects are untouched", () => {
  rmSync(h("config.json"));
  assert.equal(edit(".env"), 0);
  assert.equal(bash("git push"), 0);
});

test("protected paths are blocked even without a task", () => {
  assert.equal(edit(".env.local"), 2);
  assert.equal(edit("db/migrations/001.sql"), 2);
  assert.equal(edit("src/other.ts"), 0);
});

test("hook-owned evidence cannot be edited or written from the shell", () => {
  assert.equal(edit(".harness/runs/001-x-green.log"), 2);
  assert.equal(edit(".harness/traces/001-x.jsonl"), 2);
  assert.equal(bash("echo ok > .harness/runs/001-x-green.log"), 2);
  assert.equal(bash("cp a.log .harness/runs/001-x-green.log"), 2);
  assert.equal(bash("cat .harness/runs/001-x-red.log"), 0);
});

// Scope and phases

test("red phase allows only test files in scope", () => {
  setTask("red");
  assert.equal(edit("src/donate/a.test.ts"), 0);
  assert.equal(edit("src/donate/a.ts"), 2);
  assert.equal(edit(".harness/PROGRESS.md"), 0);
});

test("green phase allows scope, blocks Never and out-of-scope", () => {
  setTask("green");
  assert.equal(edit("src/donate/a.ts"), 0);
  assert.equal(edit(join(dir, "src/donate/b.ts")), 0);
  assert.equal(edit("src/donate/legacy/x.ts"), 2);
  assert.equal(edit("src/other.ts"), 2);
  assert.equal(edit("../outside.ts"), 2);
});

test("green phase freezes existing tests, except Tests that may change", () => {
  touch("src/donate/a.test.ts");
  touch("src/old.test.ts");
  setTask("green");
  assert.equal(edit("src/donate/a.test.ts"), 2);
  assert.equal(edit("src/old.test.ts"), 0);
  assert.equal(edit("src/donate/new.test.ts"), 0);
});

test("an empty current-task means no task is in progress", () => {
  writeFileSync(h("current-task"), "");
  assert.equal(edit("src/other.ts"), 0);
});

// Evidence-backed checkboxes

test("ticking a Done when box requires existing evidence", () => {
  const file = ".harness/tasks/001-x.md";
  const tick = (to) => edit(file, { old_string: "- [ ] rejects amounts under 1", new_string: to });
  assert.equal(tick("- [x] rejects amounts under 1"), 2);
  assert.equal(tick("- [x] rejects amounts under 1 (evidence: .harness/runs/001-x-green.log#rejects)"), 2);
  assert.equal(tick("- [x] rejects amounts under 1 (evidence: src/donate/a.test.ts)"), 2);
  touch(".harness/runs/001-x-green.log");
  assert.equal(tick("- [x] rejects amounts under 1 (evidence: .harness/runs/001-x-green.log#rejects)"), 0);
  assert.equal(edit(file, { content: TASK.replace("- [ ]", "- [x]") }), 2);
  assert.equal(edit(file, { content: TASK }), 0);
});

// Commands

test("irreversible commands are always blocked", () => {
  assert.equal(bash("git push origin main"), 2);
  assert.equal(bash("rm -rf dist"), 2);
  assert.equal(bash("python3 x.py"), 0);
});

test("during a task only allow-listed commands run", () => {
  setTask("green");
  assert.equal(bash("pnpm vitest run"), 0);
  assert.equal(bash("git status && git diff"), 0);
  assert.equal(bash("pnpm vitest run 2>&1 | tail -20"), 0);
  assert.equal(bash("python3 x.py"), 2);
  assert.equal(bash("echo hi > src/x.ts"), 2);
  assert.equal(bash("cat $(ls)"), 2);
  assert.equal(bash("pnpm add lodash"), 2);
});

// Budgets

test("over budget, edits and non-read-only commands are blocked", () => {
  setTask("green");
  setState({ ".harness/tasks/001-x.md": { startedAt: new Date(Date.now() - 60 * 60000).toISOString() } });
  assert.equal(edit("src/donate/a.ts"), 2);
  assert.equal(edit(".harness/PROGRESS.md"), 0);
  assert.equal(bash("pnpm vitest run"), 2);
  assert.equal(bash("git diff"), 0);
});

test("over budget, tests-green marks the task BLOCKED", () => {
  setTask("green");
  setState({ ".harness/tasks/001-x.md": { startedAt: new Date(Date.now() - 60 * 60000).toISOString() } });
  assert.equal(run("tests-green.mjs", {}).code, 0);
  assert.match(readFileSync(h("PROGRESS.md"), "utf8"), /BLOCKED .*budget/);
});

test("budgetMinutes 0 disables the budget", () => {
  setConfig({ budgetMinutes: 0 });
  setTask("green");
  setState({ ".harness/tasks/001-x.md": { startedAt: "2000-01-01T00:00:00Z" } });
  assert.equal(edit("src/donate/a.ts"), 0);
});

test("trace starts the task clock and logs calls", () => {
  setTask("green");
  run("trace.mjs", { tool_name: "Bash", tool_input: { command: "pnpm vitest run" } });
  const state = JSON.parse(readFileSync(h("runs", "state.json"), "utf8"));
  assert.ok(state[".harness/tasks/001-x.md"].startedAt);
  assert.equal(JSON.parse(readFileSync(h("traces", "001-x.jsonl"), "utf8").trim()).tool, "Bash");
});

// Sensors and exits

test("red phase: a failing suite writes the red log and lets the agent stop", () => {
  setConfig({ test: "node -e \"console.log('1 failed');process.exit(1)\"" });
  setTask("red");
  assert.equal(run("tests-green.mjs", {}).code, 0);
  assert.match(readFileSync(h("runs", "001-x-red.log"), "utf8"), /1 failed/);
});

test("red phase: a passing suite blocks, then exits when it never goes red", () => {
  setTask("red");
  assert.equal(run("tests-green.mjs", {}).code, 2);
  assert.equal(existsSync(h("runs", "001-x-red.log")), false);
  assert.equal(run("tests-green.mjs", {}).code, 0);
  assert.match(readFileSync(h("PROGRESS.md"), "utf8"), /BLOCKED .*never went red/);
});

test("green phase: a passing suite writes the green log", () => {
  setConfig({ test: "node -e \"console.log('5 passed')\"" });
  setTask("green");
  assert.equal(run("tests-green.mjs", {}).code, 0);
  assert.match(readFileSync(h("runs", "001-x-green.log"), "utf8"), /5 passed/);
});

test("green phase: blocks on red, then exits on the same failure twice", () => {
  setConfig({ test: "node -e \"process.exit(1)\"", maxAttempts: 5 });
  setTask("green");
  assert.equal(run("tests-green.mjs", {}).code, 2);
  assert.equal(run("tests-green.mjs", {}).code, 0);
  assert.match(readFileSync(h("PROGRESS.md"), "utf8"), /BLOCKED .*same failure twice/);
  assert.equal(existsSync(h("runs", "001-x-green.log")), false);
});

test("session-context injects progress, the current task and its budget", () => {
  writeFileSync(h("PROGRESS.md"), "# Progress\n- done 000");
  setTask("green");
  const out = run("session-context.mjs", {}).stdout;
  assert.match(out, /done 000/);
  assert.match(out, /001-x\.md \(phase: green, 0 of 45 budget minutes used\)/);
});

// Scripts

test("reset-task clears state for a blocked task", () => {
  setState({ ".harness/tasks/001-x.md": { startedAt: "2000-01-01T00:00:00Z", green: { count: 3 } } });
  assert.equal(script("reset-task.mjs", "001", dir).code, 0);
  assert.deepEqual(JSON.parse(readFileSync(h("runs", "state.json"), "utf8")), {});
  setTask("green");
  assert.equal(script("reset-task.mjs", "001", dir).code, 2);
});

test("matrix traces SCs to proof and reports gaps", () => {
  writeFileSync(h("SPEC.md"), "# Spec\nStatus: locked\n## Success criteria\n- SC-1: donor gives $25\n- SC-2: receipt emailed\n");
  let r = script("matrix.mjs", dir);
  assert.equal(r.code, 1);
  let trace = readFileSync(h("TRACE.md"), "utf8");
  assert.match(trace, /SC-2 has no task/);
  assert.match(trace, /task 001 has no red proof/);
  touch(".harness/runs/001-x-red.log");
  touch(".harness/runs/001-x-green.log");
  touch(".harness/qa/SC-1.png");
  r = script("matrix.mjs", dir);
  trace = readFileSync(h("TRACE.md"), "utf8");
  assert.match(trace, /\| SC-1 \|.*PROVEN \|/);
  assert.match(r.stdout, /1\/2 success criteria proven/);
});

test("doctor reports gaps and a score", () => {
  writeFileSync(h("SPEC.md"), "# Spec\nStatus: draft\n## Success criteria\n- SC-1: donor gives $25\n## Open questions\n- [blocking] which processor\n");
  const r = script("doctor.mjs", dir);
  assert.equal(r.code, 1);
  assert.match(r.stdout, /Harness doctor: \d+\/\d+ checks pass/);
  assert.match(r.stdout, /spec is not locked/);
  assert.match(r.stdout, /1 blocking open questions/);
  assert.match(r.stdout, /no AGENTS\.md/);
});
