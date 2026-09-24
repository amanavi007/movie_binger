// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/room/ABCD" }));

import { BottomTabs } from "./BottomTabs";
import { NAV_ITEMS } from "./nav";

describe("shell nav", () => {
  it("has the four primary destinations", () => {
    expect(NAV_ITEMS.map((i) => i.label)).toEqual(["Tonight", "Library", "Rooms", "Settings"]);
  });

  it("marks the active tab with aria-current", () => {
    render(<BottomTabs />);
    expect(screen.getByRole("link", { name: /Rooms/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /Tonight/ })).not.toHaveAttribute("aria-current");
  });
});
