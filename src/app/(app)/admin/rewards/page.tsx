import type { Metadata } from "next";
import Link from "next/link";
import { AdminFlash } from "@/components/AdminFlash";
import { listTiersWithAllRewards } from "@/lib/admin";
import { saveRewardAction, saveTierAction } from "../actions";

export const metadata: Metadata = { title: "獎勵目錄" };

export default async function AdminRewardsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; new?: string; saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const tiers = await listTiersWithAllRewards();
  const allRewards = tiers.flatMap((t) => t.rewards);
  const editing = sp.edit ? allRewards.find((r) => String(r.id) === sp.edit) : undefined;
  const showForm = Boolean(editing || sp.new);

  return (
    <>
      <AdminFlash saved={sp.saved} error={sp.error} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <div className="flex flex-col gap-4">
          {/* 品項 */}
          <section className="surface overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="font-bold">獎勵品項（{allRewards.length}）</h2>
              <Link href="/admin/rewards?new=1" className="btn btn-primary px-3 py-1.5 text-sm">
                ＋ 新增獎勵
              </Link>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs dark:bg-stone-900">
                <tr>
                  <th className="px-5 py-2 font-semibold">名稱</th>
                  <th className="px-2 py-2 text-right font-semibold">HP</th>
                  <th className="px-2 py-2 text-right font-semibold">庫存</th>
                  <th className="px-2 py-2 font-semibold">狀態</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--border)">
                {tiers.map((tier) => [
                  <tr key={`h-${tier.id}`} className="bg-stone-50/60 dark:bg-stone-900/60">
                    <td colSpan={4} className="text-muted px-5 py-1.5 text-xs font-semibold">
                      {tier.name}
                    </td>
                  </tr>,
                  ...tier.rewards.map((r) => (
                    <tr key={r.id} className={`${!r.active ? "opacity-50" : ""} ${editing?.id === r.id ? "bg-brand-50/60 dark:bg-brand-900/20" : ""}`}>
                      <td className="px-5 py-2.5">
                        <Link href={`/admin/rewards?edit=${r.id}`} className="font-medium hover:text-brand-600">
                          {r.name}
                        </Link>
                        {r.note && <p className="text-muted text-xs">{r.note}</p>}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">{r.costHp}</td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">{r.stock == null ? <span className="text-muted">—</span> : r.stock}</td>
                      <td className="px-2 py-2.5 text-xs">{r.active ? <span className="text-accent-600">啟用</span> : "停用"}</td>
                    </tr>
                  )),
                ])}
              </tbody>
            </table>
          </section>

          {/* 分級 */}
          <section className="surface overflow-hidden">
            <div className="px-5 py-4">
              <h2 className="font-bold">分級</h2>
              <p className="text-muted text-xs">可改名、調整順序或新增（例如「活動限定」）。沒有啟用品項的分級不會顯示給玩家。</p>
            </div>
            <div className="divide-y divide-(--border)">
              {[...tiers, undefined].map((t, i) => (
                <form key={t?.id ?? `new-${i}`} action={saveTierAction} className={`grid grid-cols-[minmax(0,1fr)_5rem_auto] items-center gap-2 px-4 py-2.5 ${t ? "" : "bg-brand-50/40 dark:bg-brand-900/10"}`}>
                  {t && <input type="hidden" name="id" value={t.id} />}
                  <input name="name" className="input px-2 py-1.5 text-sm" defaultValue={t?.name} placeholder="新分級名稱" maxLength={30} required />
                  <input name="sort" type="number" className="input px-2 py-1.5 text-sm" defaultValue={t?.sort ?? 500} min={0} max={9999} title="排序" />
                  <button type="submit" className={`btn px-3 py-1.5 text-sm ${t ? "btn-ghost" : "btn-primary"}`}>
                    {t ? "儲存" : "新增"}
                  </button>
                </form>
              ))}
            </div>
          </section>
        </div>

        {/* 品項表單 */}
        {showForm && (
          <section className="surface p-5 lg:sticky lg:top-6 lg:self-start">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">{editing ? "編輯獎勵" : "新增獎勵"}</h2>
              <Link href="/admin/rewards" className="text-muted text-sm">
                關閉
              </Link>
            </div>
            <form action={saveRewardAction} className="flex flex-col gap-3">
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">名稱</span>
                <input name="name" className="input" defaultValue={editing?.name} maxLength={50} required />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">分級</span>
                <select name="tierId" className="input" defaultValue={editing?.tierId ?? tiers[0]?.id} required>
                  {tiers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium">所需 HP</span>
                  <input name="costHp" type="number" className="input" defaultValue={editing?.costHp ?? 10} min={1} max={99999} required />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium">庫存（空=不管）</span>
                  <input name="stock" type="number" className="input" defaultValue={editing?.stock ?? ""} min={0} max={99999} />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">備註（選填，顯示給玩家）</span>
                <input name="note" className="input" defaultValue={editing?.note ?? ""} maxLength={100} placeholder="例如：不可用於預購與報名費" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">排序</span>
                <input name="sort" type="number" className="input" defaultValue={editing?.sort ?? 500} min={0} max={9999} />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="active" defaultChecked={editing?.active ?? true} className="h-5 w-5 accent-brand-500" />
                啟用（停用後玩家看不到，歷史兌換紀錄保留）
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
