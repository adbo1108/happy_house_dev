import type { Metadata } from "next";
import { ClaimStatusBadge } from "@/components/ClaimStatusBadge";
import { PageHeader } from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";
import { listClaimableMissions, listClaimsForUser } from "@/lib/claims";
import { fmtDateTime, fmtShort, todayTaipei } from "@/lib/period";
import { getCurrentSeason } from "@/lib/seasons";
import { isPlayerClaimsEnabled } from "@/lib/settings";
import { cancelClaimAction } from "./actions";
import { ClaimForm } from "./ClaimForm";

export const metadata: Metadata = { title: "任務申報" };

export default async function ClaimsPage() {
  const user = await requireUser();
  const [enabled, missions, mine, season] = await Promise.all([
    isPlayerClaimsEnabled(),
    listClaimableMissions(),
    listClaimsForUser(user.id),
    getCurrentSeason(),
  ]);

  return (
    <>
      <PageHeader title="任務申報" description="完成任務後自行申報，店員確認後入帳" />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-6">
        <section className="surface p-5">
          <h2 className="mb-3 font-bold">提出申報</h2>
          {!enabled ? (
            <p className="text-muted text-sm">目前未開放線上申報，完成任務請直接到櫃台由店員記錄。</p>
          ) : !user.isBound ? (
            <p className="text-muted text-sm">請先到櫃台完成編號核對，綁定後才能申報。</p>
          ) : missions.length === 0 ? (
            <p className="text-muted text-sm">目前沒有可申報的任務。</p>
          ) : (
            <ClaimForm
              missions={missions.map((m) => ({ id: m.id, name: m.name, hp: m.hp, description: m.description, period: m.period, maxPerPeriod: m.maxPerPeriod }))}
              today={todayTaipei()}
              seasonStart={season.startsOn}
            />
          )}
        </section>

        <section className="surface p-5">
          <h2 className="mb-3 font-bold">我的申報</h2>
          {mine.length === 0 ? (
            <p className="text-muted text-sm">尚無申報</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {mine.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-medium">{c.missionName}</p>
                      <ClaimStatusBadge status={c.status} />
                    </div>
                    <p className="text-muted mt-0.5 text-xs">
                      {fmtShort(c.occurredOn)}・送出 {fmtDateTime(c.createdAt)}
                    </p>
                    {c.note && <p className="text-muted mt-0.5 text-xs">{c.note}</p>}
                    {c.reviewNote && c.status === "rejected" && (
                      <p className="mt-0.5 text-xs text-red-700 dark:text-red-300">駁回理由：{c.reviewNote}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="font-mono text-sm font-bold text-brand-600">+{c.missionHp}</span>
                    {c.status === "pending" && (
                      <form action={cancelClaimAction}>
                        <input type="hidden" name="claimId" value={c.id} />
                        <button type="submit" className="text-muted text-xs underline-offset-2 hover:underline">
                          取消
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
