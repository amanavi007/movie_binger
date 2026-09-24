import { createSupabaseServer } from "@/lib/supabase/server";
import { registry } from "@/lib/contracts/registry";
import { LibraryActions } from "@/lib/contracts/components";
import type { Recommendation } from "@/lib/contracts/recommend";
import { EmptyState, Marquee, MovieCard, Skeleton } from "@/ui";

export default async function Home() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    // AuthBootstrap signs the visitor in as a guest and refreshes.
    return <div className="flex gap-4 py-10">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-60 w-40" />)}</div>;
  }
  const { data: profile } = await supabase.from("profiles").select("region").eq("id", user.id).maybeSingle();
  let picks: Recommendation[] = [];
  try {
    picks = await registry.recommend({ userIds: [user.id], mood: "chill", region: profile?.region ?? "US", count: 6 });
  } catch (e) {
    console.error("home: recommend failed", e);
  }
  if (picks.length === 0) return <EmptyState title="The projector's warming up" body="We couldn't find picks right now. Try again in a moment." />;

  const [top, ...rest] = picks;
  return (
    <div className="flex flex-col gap-10 py-8">
      <Marquee label="Tonight's pick" title={top.movie.title} subtitle={top.reason} />
      <ul className="flex gap-4 overflow-x-auto pb-2">
        {rest.map((r) => (
          <li key={r.movie.tmdbId}><MovieCard movie={r.movie}><LibraryActions tmdbId={r.movie.tmdbId} /></MovieCard></li>
        ))}
      </ul>
    </div>
  );
}
