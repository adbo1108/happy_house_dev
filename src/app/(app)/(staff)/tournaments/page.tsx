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
        description="建立一場賽事，一次記錄所有參賽者的參賽、勝場與完賽點數"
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
                      {t.heldOn}・{t.createdByName} 記錄
                    </p>
                  </div>
                  <span className="shrink-0 text-sm tabular-nums">{t.entryCount} 人</span>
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
                  <th className="px-4 py-3 text-right font-semibold">參賽</th>
                  <th className="px-4 py-3 font-semibold">記錄者</th>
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
                    <td className="px-4 py-3 text-right tabular-nums">{t.entryCount} 人</td>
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
