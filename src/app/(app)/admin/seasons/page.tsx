import type { Metadata } from "next";
import { AdminFlash } from "@/components/AdminFlash";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { listSeasons } from "@/lib/admin";
import { fmtDateTime, todayTaipei } from "@/lib/period";
import { getCurrentSeason } from "@/lib/seasons";
import { closeSeasonAction, renameSeasonAction } from "../actions";

export const metadata: Metadata = { title: "賽季" };

export default async function AdminSeasonsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { saved, error } = await searchParams;
  const [list, current] = await Promise.all([listSeasons(), getCurrentSeason()]);
  const today = todayTaipei();

  return (
    <>
      <AdminFlash saved={saved} error={error} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <section className="surface overflow-hidden">
          <div className="px-5 py-4">
            <h2 className="font-bold">賽季</h2>
            <p className="text-muted text-xs">HP 以賽季計算，餘額 = 該賽季所有異動加總。歷年紀錄完整保留，玩家可在「明細」切換查看。</p>
          </div>
          <div className="divide-y divide-(--border)">
            {list.map((s) => (
              <form key={s.id} action={renameSeasonAction} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 ${s.id === current.id ? "bg-brand-50/60 dark:bg-brand-900/20" : ""}`}>
                <input type="hidden" name="id" value={s.id} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <input name="name" className="input max-w-xs px-2 py-1.5 text-sm font-medium" defaultValue={s.name} maxLength={30} required />
                    {s.id === current.id && <span className="rounded-md bg-brand-500 px-1.5 py-0.5 text-[11px] font-medium text-white">目前</span>}
                    {s.closedAt && <span className="text-muted text-[11px]">已結算 {fmtDateTime(s.closedAt)}</span>}
                  </div>
                  <p className="text-muted mt-1 text-xs tabular-nums">
                    {s.startsOn} ～ {s.endsOn}
                  </p>
                </div>
                <button type="submit" className="btn btn-ghost px-3 py-1.5 text-sm">
                  改名
                </button>
              </form>
            ))}
          </div>
        </section>

        <section className="surface p-5">
          <h2 className="mb-1 font-bold">提前結算目前賽季</h2>
          <p className="text-muted mb-3 text-sm">
            手冊規定 HP 每年年底重置。若店家想改成配合官方賽季，可在此提前結算：「{current.name}」會結束於 {today} 的前一天並標記為已結算，新賽季從 {today} 起算到年底，所有玩家的餘額從 0 開始。
          </p>
          <ul className="text-muted mb-4 list-disc pl-5 text-xs leading-relaxed">
            <li>舊賽季紀錄不會刪除，玩家仍可查看</li>
            <li>結算後不能再補記舊賽季的點數</li>
            <li>此動作無法復原</li>
          </ul>
          <form action={closeSeasonAction}>
            <ConfirmSubmit
              message={`確定要結算「${current.name}」嗎？\n新賽季將從 ${today} 開始，所有玩家餘額歸零。此動作無法復原。`}
              className="btn w-full bg-red-600 text-white"
            >
              結算「{current.name}」並開始新賽季
            </ConfirmSubmit>
          </form>
        </section>
      </div>
    </>
  );
}
