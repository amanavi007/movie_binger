import { describe, expect, it } from "vitest";
import { shouldShowInstallHint } from "./install-hint";

describe("shouldShowInstallHint", () => {
  it("shows from the 2nd visit when not installed or dismissed", () => {
    expect(shouldShowInstallHint({ visits: 1, dismissed: false, standalone: false })).toBe(false);
    expect(shouldShowInstallHint({ visits: 2, dismissed: false, standalone: false })).toBe(true);
    expect(shouldShowInstallHint({ visits: 5, dismissed: true, standalone: false })).toBe(false);
    expect(shouldShowInstallHint({ visits: 5, dismissed: false, standalone: true })).toBe(false);
  });
});
