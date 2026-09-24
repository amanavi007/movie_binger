import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { route } from "@/lib/errors";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { GUEST_COOKIE, verifyGuest } from "@/lib/auth/guest-cookie";
import { safeNext } from "@/lib/auth/next-path";

export const GET = route(async (req: Request) => {
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get("next"));
  const provider = url.searchParams.get("provider") ?? "";

  // Linking failed because this identity already has an account: sign in to that account instead.
  if (url.searchParams.get("error_code") === "identity_already_exists") {
    const retry = new URL("/auth/sign-in", url.origin);
    retry.search = new URLSearchParams({ provider, next, mode: "signin" }).toString();
    return NextResponse.redirect(retry);
  }

  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/?auth_error=1", url.origin));

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/?auth_error=1", url.origin));

  const store = await cookies();
  const guestId = verifyGuest(store.get(GUEST_COOKIE)?.value, env.appSecret());
  store.delete(GUEST_COOKIE);
  if (guestId && guestId !== data.user.id) {
    try {
      const admin = createSupabaseAdmin();
      // Only merge a cookie that still names a live anonymous user: guards against a replayed
      // cookie pointing at an ID that was since deleted or promoted to a permanent account.
      const guestUser = await admin.auth.admin.getUserById(guestId);
      if (!guestUser.error && guestUser.data.user?.is_anonymous === true) {
        const merged = await admin.rpc("merge_guest", { p_guest: guestId, p_user: data.user.id });
        if (merged.error) console.error("guest merge failed", merged.error);
        else {
          const deleted = await admin.auth.admin.deleteUser(guestId);
          if (deleted.error) console.error("guest delete failed", deleted.error);
        }
      }
    } catch (e) {
      console.error("guest merge threw", e);
    }
  }
  return NextResponse.redirect(new URL(next, url.origin));
});
