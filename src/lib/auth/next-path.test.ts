import { describe, expect, it } from "vitest";
import { safeNext } from "./next-path";

describe("safeNext", () => {
  it.each([
    ["/library", "/library"],
    ["/room/ABCD?x=1", "/room/ABCD?x=1"],
    [null, "/"],
    ["https://evil.com", "/"],
    ["//evil.com", "/"],
    ["/\\evil.com", "/"],
    ["/\t/evil.com", "/"],
    ["/\n/evil.com", "/"],
    ["/\r/evil.com", "/"],
    ["/\t\\evil.com", "/"],
  ])("%s -> %s", (input, out) => expect(safeNext(input)).toBe(out));
});
