"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PLAYER_NAV, isActive } from "@/lib/nav";

/** 手機底部導覽；桌機（≥1024px）隱藏改用 Sidebar */
export function BottomNav() {
  const path = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-default bg-(--surface) pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul
        className="mx-auto grid h-16 w-full max-w-md"
        style={{ gridTemplateColumns: `repeat(${PLAYER_NAV.length}, minmax(0, 1fr))` }}
      >
        {PLAYER_NAV.map((it) => {
          const active = isActive(path, it.href);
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
