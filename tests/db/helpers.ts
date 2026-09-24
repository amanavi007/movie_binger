import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Client as PgClient } from "pg";
import type { Database } from "@/lib/supabase/database.types";

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const service = () => process.env.SUPABASE_SERVICE_ROLE_KEY!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

export type TestUser = { id: string; client: SupabaseClient<Database> };

export const admin = () => createClient<Database>(url(), service(), opts);

export async function newUser(): Promise<TestUser> {
  const email = `u-${crypto.randomUUID()}@test.local`;
  const password = "password-123!";
  const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = createClient<Database>(url(), anon(), opts);
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}

export async function newGuest(): Promise<TestUser> {
  const client = createClient<Database>(url(), anon(), opts);
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  return { id: data.user!.id, client };
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const pg = new PgClient({ connectionString: process.env.SUPABASE_DB_URL });
  await pg.connect();
  try {
    const res = await pg.query(text, params);
    return res.rows as T[];
  } finally {
    await pg.end();
  }
}
