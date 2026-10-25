import type { Metadata } from "next";
import { AdminFlash } from "@/components/AdminFlash";
import { listAllTournamentTypes } from "@/lib/admin";
import { saveTournamentTypeAction } from "../actions";

export const metadata: Metadata = { title: "賽事類型" };

export default async function AdminTournamentTypesPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { saved, error } = await searchParams;
  const types = await listAllTournamentTypes();

  const Row = ({ t }: { t?: (typeof types)[number] }) => (
    <form action={saveTournamentTypeAction} className={`grid grid-cols-[minmax(0,2fr)_5rem_4.5rem_auto_auto] items-center gap-2 px-4 py-2.5 ${t && !t.active ? "opacity-60" : ""}`}>
      {t && <input type="hidden" name="id" value={t.id} />}
      <input name="name" className="input px-2 py-1.5 text-sm" defaultValue={t?.name} placeholder="新類型名稱" maxLength={30} required />
      <input name="bonusHp" type="number" className="input px-2 py-1.5 text-sm" defaultValue={t?.bonusHp ?? 0} min={0} max={999} title="參加加分" />
      <input name="sort" type="number" className="input px-2 py-1.5 text-sm" defaultValue={t?.sort ?? 500} min={0} max={9999} title="排序" />
      <label className="flex items-center gap-1 text-xs">
        <input type="checkbox" name="active" defaultChecked={t?.active ?? true} className="h-4 w-4 accent-brand-500" />
        啟用
      </label>
      <button type="submit" className={`btn px-3 py-1.5 text-sm ${t ? "btn-ghost" : "btn-primary"}`}>
        {t ? "儲存" : "新增"}
      </button>
    </form>
  );

  return (
    <>
      <AdminFlash saved={saved} error={error} />
      <section className="surface overflow-hidden">
        <div className="px-5 py-4">
          <h2 className="font-bold">賽事類型</h2>
          <p className="text-muted text-xs">參加加分：該類型每位參賽者額外獲得的 HP（手冊：超級球 +5、高級球 +10、紀念球 +20、大師球 +30）。停用的類型不會出現在新增賽事的選單，歷史紀錄不受影響。</p>
        </div>
        <div className="text-muted grid grid-cols-[minmax(0,2fr)_5rem_4.5rem_auto_auto] gap-2 bg-stone-50 px-4 py-1.5 text-xs dark:bg-stone-900">
          <span>名稱</span>
          <span>加分</span>
          <span>排序</span>
          <span />
          <span />
        </div>
        <div className="divide-y divide-(--border)">
          {types.map((t) => (
            <Row key={t.id} t={t} />
          ))}
          <div className="bg-brand-50/40 dark:bg-brand-900/10">
            <Row />
          </div>
        </div>
      </section>
    </>
  );
}
