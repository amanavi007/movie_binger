import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { outboxRowsFor, type EmitLibraryEvent } from "../events";
import type { SyncProviderId } from "../sync";

export function createEmitLibraryEvent({ db }: { db: SupabaseClient<Database> }): EmitLibraryEvent {
  return async (e, source) => {
    const { data, error } = await db
      .from("connections").select("provider")
      .eq("user_id", e.userId).eq("status", "active").in("provider", ["trakt", "simkl"]);
    if (error) throw error;
    const rows = outboxRowsFor(e, source, data.map((c) => c.provider as SyncProviderId));
    if (rows.length === 0) return;
    const ins = await db.from("sync_outbox").insert(rows);
    if (ins.error) throw ins.error;
  };
}
