"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 店員 / 管理者的工作區捷徑，放在頂部避免底部導覽塞爆 */
export function StaffBar({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items = [
    { href: "/counter", label: "櫃台" },
    { href: "/tournaments", label: "賽事" },
    { href: "/reviews", label: "審核" },
    ...(isAdmin ? [{ href: "/admin", label: "管理" }] : []),
  ];

  return (
    <div className="border-t border-default bg-brand-50 dark:bg-brand-900/20">
      <ul className="mx-auto flex w-full max-w-md gap-1 overflow-x-auto px-3 py-1.5">
        {items.map((it) => {
          const active = path.startsWith(it.href);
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
