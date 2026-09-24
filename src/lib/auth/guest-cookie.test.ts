import { describe, expect, it } from "vitest";
import { signGuest, verifyGuest } from "./guest-cookie";

const S = "secret-secret-secret-secret-1234";
const NOW = 1_700_000_000_000;

describe("guest cookie", () => {
  it("round-trips", () => {
    expect(verifyGuest(signGuest("abc-123", S, NOW), S, NOW)).toBe("abc-123");
  });

  it("rejects a tampered id", () => {
    const v = signGuest("abc-123", S, NOW);
    expect(verifyGuest(v.replace("abc", "xyz"), S, NOW)).toBeNull();
  });

  it("rejects a tampered expiry", () => {
    const v = signGuest("abc-123", S, NOW);
    const [id, exp, mac] = v.split(".");
    expect(verifyGuest(`${id}.${Number(exp) + 1000}.${mac}`, S, NOW)).toBeNull();
  });

  it("rejects the wrong secret", () => {
    const v = signGuest("abc-123", S, NOW);
    expect(verifyGuest(v, "other-secret-other-secret-00000", NOW)).toBeNull();
  });

  it("rejects junk and undefined", () => {
    expect(verifyGuest("nope", S, NOW)).toBeNull();
    expect(verifyGuest(undefined, S, NOW)).toBeNull();
  });

  it("rejects an expired cookie", () => {
    const v = signGuest("abc-123", S, NOW);
    expect(verifyGuest(v, S, NOW + 601_000)).toBeNull();
  });
});
