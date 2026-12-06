import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { listTournaments } from "@/lib/tournaments";

export const metadata: Metadata = { title: "賽事" };

export default async function TournamentsPage() {
  const list = await listTournaments();

  return (
    <>
      <PageHeader
        title="賽事"
        description="建立賽事開放玩家自助報名、審核回報成績；也可當場直接記名單"
        action={
          <Link href="/tournaments/new" className="btn btn-primary shrink-0">
            ＋ 新增賽事
          </Link>
        }
      />

      {list.length === 0 ? (
        <section className="surface p-8 text-center">
          <p className="text-muted text-sm">尚無賽事紀錄</p>
        </section>
      ) : (
        <>
          {/* 手機：卡片 */}
          <ul className="flex flex-col gap-2 lg:hidden">
            {list.map((t) => (
              <li key={t.id}>
                <Link href={`/tournaments/${t.id}`} className="surface flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {t.typeName}
                      {t.name && <span className="text-muted ml-1 font-normal">・{t.name}</span>}
                    </p>
                    <p className="text-muted text-xs">
                      {t.heldOn}・{t.createdByName} 建立
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${t.status === "open" ? "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200" : "bg-stone-200 text-stone-600 dark:bg-stone-700 dark:text-stone-300"}`}>
                      {t.status === "open" ? "招募中" : "已截止"}
                    </span>
                    <span className="text-muted text-xs tabular-nums">{t.entryCount} 人入帳</span>
                    {t.pendingCount > 0 && <span className="text-xs font-medium text-amber-600">{t.pendingCount} 待審</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* 桌機：表格 */}
          <section className="surface hidden overflow-hidden lg:block">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs dark:bg-stone-900">
                <tr>
                  <th className="px-4 py-3 font-semibold">日期</th>
                  <th className="px-4 py-3 font-semibold">類型</th>
                  <th className="px-4 py-3 font-semibold">名稱</th>
                  <th className="px-4 py-3 font-semibold">狀態</th>
                  <th className="px-4 py-3 text-right font-semibold">入帳</th>
                  <th className="px-4 py-3 text-right font-semibold">待審</th>
                  <th className="px-4 py-3 font-semibold">建立者</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--border)">
                {list.map((t) => (
                  <tr key={t.id} className="hover:bg-brand-50/50 dark:hover:bg-brand-900/10">
                    <td className="px-4 py-3 tabular-nums">
                      <Link href={`/tournaments/${t.id}`} className="font-medium text-brand-600">
                        {t.heldOn}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {t.typeName}
                      {t.bonusHp > 0 && <span className="text-muted ml-1 text-xs">+{t.bonusHp}</span>}
                    </td>
                    <td className="text-muted px-4 py-3">{t.name ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${t.status === "open" ? "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200" : "bg-stone-200 text-stone-600 dark:bg-stone-700 dark:text-stone-300"}`}>
                        {t.status === "open" ? "招募中" : "已截止"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{t.entryCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {t.pendingCount > 0 ? <span className="font-medium text-amber-600">{t.pendingCount}</span> : <span className="text-muted">—</span>}
                    </td>
                    <td className="text-muted px-4 py-3">{t.createdByName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </>
  );
}
