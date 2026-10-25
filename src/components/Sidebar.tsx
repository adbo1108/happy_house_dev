"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/(auth)/actions";
import { ADMIN_NAV, PLAYER_NAV, STAFF_NAV, isActive, type NavItem } from "@/lib/nav";

type Props = { displayName: string; roleLabel: string; isStaff: boolean; isAdmin: boolean };

/** 桌機（≥1024px）左側導覽欄；手機隱藏改用 BottomNav + StaffBar */
export function Sidebar({ displayName, roleLabel, isStaff, isAdmin }: Props) {
  const path = usePathname();

  const Group = ({ title, items }: { title: string; items: NavItem[] }) => (
    <div>
      <p className="text-muted mb-1 px-3 text-xs font-semibold tracking-wide uppercase">{title}</p>
      <ul className="flex flex-col gap-0.5">
        {items.map((it) => {
          const active = isActive(path, it.href);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-brand-500 text-white"
                    : "hover:bg-brand-50 dark:hover:bg-brand-900/30"
                }`}
              >
                <span className="w-5 text-center text-base leading-none">{it.icon}</span>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-default bg-(--surface) p-4 lg:flex">
      <Link href="/" className="mb-6 flex items-center gap-2 px-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-sm font-black text-white">
          HP
        </span>
        <div className="leading-tight">
          <p className="font-bold">快樂小屋</p>
          <p className="text-muted text-xs">HP 存摺</p>
        </div>
      </Link>

      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto">
        <Group title="訓練家" items={PLAYER_NAV} />
        {isStaff && <Group title="店員工作區" items={STAFF_NAV} />}
        {isAdmin && <Group title="管理" items={ADMIN_NAV} />}
      </nav>

      <form action={logout} className="mt-4 flex items-center justify-between gap-2 border-t border-default pt-4">
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold">{displayName}</p>
          <p className="text-muted text-xs">{roleLabel}</p>
        </div>
        <button type="submit" className="btn btn-ghost px-3 py-1.5 text-sm">
          登出
        </button>
      </form>
    </aside>
  );
}
