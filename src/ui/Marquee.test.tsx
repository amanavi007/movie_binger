// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Marquee } from "./Marquee";

describe("Marquee", () => {
  it("announces the title in a live region", () => {
    render(<Marquee label="Tonight's pick" title="Arrival" subtitle="2016 · 116 min" />);
    const region = screen.getByRole("status");
    expect(region).toHaveTextContent("Tonight's pick");
    expect(screen.getByRole("heading", { level: 2, name: "Arrival" })).toBeInTheDocument();
    expect(screen.getByText("2016 · 116 min")).toBeInTheDocument();
  });

  it("flags animation and celebration state", () => {
    render(<Marquee label="Room" title="It's a match" celebrate animateIn={false} />);
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("data-celebrate", "true");
    expect(region).toHaveAttribute("data-animate", "false");
    expect(region.querySelectorAll(".marquee-confetti > span").length).toBe(14);
  });
});
