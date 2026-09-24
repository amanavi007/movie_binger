import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { env } from "@/lib/env";

let client: SupabaseClient<Database> | undefined;

/** Service-role client. Bypasses RLS — only ever use on the server. */
export function createSupabaseAdmin(): SupabaseClient<Database> {
  client ??= createClient<Database>(env.supabaseUrl(), env.serviceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
