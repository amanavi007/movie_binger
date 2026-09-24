// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MovieCard, Poster, ProviderList, tmdbImage } from "./index";
import type { Movie } from "@/lib/contracts/movies";

const movie: Movie = {
  tmdbId: 1, title: "Arrival", year: 2016, runtime: 116, genres: ["Drama"], keywords: [], directors: [], topCast: [],
  posterPath: "/p.jpg", rtScore: "94%", providers: [],
};

describe("movie ui", () => {
  it("builds TMDB image urls", () => {
    expect(tmdbImage("/p.jpg", "w342")).toBe("https://image.tmdb.org/t/p/w342/p.jpg");
  });

  it("Poster renders an image with alt text and an RT badge", () => {
    render(<Poster path="/p.jpg" title="Arrival" rtScore="94%" />);
    expect(screen.getByRole("img", { name: "Arrival poster" })).toBeInTheDocument();
    expect(screen.getByText(/94%/)).toBeInTheDocument();
  });

  it("Poster falls back to a titled placeholder", () => {
    render(<Poster title="No Art" />);
    expect(screen.getByText("No Art")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "No Art poster" })).toBeNull();
  });

  it("MovieCard shows title, meta, and the action slot", () => {
    render(<MovieCard movie={movie}><button>Save</button></MovieCard>);
    expect(screen.getByRole("heading", { name: "Arrival" })).toBeInTheDocument();
    expect(screen.getByText("2016 · 1h 56m")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("ProviderList groups by type and hides when empty", () => {
    const { container, rerender } = render(<ProviderList providers={[]} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ProviderList providers={[
      { name: "Netflix", logoPath: "/n.png", type: "stream" },
      { name: "Apple TV", logoPath: "/a.png", type: "rent" },
    ]} />);
    expect(screen.getByText("Stream")).toBeInTheDocument();
    expect(screen.getByText("Rent")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Netflix" })).toBeInTheDocument();
  });
});
