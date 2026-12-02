import { readFileSync, existsSync, mkdirSync, appendFileSync } from "node:fs";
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
 * Returns { path, phase } or null when no task is in progress.
 */
export function currentTask(root) {
  const marker = join(root, ".harness", "current-task");
  if (!existsSync(marker)) return null;
  const lines = readFileSync(marker, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines[0]) return null;
  const phase = (lines.find((l) => /^phase:/i.test(l)) || "phase: green").split(":")[1].trim().toLowerCase();
  return { path: lines[0], phase };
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
};

export function loadConfig(root) {
  const p = join(root, ".harness", "config.json");
  if (!existsSync(p)) return { ...DEFAULTS };
  try {
    return { ...DEFAULTS, ...JSON.parse(readFileSync(p, "utf8")) };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Reads the bullet globs under a "## <name>" heading in a task file. */
export function section(taskText, name) {
  const out = [];
  let inSection = false;
  for (const line of taskText.split(/\r?\n/)) {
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
