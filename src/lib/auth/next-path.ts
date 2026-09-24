/** Only allow same-origin relative paths as post-login redirects. */
export function safeNext(value: string | null): string {
  if (!value) return "/";
  try {
    const url = new URL(value, "http://x");
    if (url.origin !== "http://x") return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}
