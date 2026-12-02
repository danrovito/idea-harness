// Tests for the harness hooks. Run with: node --test tests/
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HOOKS = join(dirname(fileURLToPath(import.meta.url)), "..", "hooks");
let dir;

function run(hook, payload) {
  const r = spawnSync("node", [join(HOOKS, hook)], {
    input: JSON.stringify({ cwd: dir, ...payload }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: "" },
  });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}
const edit = (file) => run("scope-guard.mjs", { tool_input: { file_path: file } }).code;
const bash = (command) => run("bash-guard.mjs", { tool_input: { command } }).code;

function setTask(phase) {
  writeFileSync(join(dir, ".harness", "current-task"), `.harness/tasks/001-x.md\nphase: ${phase}\n`);
}
function setConfig(cfg) {
  writeFileSync(join(dir, ".harness", "config.json"), JSON.stringify(cfg));
}

beforeEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = mkdtempSync(join(tmpdir(), "harness-"));
  mkdirSync(join(dir, ".harness", "tasks"), { recursive: true });
  writeFileSync(
    join(dir, ".harness", "tasks", "001-x.md"),
    ["# 001", "## Allowed files", "- src/donate/**", "- `src/donate/a.test.ts`", "## Never", "- src/donate/legacy/**", "## Tests to write first", "- x"].join("\n"),
  );
  setConfig({ test: "true", typecheck: "true", maxAttempts: 3 });
});

test("non-harness projects are untouched", () => {
  rmSync(join(dir, ".harness", "config.json"));
  assert.equal(edit(".env"), 0);
  assert.equal(bash("git push"), 0);
});

test("protected paths are blocked even without a task", () => {
  assert.equal(edit(".env.local"), 2);
  assert.equal(edit("db/migrations/001.sql"), 2);
  assert.equal(edit("src/other.ts"), 0);
});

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

test("tests-green passes on a green suite", () => {
  setTask("green");
  assert.equal(run("tests-green.mjs", {}).code, 0);
});

test("tests-green ignores the red phase", () => {
  setConfig({ test: "false", typecheck: "true" });
  setTask("red");
  assert.equal(run("tests-green.mjs", {}).code, 0);
});

test("tests-green blocks on red, then exits on the same failure twice", () => {
  setConfig({ test: "node -e \"process.exit(1)\"", typecheck: "true", maxAttempts: 5 });
  setTask("green");
  assert.equal(run("tests-green.mjs", {}).code, 2);
  assert.equal(run("tests-green.mjs", {}).code, 0);
  assert.match(readFileSync(join(dir, ".harness", "PROGRESS.md"), "utf8"), /BLOCKED .*same failure twice/);
});

test("session-context injects progress and the current task", () => {
  writeFileSync(join(dir, ".harness", "PROGRESS.md"), "# Progress\n- done 000");
  setTask("green");
  const out = run("session-context.mjs", {}).stdout;
  assert.match(out, /done 000/);
  assert.match(out, /001-x\.md \(phase: green\)/);
});

test("trace logs tool calls during a task", () => {
  setTask("green");
  run("trace.mjs", { tool_name: "Bash", tool_input: { command: "pnpm vitest run" } });
  const file = join(dir, ".harness", "traces", "001-x.jsonl");
  assert.ok(existsSync(file));
  assert.equal(JSON.parse(readFileSync(file, "utf8").trim()).tool, "Bash");
});
