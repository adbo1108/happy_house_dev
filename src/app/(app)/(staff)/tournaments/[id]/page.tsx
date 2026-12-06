import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EntryStatusBadge } from "@/components/EntryStatusBadge";
import { PageHeader } from "@/components/PageHeader";
import { QrCode } from "@/components/QrCode";
import { fmtDateTime } from "@/lib/period";
import { getTournamentDetail, listBoundPlayers } from "@/lib/tournaments";
import { setTournamentStatusAction } from "../actions";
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

  const approved = t.entries.filter((e) => e.status === "approved");
  const pending = t.entries.filter((e) => e.status === "pending");
  const totalPoints = approved.reduce((s, e) => s + e.points, 0);
  const activeAwards = t.awards.filter((a) => a.reversedById == null);
  const isOpen = t.status === "open";

  // 掃桌上 QR → 開啟玩家報名頁並帶入報名碼
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "https";
  const joinUrl = t.joinCode && host ? `${proto}://${host}/events?code=${t.joinCode}` : "";

  return (
    <>
      <Link href="/tournaments" className="text-muted mb-3 inline-block text-sm hover:text-brand-600">
        ← 賽事列表
      </Link>
      <PageHeader
        title={`${t.typeName}${t.name ? `・${t.name}` : ""}`}
        description={`${t.heldOn}・${t.createdByName} 於 ${fmtDateTime(t.createdAt)} 建立`}
      />

      {created && (
        <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          ✓ 賽事已建立。
          {approved.length > 0
            ? `已記錄 ${approved.length} 位參賽者共 +${totalPoints} HP${activeAwards.length > 0 ? `，另有 ${activeAwards.length} 筆門檻獎勵` : ""}。`
            : "把下方報名碼給玩家，或請玩家在「賽事」頁找到這場自行報名。"}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <div className="flex flex-col gap-4">
          {/* 參賽者 */}
          <section className="surface overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="font-bold">參賽者（{t.entries.length}）</h2>
              <span className="text-muted text-sm tabular-nums">已入帳共 +{totalPoints} HP</span>
            </div>
            {pending.length > 0 && (
              <p className="mx-5 mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                有 {pending.length} 筆玩家回報的成績待審，到{" "}
                <Link href="/reviews" className="font-semibold underline">
                  審核
                </Link>{" "}
                核准後才入帳。
              </p>
            )}
            {t.entries.length === 0 ? (
              <p className="text-muted px-5 pb-5 text-sm">尚無參賽者。玩家報名後會出現在這裡。</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-stone-50 text-left text-xs dark:bg-stone-900">
                  <tr>
                    <th className="px-5 py-2 font-semibold">訓練家</th>
                    <th className="px-2 py-2 text-center font-semibold">狀態</th>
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
                      <td className="px-2 py-2.5 text-center">
                        <EntryStatusBadge status={e.status} />
                      </td>
                      <td className="px-2 py-2.5 text-center tabular-nums">{e.status === "approved" ? e.wins : "—"}</td>
                      <td className="px-2 py-2.5 text-center">
                        {e.status === "approved" ? e.completed ? "✓" : <span className="text-muted">—</span> : <span className="text-muted">—</span>}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono font-bold text-accent-600 tabular-nums">
                        {e.status === "approved" ? `+${e.points}` : <span className="text-muted">—</span>}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <RemoveEntryButton entryId={e.id} tournamentId={t.id} name={e.displayName} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* 補登（店員直接記、立即入帳） */}
          <section className="surface p-5">
            <h2 className="mb-1 font-bold">直接記錄參賽者</h2>
            <p className="text-muted mb-3 text-xs">店員當場幫忙記的人會直接入帳（跳過玩家回報與審核）；填錯勝場請先移除再記。</p>
            <AddEntries tournamentId={t.id} players={players} exclude={t.entries.map((e) => e.userId)} />
          </section>
        </div>

        <div className="flex flex-col gap-4">
          {/* 報名資訊 */}
          <section className="surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">報名</h2>
              <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${isOpen ? "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200" : "bg-stone-200 text-stone-600 dark:bg-stone-700 dark:text-stone-300"}`}>
                {isOpen ? "招募中" : "已截止"}
              </span>
            </div>

            {isOpen ? (
              <>
                <p className="text-muted mb-2 text-xs">玩家在「賽事」頁找得到這場，或用報名碼 / 掃 QR 加入：</p>
                <p className="mb-3 text-center font-mono text-3xl font-bold tracking-[0.3em] text-brand-600">{t.joinCode}</p>
                {joinUrl && (
                  <div className="mb-3 flex justify-center">
                    <QrCode value={joinUrl} size={160} />
                  </div>
                )}
              </>
            ) : (
              <p className="text-muted mb-3 text-sm">已截止報名，玩家無法再自行加入。</p>
            )}

            <form action={setTournamentStatusAction}>
              <input type="hidden" name="tournamentId" value={t.id} />
              <input type="hidden" name="status" value={isOpen ? "closed" : "open"} />
              <button type="submit" className="btn btn-ghost w-full text-sm">
                {isOpen ? "截止報名" : "重新開放報名"}
              </button>
            </form>
          </section>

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
      </div>
    </>
  );
}
