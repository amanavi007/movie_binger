"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/ui";
import { NAV_ITEMS } from "./nav";

export function BottomTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Primary" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-paper/10 bg-ink/90 backdrop-blur md:hidden">
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const active = item.match(path);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]", active ? "text-amber" : "text-paper/50")}
              >
                <span aria-hidden="true" className="text-lg leading-none">{item.icon}</span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
