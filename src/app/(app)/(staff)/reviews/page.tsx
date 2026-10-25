import type { Metadata } from "next";
import { ClaimStatusBadge } from "@/components/ClaimStatusBadge";
import { PageHeader } from "@/components/PageHeader";
import { listPendingClaims, listRecentReviewed } from "@/lib/claims";
import { fmtDateTime } from "@/lib/period";
import { isPlayerClaimsEnabled } from "@/lib/settings";
import { ReviewItem } from "./ReviewItem";

export const metadata: Metadata = { title: "申報審核" };

export default async function ReviewsPage() {
  const [pending, recent, enabled] = await Promise.all([listPendingClaims(), listRecentReviewed(), isPlayerClaimsEnabled()]);

  return (
    <>
      <PageHeader
        title="申報審核"
        description={enabled ? "玩家自行申報的任務，確認後入帳" : "玩家申報功能目前關閉（管理者可在「管理」開啟）"}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <section className="surface p-5">
          <h2 className="mb-1 font-bold">待審（{pending.length}）</h2>
          <p className="text-muted mb-2 text-xs">核准會依任務規則記點；週期上限已滿時需填覆寫理由。</p>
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
