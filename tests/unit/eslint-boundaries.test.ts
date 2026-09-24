import { existsSync, mkdirSync, rmdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const BOUNDARY_RULES = ["no-restricted-imports", "import/no-restricted-paths"];

/*
 * import/no-restricted-paths only reports imports it can resolve to a file, so the imported modules
 * must exist on disk. Before linting we create the few import targets these cases use (a probe
 * module per feature, plus an index.ts where a case imports a feature root) and remove exactly what
 * we created afterwards. Files that already exist (e.g. a real Wave 1 index.ts) are left alone.
 * The linted files themselves are virtual (lintText), so they don't need to exist.
 */
const PROBE = "__boundary_probe__";
const needed = [
  `src/features/tonight/${PROBE}.ts`,
  `src/features/rooms/${PROBE}.ts`,
  "src/features/rooms/index.ts",
  "src/features/recommender/index.ts",
];
const createdFiles: string[] = [];
const createdDirs: string[] = [];

function ensureDir(dir: string) {
  if (existsSync(dir)) return;
  ensureDir(dirname(dir));
  mkdirSync(dir);
  createdDirs.push(dir);
}

beforeAll(() => {
  for (const rel of needed) {
    const abs = join(repoRoot, rel);
    if (existsSync(abs)) continue;
    ensureDir(dirname(abs));
    writeFileSync(abs, "export const a = 1;\n");
    createdFiles.push(abs);
  }
});

afterAll(() => {
  for (const f of createdFiles) unlinkSync(f);
  for (const d of createdDirs.reverse()) if (readdirSync(d).length === 0) rmdirSync(d);
});

async function lint(code: string, filePath: string) {
  const eslint = new ESLint({ cwd: repoRoot, overrideConfigFile: "eslint.config.mjs" });
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.ruleId !== null && BOUNDARY_RULES.includes(m.ruleId));
}

describe("feature import boundaries (eslint.config.mjs)", () => {
  it("blocks a feature importing another feature", async () => {
    const messages = await lint(
      `import { a } from "@/features/tonight/${PROBE}"; export const b = a;`,
      "src/features/rooms/x.ts",
    );
    expect(messages).toHaveLength(1);
  });

  it("blocks a relative cross-feature import", async () => {
    const messages = await lint(
      `import { a } from "../tonight/${PROBE}"; export const b = a;`,
      "src/features/rooms/x.ts",
    );
    expect(messages).toHaveLength(1);
  });

  it("allows a feature importing its own subpath", async () => {
    const messages = await lint(
      `import { a } from "@/features/rooms/${PROBE}"; export const b = a;`,
      "src/features/rooms/x.ts",
    );
    expect(messages).toHaveLength(0);
  });

  it("allows a feature importing its own root", async () => {
    const messages = await lint(
      'import { a } from "@/features/rooms"; export const b = a;',
      "src/features/rooms/x.ts",
    );
    expect(messages).toHaveLength(0);
  });

  it("blocks a feature's app route importing another feature", async () => {
    const messages = await lint(
      'import { a } from "@/features/recommender"; export const b = a;',
      "src/app/api/rooms/start/route.ts",
    );
    expect(messages).toHaveLength(1);
  });

  it("allows a feature's app route importing its own feature", async () => {
    const messages = await lint(
      `import { a } from "@/features/rooms/${PROBE}"; export const b = a;`,
      "src/app/api/rooms/start/route.ts",
    );
    expect(messages).toHaveLength(0);
  });

  it("blocks shared code importing a feature", async () => {
    const messages = await lint(
      `import { a } from "@/features/rooms/${PROBE}"; export const b = a;`,
      "src/lib/x.ts",
    );
    expect(messages).toHaveLength(1);
  });

  it("lets the contracts registry import a feature (Wave 2 swap point)", async () => {
    const code = 'import { a } from "@/features/recommender"; export const b = a;';
    expect(await lint(code, "src/lib/contracts/registry.ts")).toHaveLength(0);
    expect(await lint(code, "src/lib/x.ts")).toHaveLength(1);
  });
});
