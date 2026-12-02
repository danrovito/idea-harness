// PostToolUse: append a one-line trace per tool call during a task, so /retro can explain failures.
import { join } from "node:path";
import { readStdinJson, projectRoot, isHarnessProject, currentTask, appendLine } from "./lib.mjs";

const input = readStdinJson();
const root = projectRoot(input);
if (!isHarnessProject(root)) process.exit(0);
const task = currentTask(root);
if (!task) process.exit(0);

const ti = input.tool_input || {};
const target = ti.file_path || ti.notebook_path || (ti.command ? String(ti.command).slice(0, 200) : undefined);
const res = input.tool_response || {};
const entry = {
  ts: new Date().toISOString(),
  task: task.path,
  phase: task.phase,
  agent: input.agent_type || input.agent_id || "main",
  tool: input.tool_name,
  target,
  exit: res.exit_code ?? res.exitCode ?? undefined,
  interrupted: res.interrupted || undefined,
};
const slug = task.path.split("/").pop().replace(/\.md$/, "");
appendLine(join(root, ".harness", "traces", `${slug}.jsonl`), JSON.stringify(entry));
process.exit(0);
