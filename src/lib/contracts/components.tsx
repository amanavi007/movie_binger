"use client";
import { useEffect, useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import { Button, useToast } from "@/ui";

/**
 * Cross-feature library actions (spec §7.2). Wave 0 placeholder: watchlist toggle only, writing
 * directly to the database without emitting outbox events. W1-companion's full component
 * (rate / like / watched / watchlist + emitLibraryEvent) is swapped in here during Wave 2.
 */
export function LibraryActions({ tmdbId }: { tmdbId: number }) {
  const supabase = createSupabaseBrowser();
  const { show } = useToast();
  const [saved, setSaved] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.from("watchlist").select("tmdb_id").eq("tmdb_id", tmdbId).maybeSingle()
      .then(({ data }) => setSaved(!!data));
  }, [supabase, tmdbId]);

  async function toggle() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      show({ kind: "error", message: "Still setting up your session — try again in a second." });
      return;
    }
    const { error } = saved
      ? await supabase.from("watchlist").delete().eq("user_id", user.id).eq("tmdb_id", tmdbId)
      : await supabase.from("watchlist").insert({ user_id: user.id, tmdb_id: tmdbId });
    if (error) return show({ kind: "error", message: "Couldn't update your watchlist." });
    setSaved(!saved);
  }

  return (
    <Button onClick={toggle} disabled={saved === null} aria-pressed={!!saved}>
      {saved ? "✓ On watchlist" : "+ Watchlist"}
    </Button>
  );
}
