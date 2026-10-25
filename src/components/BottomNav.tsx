"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "首頁", icon: "⌂" },
  { href: "/history", label: "明細", icon: "≡" },
  { href: "/rewards", label: "獎勵", icon: "★" },
  { href: "/claims", label: "申報", icon: "✎" },
  { href: "/me", label: "我", icon: "◯" },
];

export function BottomNav() {
  const path = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-default bg-(--surface) pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid h-16 w-full max-w-md grid-cols-5">
        {ITEMS.map((it) => {
          const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs ${
                  active ? "font-semibold text-brand-600" : "text-muted"
                }`}
              >
                <span className="text-xl leading-none">{it.icon}</span>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
