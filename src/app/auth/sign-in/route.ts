import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ApiError, route } from "@/lib/errors";
import { createSupabaseServer } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { GUEST_COOKIE, signGuest } from "@/lib/auth/guest-cookie";
import { safeNext } from "@/lib/auth/next-path";

const PROVIDERS = ["google", "discord"] as const;
type Provider = (typeof PROVIDERS)[number];

export const GET = route(async (req: Request) => {
  const url = new URL(req.url);
  const provider = url.searchParams.get("provider") as Provider;
  if (!PROVIDERS.includes(provider)) throw new ApiError("bad_provider", "Unknown sign-in provider.", 400);
  const next = safeNext(url.searchParams.get("next"));
  const mode = url.searchParams.get("mode");

  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const redirectTo = `${url.origin}/auth/callback?provider=${provider}&next=${encodeURIComponent(next)}`;

  if (user?.is_anonymous) {
    (await cookies()).set(GUEST_COOKIE, signGuest(user.id, env.appSecret()), {
      httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 600, path: "/",
    });
  }

  const { data, error } = user?.is_anonymous && mode !== "signin"
    ? await supabase.auth.linkIdentity({ provider, options: { redirectTo } })
    : await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
  if (error || !data.url) throw new ApiError("oauth_start_failed", "Couldn't start sign-in. Try again.", 502);
  return NextResponse.redirect(data.url);
});
