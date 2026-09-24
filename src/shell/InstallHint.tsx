"use client";
import { useEffect, useState } from "react";
import { Button } from "@/ui";
import { shouldShowInstallHint } from "./install-hint";

type BIPEvent = Event & { prompt: () => Promise<void> };

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}

export function InstallHint() {
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);

  useEffect(() => {
    const visits = Number(read("mb_visits") ?? "0") + 1;
    write("mb_visits", String(visits));
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    /* eslint-disable react-hooks/set-state-in-effect -- one-time read of browser-only APIs
       (localStorage/navigator/matchMedia) unavailable during SSR render; there's no render-time equivalent. */
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setShow(shouldShowInstallHint({ visits, dismissed: read("mb_install_dismissed") === "1", standalone }));
    /* eslint-enable react-hooks/set-state-in-effect */
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BIPEvent); };
    addEventListener("beforeinstallprompt", onPrompt);
    return () => removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!show || (!ios && !deferred)) return null;
  const dismiss = () => { write("mb_install_dismissed", "1"); setShow(false); };

  return (
    <div className="fixed inset-x-3 bottom-20 z-40 flex items-center gap-3 rounded-2xl border border-paper/10 bg-ink-2/95 p-3 text-sm backdrop-blur md:hidden">
      <p className="flex-1 text-paper/80">
        {ios ? "Add Movie Binger to your home screen: tap Share, then “Add to Home Screen”." : "Install Movie Binger for a full-screen experience."}
      </p>
      {!ios && deferred && <Button variant="primary" onClick={() => deferred.prompt().then(dismiss)}>Install</Button>}
      <button type="button" aria-label="Dismiss" onClick={dismiss} className="min-h-11 min-w-11 text-paper/50">✕</button>
    </div>
  );
}
