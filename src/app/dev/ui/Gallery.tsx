"use client";
import { useState } from "react";
import type { Movie } from "@/lib/contracts/movies";
import { Button, Chip, EmptyState, Marquee, MovieCard, ProviderList, Sheet, Skeleton, StarRating, useToast } from "@/ui";

const demo: Movie = {
  tmdbId: 329865, title: "Arrival", year: 2016, runtime: 116, genres: ["Drama", "Science Fiction"], keywords: [], directors: ["Denis Villeneuve"],
  topCast: [], rtScore: "94%", providers: [{ name: "Paramount+", logoPath: "/h5DcR0J2EESLitnhR8xLG1QymTE.jpg", type: "stream" }],
};

export function Gallery() {
  const [rating, setRating] = useState<number | null>(3.5);
  const [liked, setLiked] = useState(false);
  const [mood, setMood] = useState("chill");
  const [sheet, setSheet] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const { show } = useToast();

  return (
    <div className="px-safe mx-auto flex max-w-3xl flex-col gap-10 py-10">
      <h1 className="font-display text-4xl">UI gallery</h1>
      <section className="flex flex-wrap gap-3">
        <Button variant="primary">Primary</Button>
        <Button>Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button onClick={() => show({ kind: "success", message: "Saved to watchlist" })}>Toast</Button>
        <Button onClick={() => setSheet(true)}>Open sheet</Button>
      </section>
      <section className="flex flex-wrap gap-2">
        {["chill", "intense", "funny", "emotional", "surprise"].map((m) => (
          <Chip key={m} selected={mood === m} onClick={() => setMood(m)}>{m}</Chip>
        ))}
      </section>
      <StarRating value={rating} onChange={setRating} liked={liked} onLikedChange={setLiked} label="Demo rating" />
      <section className="flex gap-6">
        <MovieCard movie={demo}><ProviderList providers={demo.providers} /></MovieCard>
        <div className="flex flex-col gap-2"><Skeleton className="h-60 w-40" /><Skeleton className="h-4 w-32" /></div>
      </section>
      <Marquee label="Tonight's pick" title={celebrate ? "It's a match" : "Arrival"} subtitle="slow-burn, cerebral, hopeful" celebrate={celebrate} key={String(celebrate)}>
        <Button variant="primary" onClick={() => setCelebrate((c) => !c)}>Toggle celebrate</Button>
      </Marquee>
      <EmptyState title="Your watchlist is empty" body="Save films from Tonight to see them here." />
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Trailer">
        <p className="text-paper/70">Sheet content.</p>
      </Sheet>
    </div>
  );
}
