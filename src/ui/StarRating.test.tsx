// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StarRating } from "./StarRating";

describe("StarRating", () => {
  it("sets half and whole stars by clicking", async () => {
    const onChange = vi.fn();
    render(<StarRating value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Rate 3.5 stars" }));
    await userEvent.click(screen.getByRole("button", { name: "Rate 5 stars" }));
    expect(onChange.mock.calls).toEqual([[3.5], [5]]);
  });

  it("clicking the current value clears it", async () => {
    const onChange = vi.fn();
    render(<StarRating value={4} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Rate 4 stars" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("is a keyboard slider", async () => {
    const onChange = vi.fn();
    render(<StarRating value={3} onChange={onChange} label="Your rating" />);
    const slider = screen.getByRole("slider", { name: "Your rating" });
    expect(slider).toHaveAttribute("aria-valuenow", "3");
    expect(slider).toHaveAttribute("aria-valuetext", "3 stars");
    slider.focus();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.keyboard("{End}");
    await userEvent.keyboard("{Home}");
    expect(onChange.mock.calls).toEqual([[3.5], [2.5], [5], [null]]);
  });

  it("does not go below 0.5 with ArrowLeft, and ArrowRight from empty starts at 0.5", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<StarRating value={0.5} onChange={onChange} />);
    screen.getByRole("slider").focus();
    await userEvent.keyboard("{ArrowLeft}");
    rerender(<StarRating value={null} onChange={onChange} />);
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange.mock.calls).toEqual([[0.5], [0.5]]);
  });

  it("toggles the heart", async () => {
    const onLiked = vi.fn();
    render(<StarRating value={null} liked={false} onLikedChange={onLiked} />);
    await userEvent.click(screen.getByRole("button", { name: "Like" }));
    expect(onLiked).toHaveBeenCalledWith(true);
  });

  it("readOnly renders no buttons", () => {
    render(<StarRating value={4.5} readOnly />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByRole("img", { name: "4.5 stars" })).toBeInTheDocument();
  });
});
