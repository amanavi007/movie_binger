"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Button, Sheet } from "@/ui";

export function SignInSheet() {
  const [open, setOpen] = useState(false);
  const next = encodeURIComponent(usePathname());
  return (
    <>
      <Button onClick={() => setOpen(true)}>Sign in</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Keep your library">
        <p className="mb-5 text-sm text-paper/60">Sign in to save ratings across devices. Anything you&apos;ve done as a guest comes with you.</p>
        <div className="flex flex-col gap-3">
          <a className="contents" href={`/auth/sign-in?provider=google&next=${next}`}><Button variant="primary" size="lg">Continue with Google</Button></a>
          <a className="contents" href={`/auth/sign-in?provider=discord&next=${next}`}><Button size="lg">Continue with Discord</Button></a>
        </div>
      </Sheet>
    </>
  );
}
