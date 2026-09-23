// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Atmosphere, Button, Chip, EmptyState } from "./index";

describe("ui basics", () => {
  it("Button renders variants and handles clicks", async () => {
    const onClick = vi.fn();
    render(<Button variant="primary" onClick={onClick}>Go</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole("button")).toHaveAttribute("data-variant", "primary");
  });

  it("Chip exposes selection via aria-pressed", () => {
    render(<Chip selected>Chill</Chip>);
    expect(screen.getByRole("button", { name: "Chill" })).toHaveAttribute("aria-pressed", "true");
  });

  it("EmptyState shows title, body, and action", () => {
    render(<EmptyState title="Nothing here" body="Add a film" action={<Button>Add</Button>} />);
    expect(screen.getByRole("heading", { name: "Nothing here" })).toBeInTheDocument();
    expect(screen.getByText("Add a film")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
  });

  it("Atmosphere is decorative and reflects intensity", () => {
    const { container } = render(<Atmosphere intensity="reveal" />);
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(root).toHaveAttribute("data-intensity", "reveal");
  });
});
