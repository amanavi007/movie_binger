import { createHmac, timingSafeEqual } from "node:crypto";

export const GUEST_COOKIE = "mb_guest";

/** Guest cookies only need to survive one OAuth round trip. */
const TTL_SECONDS = 600;

const mac = (id: string, exp: number, secret: string) =>
  createHmac("sha256", secret).update(`mb_guest:${id}:${exp}`).digest("base64url");

export function signGuest(id: string, secret: string, now: number = Date.now()): string {
  const exp = Math.floor(now / 1000) + TTL_SECONDS;
  return `${id}.${exp}.${mac(id, exp, secret)}`;
}

export function verifyGuest(value: string | undefined, secret: string, now: number = Date.now()): string | null {
  if (!value) return null;
  const macDot = value.lastIndexOf(".");
  if (macDot <= 0) return null;
  const given = Buffer.from(value.slice(macDot + 1));
  const rest = value.slice(0, macDot);

  const expDot = rest.lastIndexOf(".");
  if (expDot <= 0) return null;
  const id = rest.slice(0, expDot);
  const expRaw = rest.slice(expDot + 1);
  if (!/^\d+$/.test(expRaw)) return null;
  const exp = Number(expRaw);

  const expected = Buffer.from(mac(id, exp, secret));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return Math.floor(now / 1000) < exp ? id : null;
}
