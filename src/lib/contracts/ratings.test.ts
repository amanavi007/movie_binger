import { describe, expect, it } from "vitest";
import { fromTenPoint, isValidRating, toTenPoint } from "./ratings";

describe("rating conversion", () => {
  it.each([[0.5, 1], [1, 2], [2.5, 5], [3.5, 7], [5, 10]])("toTenPoint(%s) = %s", (r, n) => {
    expect(toTenPoint(r)).toBe(n);
  });
  it.each([[1, 0.5], [7, 3.5], [10, 5], [0, 0.5], [11, 5]])("fromTenPoint(%s) = %s", (n, r) => {
    expect(fromTenPoint(n)).toBe(r);
  });
  it("validates half steps within 0.5..5", () => {
    expect([0.5, 3, 4.5, 5].every(isValidRating)).toBe(true);
    expect([0, 0.25, 5.5, Number.NaN].some(isValidRating)).toBe(false);
  });
});
