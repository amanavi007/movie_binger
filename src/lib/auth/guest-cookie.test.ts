import { describe, expect, it } from "vitest";
import { signGuest, verifyGuest } from "./guest-cookie";

const S = "secret-secret-secret-secret-1234";
describe("guest cookie", () => {
  it("round-trips", () => {
    expect(verifyGuest(signGuest("abc-123", S), S)).toBe("abc-123");
  });
  it("rejects tampering, wrong secret, and junk", () => {
    const v = signGuest("abc-123", S);
    expect(verifyGuest(v.replace("abc", "xyz"), S)).toBeNull();
    expect(verifyGuest(v, "other-secret-other-secret-00000")).toBeNull();
    expect(verifyGuest("nope", S)).toBeNull();
    expect(verifyGuest(undefined, S)).toBeNull();
  });
});
