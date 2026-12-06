import type { Metadata } from "next";
import { ClaimStatusBadge } from "@/components/ClaimStatusBadge";
import { PageHeader } from "@/components/PageHeader";
import { listPendingClaims, listRecentReviewed } from "@/lib/claims";
import { fmtDateTime } from "@/lib/period";
import { isPlayerClaimsEnabled } from "@/lib/settings";
import { listPendingEntries } from "@/lib/tournaments";
import { EntryReviewItem } from "./EntryReviewItem";
import { ReviewItem } from "./ReviewItem";

export const metadata: Metadata = { title: "審核" };

export default async function ReviewsPage() {
  const [pending, recent, enabled, pendingEntries] = await Promise.all([
    listPendingClaims(),
    listRecentReviewed(),
    isPlayerClaimsEnabled(),
    listPendingEntries(),
  ]);

  return (
    <>
      <PageHeader title="審核" description="玩家回報的賽事成績與申報任務，確認後入帳" />

      {/* 賽事成績 */}
      <section className="surface mb-4 p-5 lg:mb-6">
        <h2 className="mb-1 font-bold">賽事成績待審（{pendingEntries.length}）</h2>
        <p className="text-muted mb-2 text-xs">玩家自行報名後回報的成績；核准時可更正勝場／完賽，核准後才入帳並結算門檻。</p>
        {pendingEntries.length === 0 ? (
          <p className="text-muted text-sm">沒有待審成績</p>
        ) : (
          <ul className="divide-y divide-(--border)">
            {pendingEntries.map((e) => (
              <EntryReviewItem
                key={e.id}
                entryId={e.id}
                displayName={e.displayName}
                trainerNo={e.trainerNo}
                typeName={e.typeName}
                name={e.name}
                heldOn={e.heldOn}
                bonusHp={e.bonusHp}
                wins={e.wins}
                completed={e.completed}
                reportedAt={e.reportedAt ? fmtDateTime(e.reportedAt) : "—"}
              />
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <section className="surface p-5">
          <h2 className="mb-1 font-bold">任務申報待審（{pending.length}）</h2>
          <p className="text-muted mb-2 text-xs">
            核准會依任務規則記點；週期上限已滿時需填覆寫理由。
            {!enabled && <span className="text-amber-600">（玩家線上申報目前關閉，管理者可在「管理」開啟）</span>}
          </p>
          {pending.length === 0 ? (
            <p className="text-muted text-sm">沒有待審申報</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {pending.map((c) => (
                <ReviewItem
                  key={c.id}
                  claimId={c.id}
                  displayName={c.displayName}
                  trainerNo={c.trainerNo}
                  missionName={c.missionName}
                  missionHp={c.missionHp}
                  occurredOn={c.occurredOn}
                  note={c.note}
                  submittedAt={fmtDateTime(c.createdAt)}
                />
              ))}
            </ul>
          )}
        </section>

        <section className="surface p-5">
          <h2 className="mb-3 font-bold">最近處理</h2>
          {recent.length === 0 ? (
            <p className="text-muted text-sm">尚無紀錄</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {recent.map((c) => (
                <li key={c.id} className="py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-medium">
                      {c.displayName}・{c.missionName}
                    </p>
                    <ClaimStatusBadge status={c.status} />
                  </div>
                  <p className="text-muted text-xs">
                    {c.reviewedAt && fmtDateTime(c.reviewedAt)}・{c.reviewerName}
                    {c.reviewNote && `・${c.reviewNote}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
