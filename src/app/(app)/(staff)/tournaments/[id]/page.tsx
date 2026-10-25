import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { fmtDateTime } from "@/lib/period";
import { getTournamentDetail, listBoundPlayers } from "@/lib/tournaments";
import { AddEntries } from "./AddEntries";
import { RemoveEntryButton } from "./RemoveEntryButton";

export const metadata: Metadata = { title: "賽事" };

export default async function TournamentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const { created } = await searchParams;
  const t = await getTournamentDetail(Number(id));
  if (!t) notFound();
  const players = await listBoundPlayers();

  const totalPoints = t.entries.reduce((s, e) => s + e.points, 0);
  const activeAwards = t.awards.filter((a) => a.reversedById == null);

  return (
    <>
      <Link href="/tournaments" className="text-muted mb-3 inline-block text-sm hover:text-brand-600">
        ← 賽事列表
      </Link>
      <PageHeader
        title={`${t.typeName}${t.name ? `・${t.name}` : ""}`}
        description={`${t.heldOn}・${t.createdByName} 於 ${fmtDateTime(t.createdAt)} 記錄`}
      />

      {created && (
        <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          ✓ 賽事已建立，{t.entries.length} 位參賽者共 +{totalPoints} HP
          {activeAwards.length > 0 && `，另有 ${activeAwards.length} 筆門檻獎勵自動入帳`}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <div className="flex flex-col gap-4">
          {/* 參賽者 */}
          <section className="surface overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="font-bold">參賽者（{t.entries.length}）</h2>
              <span className="text-muted text-sm tabular-nums">本場共 +{totalPoints} HP</span>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs dark:bg-stone-900">
                <tr>
                  <th className="px-5 py-2 font-semibold">訓練家</th>
                  <th className="px-2 py-2 text-center font-semibold">勝場</th>
                  <th className="px-2 py-2 text-center font-semibold">完賽</th>
                  <th className="px-2 py-2 text-right font-semibold">HP</th>
                  <th className="w-12 px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-(--border)">
                {t.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="px-5 py-2.5">
                      <Link href={`/counter/${e.trainerNo}`} className="font-medium hover:text-brand-600">
                        {e.displayName}
                      </Link>
                      <p className="text-muted font-mono text-xs">{e.trainerNo}</p>
                    </td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{e.wins}</td>
                    <td className="px-2 py-2.5 text-center">{e.completed ? "✓" : <span className="text-muted">—</span>}</td>
                    <td className="px-2 py-2.5 text-right font-mono font-bold text-accent-600 tabular-nums">+{e.points}</td>
                    <td className="px-2 py-2.5 text-right">
                      <RemoveEntryButton entryId={e.id} tournamentId={t.id} name={e.displayName} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* 補登 */}
          <section className="surface p-5">
            <h2 className="mb-1 font-bold">補登參賽者</h2>
            <p className="text-muted mb-3 text-xs">漏記的人在這裡補；填錯勝場請先移除再補登。</p>
            <AddEntries tournamentId={t.id} players={players} exclude={t.entries.map((e) => e.userId)} />
          </section>
        </div>

        {/* 門檻獎勵 */}
        <section className="surface p-5">
          <h2 className="mb-1 font-bold">這場觸發的門檻獎勵</h2>
          <p className="text-muted mb-3 text-xs">系統依本週／本月累計自動入帳</p>
          {t.awards.length === 0 ? (
            <p className="text-muted text-sm">無</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {t.awards.map((a) => {
                const voided = a.reversedById != null;
                return (
                  <li key={a.id} className={`flex items-center justify-between gap-3 py-2.5 ${voided ? "opacity-60" : ""}`}>
                    <div className="min-w-0">
                      <p className={`text-sm font-medium ${voided ? "line-through" : ""}`}>
                        {a.displayName}・{a.missionName}
                      </p>
                      <p className="text-muted text-xs">
                        {a.note}
                        {voided && <span className="ml-1 text-red-600">已撤銷</span>}
                      </p>
                    </div>
                    <span className={`font-mono font-bold text-violet-600 tabular-nums ${voided ? "line-through" : ""}`}>+{a.delta}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
