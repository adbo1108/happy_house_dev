import type { Metadata } from "next";
import Link from "next/link";
import { AdminFlash } from "@/components/AdminFlash";
import { listAllMissions } from "@/lib/admin";
import { CATEGORY_LABEL, CATEGORY_ORDER } from "@/lib/missions";
import { PERIOD_LABEL } from "@/lib/period";
import { saveMissionAction } from "../actions";

export const metadata: Metadata = { title: "任務目錄" };

const PERIODS = ["none", "day", "week", "month", "season"] as const;

export default async function AdminMissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; new?: string; saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const all = await listAllMissions();
  const editing = sp.edit ? all.find((m) => String(m.id) === sp.edit) : undefined;
  const showForm = Boolean(editing || sp.new);

  const field = "flex flex-col gap-1";
  const label = "text-sm font-medium";

  return (
    <>
      <AdminFlash saved={sp.saved} error={sp.error} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        {/* 列表 */}
        <section className="surface overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="font-bold">任務（{all.length}）</h2>
            <Link href="/admin/missions?new=1" className="btn btn-primary px-3 py-1.5 text-sm">
              ＋ 新增任務
            </Link>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs dark:bg-stone-900">
              <tr>
                <th className="px-5 py-2 font-semibold">名稱</th>
                <th className="px-2 py-2 text-right font-semibold">HP</th>
                <th className="hidden px-2 py-2 font-semibold sm:table-cell">週期上限</th>
                <th className="hidden px-2 py-2 font-semibold sm:table-cell">來源</th>
                <th className="px-2 py-2 font-semibold">狀態</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--border)">
              {CATEGORY_ORDER.flatMap((cat) => {
                const items = all.filter((m) => m.category === cat);
                if (!items.length) return [];
                return [
                  <tr key={`h-${cat}`} className="bg-stone-50/60 dark:bg-stone-900/60">
                    <td colSpan={5} className="text-muted px-5 py-1.5 text-xs font-semibold">
                      {CATEGORY_LABEL[cat]}
                    </td>
                  </tr>,
                  ...items.map((m) => (
                    <tr key={m.id} className={`${!m.active ? "opacity-50" : ""} ${editing?.id === m.id ? "bg-brand-50/60 dark:bg-brand-900/20" : ""}`}>
                      <td className="px-5 py-2.5">
                        <Link href={`/admin/missions?edit=${m.id}`} className="font-medium hover:text-brand-600">
                          {m.name}
                        </Link>
                        {m.description && <p className="text-muted text-xs">{m.description}</p>}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                        {m.hp}
                        {m.relatedHp != null && <span className="text-muted"> / {m.relatedHp}</span>}
                      </td>
                      <td className="text-muted hidden px-2 py-2.5 text-xs sm:table-cell">
                        {m.maxPerPeriod != null ? `${PERIOD_LABEL[m.period]} ${m.maxPerPeriod} 次` : "—"}
                      </td>
                      <td className="text-muted hidden px-2 py-2.5 text-xs sm:table-cell">
                        {m.autoRule ? `系統結算 ≥${m.autoRule.threshold}` : m.code.startsWith("tournament_") ? "賽事記錄" : m.playerClaimable ? "店員／玩家申報" : "店員"}
                      </td>
                      <td className="px-2 py-2.5 text-xs">{m.active ? <span className="text-accent-600">啟用</span> : "停用"}</td>
                    </tr>
                  )),
                ];
              })}
            </tbody>
          </table>
        </section>

        {/* 表單 */}
        {showForm && (
          <section className="surface p-5 lg:sticky lg:top-6 lg:self-start">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">{editing ? "編輯任務" : "新增任務"}</h2>
              <Link href="/admin/missions" className="text-muted text-sm">
                關閉
              </Link>
            </div>
            <form action={saveMissionAction} className="flex flex-col gap-3">
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <label className={field}>
                <span className={label}>名稱</span>
                <input name="name" className="input" defaultValue={editing?.name} maxLength={50} required />
              </label>
              <label className={field}>
                <span className={label}>說明（選填）</span>
                <input name="description" className="input" defaultValue={editing?.description ?? ""} maxLength={200} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className={field}>
                  <span className={label}>HP</span>
                  <input name="hp" type="number" className="input" defaultValue={editing?.hp ?? 1} min={0} max={999} required />
                </label>
                <label className={field}>
                  <span className={label}>排序</span>
                  <input name="sort" type="number" className="input" defaultValue={editing?.sort ?? 500} min={0} max={9999} />
                </label>
              </div>

              {editing?.autoRule ? (
                <div className="rounded-xl bg-violet-50 p-3 text-sm dark:bg-violet-950/30">
                  <p className="font-medium text-violet-900 dark:text-violet-200">系統結算任務</p>
                  <p className="text-muted mt-0.5 text-xs">
                    規則：{editing.autoRule.scope === "week" ? "本週" : "本月"}
                    {editing.autoRule.kind === "tournament_count" ? "參賽場次" : editing.autoRule.kind === "win_count" ? "總勝場" : "不同賽事類型數"} ≥ 門檻。週期與規則不可更改。
                  </p>
                  <label className={`${field} mt-2`}>
                    <span className={label}>門檻</span>
                    <input name="threshold" type="number" className="input" defaultValue={editing.autoRule.threshold} min={1} max={999} required />
                  </label>
                </div>
              ) : (
                <>
                  <label className={field}>
                    <span className={label}>類別</span>
                    <select name="category" className="input" defaultValue={editing?.category ?? "daily"} required>
                      {CATEGORY_ORDER.map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_LABEL[c]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className={field}>
                      <span className={label}>週期</span>
                      <select name="period" className="input" defaultValue={editing?.period ?? "none"}>
                        {PERIODS.map((p) => (
                          <option key={p} value={p}>
                            {PERIOD_LABEL[p]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={field}>
                      <span className={label}>每期上限（空=不限）</span>
                      <input name="maxPerPeriod" type="number" className="input" defaultValue={editing?.maxPerPeriod ?? ""} min={1} max={99} />
                    </label>
                  </div>
                  <label className={field}>
                    <span className={label}>對方 HP（雙方得點任務才填，例如帶新玩家）</span>
                    <input name="relatedHp" type="number" className="input" defaultValue={editing?.relatedHp ?? ""} min={0} max={999} />
                  </label>
                  {editing?.code.startsWith("tournament_") ? (
                    <p className="text-muted rounded-xl bg-stone-50 p-3 text-xs dark:bg-stone-900">此任務由「賽事」批次記錄自動產生，不開放玩家申報。</p>
                  ) : (
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="playerClaimable" defaultChecked={editing?.playerClaimable ?? false} className="h-5 w-5 accent-brand-500" />
                      允許玩家自行申報
                    </label>
                  )}
                </>
              )}

              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="active" defaultChecked={editing?.active ?? true} className="h-5 w-5 accent-brand-500" />
                啟用
              </label>
              <button type="submit" className="btn btn-primary">
                儲存
              </button>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
