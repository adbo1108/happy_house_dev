import type { ClaimStatus } from "@/db/schema";

const LABEL: Record<ClaimStatus, string> = { pending: "待審", approved: "已核准", rejected: "已駁回", cancelled: "已取消" };
const STYLE: Record<ClaimStatus, string> = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200",
  cancelled: "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400",
};

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  return <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${STYLE[status]}`}>{LABEL[status]}</span>;
}
