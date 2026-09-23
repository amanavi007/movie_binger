import { createHmac, timingSafeEqual } from "node:crypto";

export const GUEST_COOKIE = "mb_guest";

const mac = (id: string, secret: string) => createHmac("sha256", secret).update(id).digest("base64url");

export function signGuest(id: string, secret: string): string {
  return `${id}.${mac(id, secret)}`;
}

export function verifyGuest(value: string | undefined, secret: string): string | null {
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const id = value.slice(0, dot);
  const given = Buffer.from(value.slice(dot + 1));
  const expected = Buffer.from(mac(id, secret));
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}
