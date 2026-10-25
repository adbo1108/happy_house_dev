import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { seasons } from "@/db/schema";
import { EntryRow } from "@/components/EntryRow";
import { PageHeader } from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";
import { getBalance, listEntries } from "@/lib/ledger";
import { getCurrentSeason } from "@/lib/seasons";

export const metadata: Metadata = { title: "點數明細" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const user = await requireUser();
  const { season: seasonParam } = await searchParams;

  const [current, all] = await Promise.all([getCurrentSeason(), db.select().from(seasons).orderBy(desc(seasons.startsOn))]);
  const season = all.find((s) => String(s.id) === seasonParam) ?? current;

  const [balance, entries] = await Promise.all([getBalance(user.id, season.id), listEntries(user.id, season.id, 300)]);
  const earned = entries.filter((e) => e.delta > 0).reduce((s, e) => s + e.delta, 0);
  const spent = entries.filter((e) => e.source === "redemption").reduce((s, e) => s + e.delta, 0);

  return (
    <>
      <PageHeader title="點數明細" description={`${season.name}${season.closedAt ? "（已結算）" : ""}`} />

      {/* 賽季切換 */}
      {all.length > 1 && (
        <div className="mb-4 flex gap-2 overflow-x-auto">
          {all.map((s) => (
            <Link
              key={s.id}
              href={s.id === current.id ? "/history" : `/history?season=${s.id}`}
              className={`rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap ${
                s.id === season.id ? "bg-brand-500 text-white" : "surface"
              }`}
            >
              {s.name}
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-6">
        {/* 統計 */}
        <section className="surface grid grid-cols-3 gap-2 p-5 lg:grid-cols-1 lg:gap-4">
          <div>
            <p className="text-muted text-xs">餘額</p>
            <p className="text-2xl font-black text-brand-600 tabular-nums lg:text-4xl">{balance}</p>
          </div>
          <div>
            <p className="text-muted text-xs">累計獲得</p>
            <p className="text-2xl font-bold tabular-nums lg:text-3xl">{earned}</p>
          </div>
          <div>
            <p className="text-muted text-xs">累計兌換</p>
            <p className="text-2xl font-bold tabular-nums lg:text-3xl">{-spent}</p>
          </div>
        </section>

        {/* 列表 */}
        <section className="surface p-5">
          {entries.length === 0 ? (
            <p className="text-muted text-sm">這個賽季尚無紀錄</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {entries.map((e) => (
                <EntryRow key={e.id} entry={e} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
