"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "@/ui";
import { NAV_ITEMS } from "./nav";

export function TopNav({ account }: { account: ReactNode }) {
  const path = usePathname();
  return (
    <header className="pt-safe px-safe sticky top-0 z-40 hidden border-b border-paper/5 bg-ink/70 backdrop-blur md:block">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between">
        <Link href="/" className="font-display text-xl tracking-tight">Movie Binger</Link>
        <nav aria-label="Primary">
          <ul className="flex gap-6 text-sm">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={item.match(path) ? "page" : undefined}
                  className={cx("transition-colors", item.match(path) ? "text-amber" : "text-paper/60 hover:text-paper")}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {account}
      </div>
    </header>
  );
}
