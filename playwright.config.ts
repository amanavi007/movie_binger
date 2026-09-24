import { defineConfig, devices } from "@playwright/test";
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";

function supabaseEnv(): Record<string, string> {
  const out = execSync("supabase status -o env", { encoding: "utf8" });
  const v: Record<string, string> = {};
  for (const line of out.split("\n")) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m) v[m[1]] = m[2];
  }
  return {
    NEXT_PUBLIC_SUPABASE_URL: v.API_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: v.ANON_KEY ?? v.PUBLISHABLE_KEY,
    SUPABASE_SERVICE_ROLE_KEY: v.SERVICE_ROLE_KEY ?? v.SECRET_KEY,
  };
}

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "pixel", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    { command: "npm run fake-tmdb", port: 4010, reuseExistingServer: !process.env.CI },
    {
      command: `npm run build && npx next start -p ${PORT}`,
      port: PORT,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
      env: {
        ...supabaseEnv(),
        TMDB_API_KEY: "e2e",
        TMDB_BASE_URL: "http://localhost:4010/3",
        OMDB_API_KEY: "",
        APP_SECRET: process.env.APP_SECRET ?? randomBytes(32).toString("hex"),
      },
    },
  ],
});
