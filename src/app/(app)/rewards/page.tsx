import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";
import { getBalance } from "@/lib/ledger";
import { listRewardCatalog } from "@/lib/rewards";
import { getCurrentSeason } from "@/lib/seasons";

export const metadata: Metadata = { title: "獎勵目錄" };

export default async function RewardsPage() {
  const user = await requireUser();
  const season = await getCurrentSeason();
  const [balance, catalog] = await Promise.all([getBalance(user.id, season.id), listRewardCatalog()]);

  return (
    <>
      <PageHeader
        title="獎勵目錄"
        description="到櫃台出示 QR 即可兌換"
        action={
          <div className="surface shrink-0 px-4 py-2 text-right">
            <p className="text-muted text-xs">目前 HP</p>
            <p className="text-2xl font-black text-brand-600 tabular-nums">{balance}</p>
          </div>
        }
      />

      <div className="flex flex-col gap-4">
        {catalog.map((tier) => (
          <section key={tier.id} className="surface p-5">
            <h2 className="mb-3 font-bold">{tier.name}</h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {tier.rewards.map((r) => {
                const soldOut = r.stock != null && r.stock <= 0;
                const affordable = balance >= r.costHp && !soldOut;
                const diff = r.costHp - balance;
                return (
                  <li
                    key={r.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                      affordable ? "border-accent-500/60 bg-accent-500/5" : "border-default"
                    } ${soldOut ? "opacity-60" : ""}`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{r.name}</p>
                      <p className="text-muted text-xs">
                        {soldOut ? "已兌完" : affordable ? "可兌換" : `還差 ${diff} HP`}
                        {r.stock != null && r.stock > 0 && r.stock <= 5 && `・剩 ${r.stock}`}
                        {r.note && `・${r.note}`}
                      </p>
                    </div>
                    <span className={`shrink-0 font-mono font-bold tabular-nums ${affordable ? "text-accent-600" : "text-brand-600"}`}>
                      {r.costHp} HP
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
