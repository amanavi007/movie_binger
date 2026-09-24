import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";

// Load local Supabase connection details into process.env before the test workers start;
// the workers inherit these values.
export default function setup() {
  let out: string;
  try {
    out = execSync("supabase status -o env", { encoding: "utf8" });
  } catch {
    throw new Error("Local Supabase is not running. Start it with `npm run db:start`.");
  }
  const vars: Record<string, string> = {};
  for (const line of out.split("\n")) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m) vars[m[1]] = m[2];
  }
  process.env.NEXT_PUBLIC_SUPABASE_URL = vars.API_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = vars.ANON_KEY ?? vars.PUBLISHABLE_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = vars.SERVICE_ROLE_KEY ?? vars.SECRET_KEY;
  process.env.SUPABASE_DB_URL = vars.DB_URL;
  process.env.APP_SECRET ??= randomBytes(32).toString("hex");
}
