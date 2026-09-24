/** Only allow same-origin relative paths as post-login redirects. */
export function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  try {
    const url = new URL(value, "http://x");
    if (url.origin !== "http://x") return "/";
    const out = `${url.pathname}${url.search}${url.hash}`;
    // Dot-segment normalization (e.g. "/.//evil.com") can still produce a protocol-relative
    // path even though the raw input and the resolved origin both looked safe.
    if (out.startsWith("//") || out.startsWith("/\\")) return "/";
    return out;
  } catch {
    return "/";
  }
}
