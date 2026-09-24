import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

async function lint(code: string, filePath: string) {
  const eslint = new ESLint({ cwd: repoRoot, overrideConfigFile: "eslint.config.mjs" });
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.ruleId === "no-restricted-imports");
}

describe("feature import boundaries (eslint.config.mjs)", () => {
  it("blocks a feature importing another feature", async () => {
    const messages = await lint(
      'import { a } from "@/features/tonight/x"; export const b = a;',
      "src/features/rooms/x.ts",
    );
    expect(messages).toHaveLength(1);
  });

  it("allows a feature importing its own subpath", async () => {
    const messages = await lint(
      'import { a } from "@/features/rooms/y"; export const b = a;',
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

  it("blocks shared code importing a feature", async () => {
    const messages = await lint(
      'import { a } from "@/features/rooms/y"; export const b = a;',
      "src/lib/x.ts",
    );
    expect(messages).toHaveLength(1);
  });
});
