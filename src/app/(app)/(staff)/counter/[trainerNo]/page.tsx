import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EntryRow } from "@/components/EntryRow";
import { ProgressList } from "@/components/ProgressList";
import { ROLE_LABEL } from "@/lib/auth";
import { getBalance, listEntries, canReverse } from "@/lib/ledger";
import { groupByCategory, listManualMissions } from "@/lib/missions";
import { todayTaipei } from "@/lib/period";
import { getCurrentSeason } from "@/lib/seasons";
import { countPendingClaims } from "@/lib/claims";
import { listRewardCatalog } from "@/lib/rewards";
import { getProgress } from "@/lib/settlement";
import { findUserByTrainerNo } from "@/lib/users";
import { bindUserAction } from "../actions";
import { RecordPanel } from "./RecordPanel";
import { RedeemPanel } from "./RedeemPanel";
import { ReverseButton } from "./ReverseButton";

export const metadata: Metadata = { title: "櫃台" };

export default async function PlayerCounterPage({ params }: { params: Promise<{ trainerNo: string }> }) {
  const { trainerNo } = await params;
  const player = await findUserByTrainerNo(trainerNo);
  if (!player) notFound();

  const season = await getCurrentSeason();
  const [balance, entries, missions, progress, catalog, pendingClaims] = await Promise.all([
    getBalance(player.id, season.id),
    listEntries(player.id, season.id, 30),
    listManualMissions(),
    getProgress(player.id, todayTaipei()),
    listRewardCatalog(),
    countPendingClaims(player.id),
  ]);

  return (
    <>
      <Link href="/counter" className="text-muted mb-3 inline-block text-sm hover:text-brand-600">
        ← 回櫃台
      </Link>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <div className="flex flex-col gap-4">
          {/* 玩家卡 */}
          <section className="surface flex items-center justify-between gap-4 p-5">
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold">
                {player.displayName}
                {player.role !== "player" && <span className="text-muted ml-1 text-sm">（{ROLE_LABEL[player.role]}）</span>}
              </h1>
              <p className="text-muted font-mono text-sm">{player.trainerNo}</p>
              <div className="mt-2">
                {player.isBound ? (
                  <span className="text-xs text-accent-600">✓ 已綁定</span>
                ) : (
                  <form action={bindUserAction} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="userId" value={player.id} />
                    <input type="hidden" name="trainerNo" value={player.trainerNo} />
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                      未綁定
                    </span>
                    <button type="submit" className="btn btn-primary px-3 py-1.5 text-sm">
                      核對編號無誤，綁定
                    </button>
                  </form>
                )}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-muted text-xs">{season.name}</p>
              <p className="text-4xl font-black text-brand-600 tabular-nums">{balance}</p>
              <p className="text-muted text-xs">HP</p>
              {pendingClaims > 0 && (
                <Link href="/reviews" className="mt-1 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                  {pendingClaims} 筆申報待審
                </Link>
              )}
            </div>
          </section>

          {/* 門檻進度 */}
          <section className="surface p-5">
            <h2 className="mb-3 font-bold">門檻任務進度</h2>
            <ProgressList progress={progress} compact />
          </section>

          {/* 記點 */}
          <section className="surface p-5">
            <h2 className="mb-3 font-bold">記點</h2>
            {player.isBound ? (
              <RecordPanel
                userId={player.id}
                trainerNo={player.trainerNo}
                groups={groupByCategory(missions).map((g) => ({
                  category: g.category,
                  items: g.items.map((m) => ({
                    id: m.id,
                    name: m.name,
                    hp: m.hp,
                    relatedHp: m.relatedHp,
                    period: m.period,
                    maxPerPeriod: m.maxPerPeriod,
                    description: m.description,
                  })),
                }))}
                today={todayTaipei()}
                seasonStart={season.startsOn}
              />
            ) : (
              <p className="text-muted text-sm">先完成綁定才能記點。</p>
            )}
          </section>

          {/* 兌換 */}
          <section className="surface p-5">
            <h2 className="mb-3 font-bold">兌換獎勵</h2>
            {player.isBound ? (
              <RedeemPanel
                userId={player.id}
                trainerNo={player.trainerNo}
                balance={balance}
                tiers={catalog.map((t) => ({
                  id: t.id,
                  name: t.name,
                  rewards: t.rewards.map((r) => ({ id: r.id, name: r.name, costHp: r.costHp, stock: r.stock, note: r.note })),
                }))}
              />
            ) : (
              <p className="text-muted text-sm">先完成綁定才能兌換。</p>
            )}
          </section>
        </div>

        {/* 明細 */}
        <section className="surface p-5">
          <h2 className="mb-1 font-bold">最近異動</h2>
          <p className="text-muted mb-2 text-xs">記錯了用「沖銷」，原筆會保留並標記。</p>
          {entries.length === 0 ? (
            <p className="text-muted text-sm">尚無紀錄</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {entries.map((e) => (
                <EntryRow
                  key={e.id}
                  entry={e}
                  showOperator
                  trailing={canReverse(e) ? <ReverseButton entryId={e.id} trainerNo={player.trainerNo} /> : undefined}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
