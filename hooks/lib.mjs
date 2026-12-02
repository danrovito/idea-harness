import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";

export function readStdinJson() {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

export function projectRoot(input) {
  return process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
}

/** True when this project uses the harness at all. Hooks are no-ops elsewhere. */
export function isHarnessProject(root) {
  return existsSync(join(root, ".harness", "config.json"));
}

/**
 * .harness/current-task holds:
 *   line 1: task path, e.g. .harness/tasks/004-amount-picker.md
 *   line 2: phase: red | green
 * An empty or missing file means no task is in progress.
 */
export function currentTask(root) {
  const marker = join(root, ".harness", "current-task");
  if (!existsSync(marker)) return null;
  const lines = readFileSync(marker, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines[0]) return null;
  const phase = (lines.find((l) => /^phase:/i.test(l)) || "phase: green").split(":")[1].trim().toLowerCase();
  return { path: lines[0], phase, slug: lines[0].split("/").pop().replace(/\.md$/, "") };
}

const DEFAULTS = {
  test: "pnpm vitest run",
  typecheck: "pnpm tsc --noEmit",
  lint: "pnpm eslint .",
  alwaysAllowed: [".harness/**"],
  protected: [".env*", "**/.env*", ".github/**", "**/migrations/**", "pnpm-lock.yaml"],
  testFileGlobs: ["**/*.test.ts", "**/*.test.tsx", "**/*.spec.ts", "**/*.spec.tsx", "tests/**", "e2e/**"],
  allowedCommands: [
    "pnpm vitest", "pnpm tsc", "pnpm eslint", "pnpm prettier", "pnpm playwright", "pnpm test", "pnpm lint",
    "pnpm typecheck", "pnpm build", "pnpm exec", "npx vitest", "npx tsc", "npx eslint", "npx playwright",
    "node", "git status", "git diff", "git log", "git show", "git add", "git commit", "git restore",
    "ls", "cat", "head", "tail", "grep", "rg", "find", "wc", "pwd", "echo", "mkdir", "true",
  ],
  irreversible: [
    "git push", "git reset --hard", "git clean", "rm -rf", "pnpm publish", "npm publish",
    "wrangler deploy", "wrangler d1 migrations apply", "vercel", "drizzle-kit push", "prisma migrate deploy",
    "curl", "wget", "ssh", "scp",
  ],
  maxAttempts: 3,
  budgetMinutes: 45,
};

/** Paths only hooks may write. Agents cannot forge evidence or traces. */
export const HOOK_OWNED = [".harness/runs/**", ".harness/traces/**"];

export function loadConfig(root) {
  const p = join(root, ".harness", "config.json");
  if (!existsSync(p)) return { ...DEFAULTS };
  try {
    return { ...DEFAULTS, ...JSON.parse(readFileSync(p, "utf8")) };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Reads the bullet entries under a "## <name>" heading. Backticked paths are unwrapped. */
export function section(text, name) {
  const out = [];
  let inSection = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^##\s+/.test(line)) {
      inSection = new RegExp(`^##\\s+${name}\\s*$`, "i").test(line);
      continue;
    }
    if (!inSection) continue;
    const m = line.match(/^\s*[-*]\s+`?([^`\s]+)`?/);
    if (m) out.push(m[1]);
  }
  return out;
}

/** Raw lines under a "## <name>" heading. */
export function sectionLines(text, name) {
  const out = [];
  let inSection = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^##\s+/.test(line)) {
      inSection = new RegExp(`^##\\s+${name}\\s*$`, "i").test(line);
      continue;
    }
    if (inSection) out.push(line);
  }
  return out;
}

/** Minimal glob: ** across folders, * within a segment, ? one char. */
export function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        i++;
        if (glob[i + 1] === "/") {
          i++;
          re += "(?:.*/)?";
        } else {
          re += ".*";
        }
      } else {
        re += "[^/]*";
      }
    } else if (c === "?") {
      re += "[^/]";
    } else if ("\\^$+.()|{}[]".includes(c)) {
      re += "\\" + c;
    } else {
      re += c;
    }
  }
  return new RegExp("^" + re + "$");
}

export function matchesAny(relPath, globs) {
  return globs.some((g) => globToRegExp(g.replace(/^\.\//, "")).test(relPath));
}

export function appendLine(file, line) {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, line.endsWith("\n") ? line : line + "\n");
}

/** Per-task run state: start time and attempt counters per phase. Hook-owned. */
export function loadState(root) {
  const p = join(root, ".harness", "runs", "state.json");
  try {
    return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {};
  } catch {
    return {};
  }
}

export function saveState(root, state) {
  const dir = join(root, ".harness", "runs");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "state.json"), JSON.stringify(state, null, 2));
}

export function markStarted(root, task) {
  const state = loadState(root);
  if (!state[task.path]?.startedAt) {
    state[task.path] = { ...(state[task.path] || {}), startedAt: new Date().toISOString() };
    saveState(root, state);
  }
}

/** Minutes spent on the task so far, or 0 if not started. */
export function minutesSpent(root, task) {
  const started = loadState(root)[task.path]?.startedAt;
  return started ? (Date.now() - Date.parse(started)) / 60000 : 0;
}

export function overBudget(root, task, cfg) {
  return cfg.budgetMinutes > 0 && minutesSpent(root, task) > cfg.budgetMinutes;
}

/** Runs a shell command, returning { ok, output } with stdout and stderr combined. */
export function runCommand(cmd, cwd) {
  const r = spawnSync(cmd, { cwd, shell: true, encoding: "utf8", timeout: 540_000, maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, output: `${r.stdout || ""}${r.stderr ? "\n" + r.stderr : ""}`.trim() };
}

export function tail(text, n) {
  return text.split("\n").slice(-n).join("\n");
}
