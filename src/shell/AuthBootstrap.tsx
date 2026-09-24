"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import { useToast } from "@/ui";

const SIGN_IN_FAILED_MESSAGE = "We couldn't start your session. Check your connection and try again.";

/** Every visitor gets a session: new visitors become anonymous guests so all features work immediately. */
export function AuthBootstrap() {
  const router = useRouter();
  const { show } = useToast();
  const attempting = useRef(false);

  useEffect(() => {
    const supabase = createSupabaseBrowser();
    let cancelled = false;

    async function attempt() {
      if (attempting.current) return;
      attempting.current = true;
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session || cancelled) return;
        const { error } = await supabase.auth.signInAnonymously();
        if (cancelled) return;
        if (error) {
          show({ kind: "error", message: SIGN_IN_FAILED_MESSAGE });
        } else {
          router.refresh();
        }
      } catch {
        if (!cancelled) show({ kind: "error", message: SIGN_IN_FAILED_MESSAGE });
      } finally {
        attempting.current = false;
      }
    }

    attempt();
    const onRetry = () => { attempt(); };
    window.addEventListener("focus", onRetry);
    window.addEventListener("online", onRetry);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onRetry);
      window.removeEventListener("online", onRetry);
    };
  }, [router, show]);

  return null;
}
