#!/usr/bin/env node
// Traceability matrix: success criteria -> tasks -> tests -> evidence.
// Usage: node <plugin>/scripts/matrix.mjs [projectRoot]
// Writes .harness/TRACE.md and exits 1 if any success criterion is not fully proven.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { section, sectionLines } from "../hooks/lib.mjs";

const root = process.argv[2] || process.cwd();
const h = (...p) => join(root, ".harness", ...p);

if (!existsSync(h("SPEC.md"))) {
  console.error("No .harness/SPEC.md found.");
  process.exit(2);
}

const spec = readFileSync(h("SPEC.md"), "utf8");
const criteria = sectionLines(spec, "Success criteria")
  .map((l) => l.match(/^\s*[-*]\s+(SC-\d+)\s*:?\s*(.*)$/))
  .filter(Boolean)
  .map((m) => ({ id: m[1], text: m[2].trim() }));

const tasksDir = h("tasks");
const tasks = existsSync(tasksDir)
  ? readdirSync(tasksDir)
      .filter((f) => /^\d+.*\.md$/.test(f))
      .sort()
      .map((f) => {
        const text = readFileSync(join(tasksDir, f), "utf8");
        const slug = f.replace(/\.md$/, "");
        const covers = (text.match(/^Covers:\s*(.*)$/m)?.[1] || "").match(/SC-\d+/g) || [];
        const status = (text.match(/^Status:\s*(\S+)/m)?.[1] || "todo").toLowerCase();
        const tests = section(text, "Tests to write first");
        const ticked = sectionLines(text, "Done when").filter((l) => /^\s*[-*]\s+\[[xX]\]/.test(l)).length;
        const total = sectionLines(text, "Done when").filter((l) => /^\s*[-*]\s+\[[ xX]\]/.test(l)).length;
        return {
          id: slug.split("-")[0],
          slug,
          covers,
          status,
          tests,
          red: existsSync(h("runs", `${slug}-red.log`)),
          green: existsSync(h("runs", `${slug}-green.log`)),
          boxes: `${ticked}/${total}`,
        };
      })
  : [];

const yes = (b) => (b ? "yes" : "**no**");
const rows = [];
const gaps = [];

for (const sc of criteria) {
  const mine = tasks.filter((t) => t.covers.includes(sc.id));
  const qa = existsSync(h("qa", `${sc.id}.png`));
  const proven = mine.length > 0 && mine.every((t) => t.red && t.green) && qa;
  if (!mine.length) gaps.push(`${sc.id} has no task`);
  for (const t of mine) {
    if (!t.red) gaps.push(`${sc.id}: task ${t.id} has no red proof`);
    if (!t.green) gaps.push(`${sc.id}: task ${t.id} has no green proof`);
  }
  if (!qa) gaps.push(`${sc.id} has no QA capture (.harness/qa/${sc.id}.png)`);
  rows.push(
    `| ${sc.id} | ${sc.text.replace(/\|/g, "/")} | ${mine.map((t) => t.id).join(", ") || "-"} | ` +
      `${mine.flatMap((t) => t.tests).map((x) => "`" + x + "`").join("<br>") || "-"} | ` +
      `${mine.map((t) => `${t.id}: red ${yes(t.red)}, green ${yes(t.green)}`).join("<br>") || "-"} | ${yes(qa)} | ${proven ? "PROVEN" : "**OPEN**"} |`,
  );
}

const orphans = tasks.filter((t) => !t.covers.length && !/scaffold/.test(t.slug));
const out = [
  "# Traceability",
  "",
  `Generated ${new Date().toISOString()} by scripts/matrix.mjs. Do not edit by hand.`,
  "",
  "| SC | Criterion | Tasks | Tests | Proof | QA | Status |",
  "|---|---|---|---|---|---|---|",
  ...rows,
  "",
  "## Tasks",
  "",
  "| Task | Status | Covers | Done when ticked | Red | Green |",
  "|---|---|---|---|---|---|",
  ...tasks.map((t) => `| ${t.slug} | ${t.status} | ${t.covers.join(", ") || "-"} | ${t.boxes} | ${yes(t.red)} | ${yes(t.green)} |`),
  "",
  "## Gaps",
  "",
  ...(gaps.length ? gaps.map((g) => `- ${g}`) : ["- none"]),
  ...(orphans.length ? ["", "## Tasks that cover no success criterion", "", ...orphans.map((t) => `- ${t.slug}`)] : []),
  "",
];
writeFileSync(h("TRACE.md"), out.join("\n"));

const proven = rows.filter((r) => r.endsWith("PROVEN |")).length;
console.log(`TRACE.md written: ${proven}/${criteria.length} success criteria proven, ${gaps.length} gaps.`);
process.exit(gaps.length ? 1 : 0);
