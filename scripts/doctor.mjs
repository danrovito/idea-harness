#!/usr/bin/env node
// Harness doctor: audits a project against the harness checklist.
// Usage: node <plugin>/scripts/doctor.mjs [projectRoot] [--run]
// --run also executes the typecheck and test commands to check they work and fail loudly.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { loadConfig, section, sectionLines, runCommand } from "../hooks/lib.mjs";

const args = process.argv.slice(2);
const runChecks = args.includes("--run");
const root = args.find((a) => !a.startsWith("--")) || process.cwd();
const h = (...p) => join(root, ".harness", ...p);
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : null);

const results = [];
const check = (area, ok, detail, fix) => results.push({ area, ok, detail, fix });

// Harness present
const hasConfig = existsSync(h("config.json"));
check("Harness", hasConfig, hasConfig ? "config.json present" : "no .harness/config.json, hooks are off", "Run /lock to create it.");
const cfg = loadConfig(root);

// Contract: spec
const spec = read(h("SPEC.md"));
if (!spec) check("Contract", false, "no SPEC.md", "Run /idea then /lock.");
else {
  check("Contract", /Status:\s*locked/i.test(spec), /Status:\s*locked/i.test(spec) ? "spec is locked" : "spec is not locked", "Resolve blocking questions in /lock.");
  const blocking = sectionLines(spec, "Open questions").filter((l) => /\[blocking\]/i.test(l));
  check("Contract", blocking.length === 0, `${blocking.length} blocking open questions`, "Answer them in /lock.");
  const sc = sectionLines(spec, "Success criteria").filter((l) => /SC-\d+\s*:\s*\S/.test(l));
  check("Contract", sc.length > 0, `${sc.length} success criteria`, "Add numbered, checkable SC-n lines.");
}

// Contract: tasks
const tasksDir = h("tasks");
const taskFiles = existsSync(tasksDir) ? readdirSync(tasksDir).filter((f) => /^\d+.*\.md$/.test(f)) : [];
if (!taskFiles.length) check("Contract", false, "no task contracts", "Run /contract.");
for (const f of taskFiles) {
  const t = readFileSync(join(tasksDir, f), "utf8");
  const missing = [];
  if (!sectionLines(t, "Done when").some((l) => /\[[ xX]\]/.test(l))) missing.push("Done when");
  const allowed = section(t, "Allowed files");
  if (!allowed.length) missing.push("Allowed files");
  if (allowed.some((g) => /^(\*\*|src\/\*\*|\.\/?\*\*)$/.test(g))) missing.push("Allowed files too broad");
  if (!section(t, "Never").length) missing.push("Never");
  if (!section(t, "Tests to write first").length && !/scaffold/.test(f)) missing.push("Tests to write first");
  if (allowed.length > 12) missing.push(`${allowed.length} allowed globs (split the task)`);
  check("Contract", missing.length === 0, `${f}: ${missing.length ? "missing " + missing.join(", ") : "complete"}`, "Fix the task contract.");
}

// Map
const agents = read(join(root, "AGENTS.md"));
check("Map", !!agents, agents ? "AGENTS.md present" : "no AGENTS.md", "Create it from templates/AGENTS.md.");
if (agents) {
  const lines = agents.split("\n").length;
  check("Map", lines <= 80, `AGENTS.md is ${lines} lines`, "Keep it a table of contents; move details next to the code.");
  const broken = [...agents.matchAll(/\|\s*([\w./-]+\.(?:md|ts|json))\s*\|/g)].map((m) => m[1]).filter((p) => !existsSync(join(root, p)));
  check("Map", broken.length === 0, broken.length ? `map points to missing files: ${broken.join(", ")}` : "map links resolve", "Fix or create the linked files.");
}
const claudeMd = read(join(root, "CLAUDE.md"));
check("Map", !!claudeMd && /@AGENTS\.md/.test(claudeMd), claudeMd ? "CLAUDE.md imports AGENTS.md" : "no CLAUDE.md", "Add a CLAUDE.md containing @AGENTS.md.");

// Tools
check("Tools", !!cfg.test && !!cfg.typecheck, `test: ${cfg.test || "-"}, typecheck: ${cfg.typecheck || "-"}`, "Set both in config.json.");
if (runChecks && hasConfig) {
  for (const key of ["typecheck", "test"]) {
    if (!cfg[key]) continue;
    const r = runCommand(cfg[key], root);
    check("Tools", r.ok, `\`${cfg[key]}\` ${r.ok ? "passes" : "fails"}`, "Fix the command or the suite before building.");
  }
}

// State
check("State", existsSync(h("PROGRESS.md")), existsSync(h("PROGRESS.md")) ? "PROGRESS.md present" : "no PROGRESS.md", "Create it from templates/PROGRESS.md.");
const progress = read(h("PROGRESS.md")) || "";
const blockedLines = progress.split("\n").filter((l) => /BLOCKED/.test(l));
check("Exits", blockedLines.length === 0, `${blockedLines.length} blocked tasks`, "Run /retro on each, then /build <id>.");

// Sensors and exits
check("Exits", cfg.maxAttempts > 0 && cfg.maxAttempts <= 5, `maxAttempts ${cfg.maxAttempts}`, "Keep it between 1 and 5.");
check("Exits", cfg.budgetMinutes > 0, `budgetMinutes ${cfg.budgetMinutes}`, "Set a time budget per task.");
const done = taskFiles.filter((f) => /^Status:\s*done/m.test(readFileSync(join(tasksDir, f), "utf8")));
const noProof = done.filter((f) => !existsSync(h("runs", f.replace(/\.md$/, "-red.log"))) || !existsSync(h("runs", f.replace(/\.md$/, "-green.log"))));
check("Sensors", noProof.length === 0, noProof.length ? `done without red/green proof: ${noProof.join(", ")}` : `${done.length} done tasks all have red and green proof`, "Rerun them through /build.");

// Walls
check("Walls", cfg.protected?.length > 0, `${cfg.protected?.length || 0} protected globs`, "Protect env files, migrations, CI.");
for (const cmd of ["git push", "rm -rf"]) check("Walls", cfg.irreversible?.includes(cmd), `"${cmd}" ${cfg.irreversible?.includes(cmd) ? "is" : "is NOT"} blocked`, "Add it to irreversible.");
let branch = "";
try {
  branch = execSync("git rev-parse --abbrev-ref HEAD", { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
} catch {}
check("Walls", !!branch && !["main", "master"].includes(branch), branch ? `on branch ${branch}` : "not a git repo", "Build on a harness/<project> branch.");

// Traces
check("Traces", existsSync(h("traces")) || !done.length, existsSync(h("traces")) ? "traces present" : "no traces yet", "Traces appear once /build runs with the plugin installed.");
const harnessLog = read(h("HARNESS-LOG.md"));
check("Traces", !blockedLines.length || !!harnessLog, harnessLog ? "HARNESS-LOG.md present" : "no HARNESS-LOG.md", "Run /retro after failures.");

// Report
const failed = results.filter((r) => !r.ok);
const byArea = {};
for (const r of results) (byArea[r.area] ||= []).push(r);
console.log(`# Harness doctor: ${results.length - failed.length}/${results.length} checks pass\n`);
for (const [area, rs] of Object.entries(byArea)) {
  console.log(`## ${area}`);
  for (const r of rs) console.log(`- [${r.ok ? "x" : " "}] ${r.detail}${r.ok ? "" : `  -> ${r.fix}`}`);
  console.log("");
}
process.exit(failed.length ? 1 : 0);
