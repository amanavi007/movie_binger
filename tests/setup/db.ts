import { beforeAll } from "vitest";

beforeAll(() => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error("db-global setup did not run");
});
