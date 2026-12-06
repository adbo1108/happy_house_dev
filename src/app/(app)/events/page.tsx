import type { Metadata } from "next";
import { EntryStatusBadge } from "@/components/EntryStatusBadge";
import { PageHeader } from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";
import { fmtShort } from "@/lib/period";
import { listEntriesForPlayer, listOpenTournamentsForPlayer } from "@/lib/tournaments";
import { cancelRegistrationAction, joinAction } from "./actions";
import { JoinByCode } from "./JoinByCode";
import { ReportForm } from "./ReportForm";

export const metadata: Metadata = { title: "賽事" };

const REPORT_CTA: Record<string, string> = { registered: "回報成績", pending: "更新成績", rejected: "重新回報" };

export default async function EventsPage() {
  const user = await requireUser();
  const [open, mine] = await Promise.all([listOpenTournamentsForPlayer(user.id), listEntriesForPlayer(user.id)]);

  return (
    <>
      <PageHeader title="賽事" description="報名招募中的賽事，賽後回報成績，店員審核後自動入帳" />

      {!user.isBound && (
        <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          請先到櫃台完成編號核對，綁定後才能報名賽事。
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        {/* 招募中 */}
        <section className="surface p-5">
          <h2 className="mb-3 font-bold">招募中的賽事</h2>
          {open.length === 0 ? (
            <p className="text-muted text-sm">目前沒有開放報名的賽事。</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {open.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {t.typeName}
                      {t.name && <span className="text-muted ml-1 font-normal">・{t.name}</span>}
                      {t.bonusHp > 0 && <span className="ml-1 font-mono text-xs text-accent-600">+{t.bonusHp}</span>}
                    </p>
                    <p className="text-muted text-xs">
                      {fmtShort(t.heldOn)}・{t.participantCount} 人報名
                    </p>
                  </div>
                  {t.myStatus ? (
                    <EntryStatusBadge status={t.myStatus} />
                  ) : user.isBound ? (
                    <form action={joinAction} className="shrink-0">
                      <input type="hidden" name="tournamentId" value={t.id} />
                      <button type="submit" className="btn btn-primary px-3 py-1.5 text-sm">
                        我要參加
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 border-t border-default pt-4">
            <p className="text-muted mb-2 text-xs">有店員給的報名碼？直接輸入加入：</p>
            <JoinByCode />
          </div>
        </section>

        {/* 我的參賽 */}
        <section className="surface p-5">
          <h2 className="mb-3 font-bold">我的參賽</h2>
          {mine.length === 0 ? (
            <p className="text-muted text-sm">尚未報名任何賽事</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {mine.map((e) => (
                <li key={e.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-medium">
                          {e.typeName}
                          {e.name && <span className="text-muted font-normal">・{e.name}</span>}
                        </p>
                        <EntryStatusBadge status={e.status} />
                      </div>
                      <p className="text-muted mt-0.5 text-xs">
                        {fmtShort(e.heldOn)}
                        {e.status === "approved" && `・${e.wins} 勝${e.completed ? "・完賽" : ""}`}
                      </p>
                      {e.status === "rejected" && e.reviewNote && (
                        <p className="mt-0.5 text-xs text-red-700 dark:text-red-300">駁回理由：{e.reviewNote}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {e.status === "approved" && <span className="font-mono text-sm font-bold text-accent-600">+{e.points}</span>}
                      {e.status === "registered" && (
                        <form action={cancelRegistrationAction}>
                          <input type="hidden" name="entryId" value={e.id} />
                          <button type="submit" className="text-muted text-xs underline-offset-2 hover:underline">
                            取消報名
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                  {e.status !== "approved" && (
                    <ReportForm entryId={e.id} wins={e.wins} completed={e.completed} cta={REPORT_CTA[e.status] ?? "回報成績"} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
