import type { Metadata } from "next";
import Link from "next/link";
import { AdminFlash } from "@/components/AdminFlash";
import { adminOverview } from "@/lib/admin";
import { getCurrentSeason } from "@/lib/seasons";
import { getAttributeOfMonth, isPlayerClaimsEnabled } from "@/lib/settings";
import { saveSettingsAction } from "./actions";

export const metadata: Metadata = { title: "管理" };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { saved, error } = await searchParams;
  const [o, season, claimsEnabled, attribute] = await Promise.all([adminOverview(), getCurrentSeason(), isPlayerClaimsEnabled(), getAttributeOfMonth()]);

  const Stat = ({ label, value, href }: { label: string; value: React.ReactNode; href?: string }) => {
    const inner = (
      <>
        <p className="text-muted text-xs">{label}</p>
        <p className="text-2xl font-black tabular-nums">{value}</p>
      </>
    );
    return href ? (
      <Link href={href} className="surface block p-4 hover:border-brand-300">
        {inner}
      </Link>
    ) : (
      <div className="surface p-4">{inner}</div>
    );
  };

  return (
    <>
      <AdminFlash saved={saved} error={error} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="訓練家（已綁定）" value={<>{o.users} <span className="text-muted text-base font-medium">/ {o.bound}</span></>} href="/admin/users" />
          <Stat label="待審申報" value={o.pendingClaims} href="/reviews" />
          <Stat label="啟用任務" value={o.missions} href="/admin/missions" />
          <Stat label="啟用獎勵" value={o.rewards} href="/admin/rewards" />
          <Stat label="賽事類型" value={o.tournamentTypes} href="/admin/tournament-types" />
          <Stat label="目前賽季" value={<span className="text-lg">{season.name}</span>} href="/admin/seasons" />
        </section>

        <section className="surface p-5">
          <h2 className="mb-3 font-bold">設定</h2>
          <form action={saveSettingsAction} className="flex flex-col gap-4">
            <label className="flex items-start gap-3">
              <input type="checkbox" name="playerClaimsEnabled" defaultChecked={claimsEnabled} className="mt-0.5 h-5 w-5 accent-brand-500" />
              <span>
                <span className="block text-sm font-medium">開放玩家自行申報任務</span>
                <span className="text-muted block text-xs">關閉時玩家的「申報」頁只顯示提示；已送出的待審申報仍可在「審核」處理</span>
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium">當月屬性</span>
              <input name="attributeOfMonth" className="input" defaultValue={attribute} placeholder="例如：水、火、雷" maxLength={20} />
              <span className="text-muted text-xs">顯示在玩家首頁；留空表示本月沒有屬性任務</span>
            </label>
            <button type="submit" className="btn btn-primary self-start">
              儲存設定
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
