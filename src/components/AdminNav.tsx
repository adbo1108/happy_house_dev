"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "總覽與設定" },
  { href: "/admin/missions", label: "任務" },
  { href: "/admin/tournament-types", label: "賽事類型" },
  { href: "/admin/rewards", label: "獎勵" },
  { href: "/admin/users", label: "使用者" },
  { href: "/admin/seasons", label: "賽季" },
  { href: "/admin/audit", label: "操作紀錄" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-default pb-px">
      {TABS.map((t) => {
        const active = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap ${
              active ? "border-brand-500 text-brand-600" : "text-muted border-transparent hover:text-(--text)"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
