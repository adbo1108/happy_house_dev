"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_NAV, STAFF_NAV, isActive } from "@/lib/nav";

/** 手機版店員 / 管理者工作區捷徑，放在頂欄下方；桌機由 Sidebar 取代 */
export function StaffBar({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items = isAdmin ? [...STAFF_NAV, ...ADMIN_NAV] : STAFF_NAV;

  return (
    <div className="border-t border-default bg-brand-50 dark:bg-brand-900/20">
      <ul className="mx-auto flex w-full max-w-md gap-1 overflow-x-auto px-3 py-1.5">
        {items.map((it) => {
          const active = isActive(path, it.href);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                className={`block rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap ${
                  active ? "bg-brand-500 text-white" : "text-brand-800 dark:text-brand-200"
                }`}
              >
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
