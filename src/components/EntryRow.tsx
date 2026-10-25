import { entryTitle, SOURCE_LABEL, type EntryRow as Entry } from "@/lib/ledger";
import { fmtShort } from "@/lib/period";

const SOURCE_STYLE: Record<Entry["source"], string> = {
  staff_direct: "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  tournament: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
  system_rule: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200",
  claim_approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  redemption: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  reversal: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200",
};

export function SourceBadge({ source }: { source: Entry["source"] }) {
  return <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${SOURCE_STYLE[source]}`}>{SOURCE_LABEL[source]}</span>;
}

export function Delta({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`font-mono font-bold tabular-nums ${value >= 0 ? "text-accent-600" : "text-red-500"} ${className}`}>
      {value > 0 ? `+${value}` : value}
    </span>
  );
}

/**
 * 一筆帳本異動。showOperator 給店員 / 明細頁用；trailing 放沖銷按鈕等操作。
 * 已被沖銷的原筆以刪除線呈現。
 */
export function EntryRow({
  entry,
  showOperator = false,
  trailing,
}: {
  entry: Entry;
  showOperator?: boolean;
  trailing?: React.ReactNode;
}) {
  const voided = entry.reversedById != null;
  return (
    <li className={`flex items-start justify-between gap-3 py-3 ${voided ? "opacity-60" : ""}`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className={`text-sm font-medium ${voided ? "line-through" : ""}`}>{entryTitle(entry)}</p>
          <SourceBadge source={entry.source} />
          {voided && <span className="text-[11px] text-red-600">已沖銷</span>}
        </div>
        <p className="text-muted mt-0.5 text-xs">
          {fmtShort(entry.occurredOn)}
          {showOperator && entry.operatorName && <>・{entry.operatorName}</>}
          {entry.note && <>・{entry.note}</>}
        </p>
        {entry.overrideReason && <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">覆寫：{entry.overrideReason}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Delta value={entry.delta} className={voided ? "line-through" : ""} />
        {trailing}
      </div>
    </li>
  );
}
