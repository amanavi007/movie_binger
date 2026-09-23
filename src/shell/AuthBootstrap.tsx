"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowser } from "@/lib/supabase/browser";

/** Every visitor gets a session: new visitors become anonymous guests so all features work immediately. */
export function AuthBootstrap() {
  const router = useRouter();
  useEffect(() => {
    const supabase = createSupabaseBrowser();
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session || cancelled) return;
      const { error } = await supabase.auth.signInAnonymously();
      if (!error && !cancelled) router.refresh();
    })();
    return () => { cancelled = true; };
  }, [router]);
  return null;
}
