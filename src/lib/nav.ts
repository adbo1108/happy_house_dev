/** 導覽項目：手機底部列與桌機側欄共用同一份資料 */

export type NavItem = { href: string; label: string; icon: string };

export const PLAYER_NAV: NavItem[] = [
  { href: "/", label: "首頁", icon: "⌂" },
  { href: "/events", label: "賽事", icon: "⚑" },
  { href: "/history", label: "明細", icon: "≡" },
  { href: "/rewards", label: "獎勵", icon: "★" },
  { href: "/claims", label: "申報", icon: "✎" },
  { href: "/me", label: "我", icon: "◯" },
];

export const STAFF_NAV: NavItem[] = [
  { href: "/counter", label: "櫃台", icon: "▣" },
  { href: "/tournaments", label: "賽事", icon: "⚑" },
  { href: "/reviews", label: "審核", icon: "✓" },
];

export const ADMIN_NAV: NavItem[] = [{ href: "/admin", label: "管理", icon: "⚙" }];

export function isActive(path: string, href: string): boolean {
  return href === "/" ? path === "/" : path.startsWith(href);
}
