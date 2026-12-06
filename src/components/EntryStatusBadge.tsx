import type { EntryStatus } from "@/db/schema";

const LABEL: Record<EntryStatus, string> = { registered: "已報名", pending: "待審", approved: "已入帳", rejected: "已駁回" };
const STYLE: Record<EntryStatus, string> = {
  registered: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200",
};

export function EntryStatusBadge({ status }: { status: EntryStatus }) {
  return <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${STYLE[status]}`}>{LABEL[status]}</span>;
}
