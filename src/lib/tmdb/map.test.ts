import { describe, expect, it } from "vitest";
import { detailsToRow } from "./map";
import type { TmdbDetails } from "./types";

const details: TmdbDetails = {
  id: 329865, title: "Arrival", release_date: "2016-11-10", runtime: 116, overview: "Linguist.",
  poster_path: "/p.jpg", backdrop_path: "/b.jpg",
  genres: [{ id: 18, name: "Drama" }, { id: 878, name: "Science Fiction" }],
  videos: { results: [
    { key: "teaser", site: "YouTube", type: "Teaser" },
    { key: "tr1", site: "YouTube", type: "Trailer", official: true },
  ] },
  "watch/providers": { results: {
    US: { flatrate: [{ provider_name: "Paramount+", logo_path: "/pp.png" }], rent: [{ provider_name: "Apple TV", logo_path: "/a.png" }] },
    GB: { buy: [{ provider_name: "Sky", logo_path: "/s.png" }] },
  } },
  external_ids: { imdb_id: "tt2543164" },
  keywords: { keywords: [{ id: 1, name: "linguistics" }, { id: 2, name: "first contact" }] },
  credits: {
    cast: [{ name: "Amy Adams", order: 0 }, { name: "Jeremy Renner", order: 1 }],
    crew: [{ name: "Denis Villeneuve", job: "Director" }, { name: "Eric Heisserer", job: "Screenplay" }],
  },
};

describe("detailsToRow", () => {
  it("maps every column", () => {
    const at = new Date("2026-09-23T00:00:00Z");
    expect(detailsToRow(details, at)).toEqual({
      tmdb_id: 329865, imdb_id: "tt2543164", title: "Arrival", year: 2016, runtime: 116, overview: "Linguist.",
      genres: ["Drama", "Science Fiction"], keywords: ["linguistics", "first contact"],
      directors: ["Denis Villeneuve"], top_cast: ["Amy Adams", "Jeremy Renner"],
      poster_path: "/p.jpg", backdrop_path: "/b.jpg", trailer_key: "tr1", rt_score: null,
      providers: {
        US: [
          { name: "Paramount+", logoPath: "/pp.png", type: "stream" },
          { name: "Apple TV", logoPath: "/a.png", type: "rent" },
        ],
        GB: [{ name: "Sky", logoPath: "/s.png", type: "buy" }],
      },
      details_fetched_at: at.toISOString(), providers_fetched_at: at.toISOString(),
    });
  });

  it("tolerates missing sub-resources", () => {
    const row = detailsToRow({ id: 1, title: "Bare", genres: [] }, new Date(0));
    expect(row).toMatchObject({ year: null, runtime: null, trailer_key: null, keywords: [], providers: {} });
  });
});
