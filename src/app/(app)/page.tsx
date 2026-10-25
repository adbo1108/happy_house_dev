import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCurrentSeason } from "@/lib/seasons";
import { countPendingClaims } from "@/lib/claims";
import { getBalance, listEntries } from "@/lib/ledger";
import { todayTaipei } from "@/lib/period";
import { getProgress } from "@/lib/settlement";
import { getAttributeOfMonth } from "@/lib/settings";
import { EntryRow } from "@/components/EntryRow";
import { ProgressList } from "@/components/ProgressList";
import { QrCode } from "@/components/QrCode";

export default async function HomePage() {
  const user = await requireUser();
  const season = await getCurrentSeason();
  const [balance, recent, progress, pendingClaims, attribute] = await Promise.all([
    getBalance(user.id, season.id),
    listEntries(user.id, season.id, 8),
    getProgress(user.id, todayTaipei()),
    countPendingClaims(user.id),
    getAttributeOfMonth(),
  ]);

  return (
    // 手機單欄；桌機左欄（餘額 + QR）/ 右欄（進度 + 明細）
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-6">
      <div className="flex flex-col gap-4">
        {/* 餘額 */}
        <section className="surface relative overflow-hidden p-6 text-center">
          <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full bg-brand-100 dark:bg-brand-900/30" />
          <p className="text-muted relative text-sm">{season.name}・目前 HP</p>
          <p className="relative mt-1 text-6xl font-black tracking-tight text-brand-600 lg:text-7xl">{balance}</p>
          <p className="text-muted relative mt-2 text-sm">
            {user.displayName}・<span className="font-mono">{user.trainerNo}</span>
          </p>
        </section>

        {attribute && (
          <section className="rounded-2xl border border-sky-300 bg-sky-50 px-4 py-3 text-sm text-sky-900 dark:border-sky-700 dark:bg-sky-950/40 dark:text-sky-200">
            <span className="font-semibold">本月屬性：{attribute}</span>
            <span className="ml-1">— 使用{attribute}屬性牌組拿到至少一勝，可申報「屬性月」+3 HP</span>
          </section>
        )}

        {pendingClaims > 0 && (
          <Link href="/claims" className="surface block px-4 py-3 text-sm">
            ✎ 你有 <span className="font-semibold text-brand-600">{pendingClaims}</span> 筆申報等待店員審核 →
          </Link>
        )}

        {/* 綁定提示 */}
        {!user.isBound && (
          <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="font-semibold">尚未完成櫃台核對</p>
            <p className="mt-1">請到櫃台出示下方 QR code，店員核對你的訓練家編號後就能開始累點。</p>
          </section>
        )}

        {/* QR */}
        <section className="surface flex flex-col items-center gap-3 p-6">
          <QrCode value={user.trainerNo} />
          <p className="text-muted text-sm">櫃台記點、兌換時出示此 QR</p>
        </section>
      </div>

      <div className="flex flex-col gap-4">
        {/* 門檻任務進度 */}
        <section className="surface p-5">
          <h2 className="mb-3 font-bold">門檻任務進度</h2>
          {progress.week.tournaments === 0 && progress.month.tournaments === 0 ? (
            <p className="text-muted mb-3 text-sm">參加比賽後，這裡會顯示你離週／月門檻獎勵還差幾場。</p>
          ) : null}
          <ProgressList progress={progress} />
        </section>

        {/* 最近異動 */}
        <section className="surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">最近異動</h2>
            <Link href="/history" className="text-sm font-medium text-brand-600">
              全部
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-muted text-sm">尚無紀錄</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {recent.map((e) => (
                <EntryRow key={e.id} entry={e} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
