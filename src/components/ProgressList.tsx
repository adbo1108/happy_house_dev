import type { Progress } from "@/lib/settlement";

/** 門檻任務進度條：玩家首頁與櫃台玩家卡共用；compact 給玩家卡 */
export function ProgressList({ progress, compact = false }: { progress: Progress; compact?: boolean }) {
  const groups = (["week", "month"] as const).map((scope) => ({
    scope,
    label: scope === "week" ? "本週" : "本月",
    stats: progress[scope],
    items: progress.items.filter((i) => i.scope === scope),
  }));

  return (
    <div className={`grid gap-4 ${compact ? "" : "lg:grid-cols-2"}`}>
      {groups.map((g) => (
        <div key={g.scope}>
          <div className="mb-2 flex items-baseline justify-between">
            <p className="text-sm font-semibold">{g.label}</p>
            <p className="text-muted text-xs tabular-nums">
              參賽 {g.stats.tournaments} 場・{g.stats.wins} 勝・{g.stats.types} 種賽事
            </p>
          </div>
          <ul className={`flex flex-col ${compact ? "gap-1.5" : "gap-2.5"}`}>
            {g.items.map((it) => {
              const pct = Math.min(100, Math.round((it.current / it.threshold) * 100));
              return (
                <li key={it.id}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`truncate ${it.awarded ? "text-accent-600 font-medium" : ""}`}>
                      {it.awarded && "✓ "}
                      {it.name}
                    </span>
                    <span className="text-muted shrink-0 font-mono tabular-nums">
                      {Math.min(it.current, it.threshold)}/{it.threshold}
                      <span className="ml-1.5 text-brand-600">+{it.hp}</span>
                    </span>
                  </div>
                  <div className={`mt-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800 ${compact ? "h-1.5" : "h-2"}`}>
                    <div
                      className={`h-full rounded-full transition-all ${it.awarded ? "bg-accent-500" : "bg-brand-400"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
