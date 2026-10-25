import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { QrScanner } from "@/components/QrScanner";
import { ROLE_LABEL } from "@/lib/auth";
import { TRAINER_NO_PATTERN, normalizeTrainerNo } from "@/lib/trainer-no";
import { searchUsers } from "@/lib/users";

export const metadata: Metadata = { title: "櫃台" };

export default async function CounterPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;

  // 輸入的就是完整編號 → 直接進玩家頁
  const asNo = normalizeTrainerNo(q);
  if (TRAINER_NO_PATTERN.test(asNo)) redirect(`/counter/${asNo}`);

  const results = q ? await searchUsers(q) : [];

  return (
    <>
      <PageHeader title="櫃台" description="掃 QR 或輸入編號 / 暱稱找到訓練家" />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-6">
        <section className="surface p-5">
          <h2 className="mb-3 font-bold">掃描</h2>
          <QrScanner />
        </section>

        <section className="surface p-5">
          <h2 className="mb-3 font-bold">搜尋</h2>
          <form className="flex gap-2" action="/counter">
            <input
              name="q"
              className="input"
              defaultValue={q}
              placeholder="訓練家編號或暱稱"
              autoCapitalize="none"
              autoCorrect="off"
              autoFocus
            />
            <button type="submit" className="btn btn-primary shrink-0">
              搜尋
            </button>
          </form>

          {q && (
            <div className="mt-4">
              {results.length === 0 ? (
                <p className="text-muted text-sm">找不到「{q}」</p>
              ) : (
                <ul className="divide-y divide-(--border)">
                  {results.map((u) => (
                    <li key={u.id}>
                      <Link href={`/counter/${u.trainerNo}`} className="flex items-center justify-between py-3 hover:text-brand-600">
                        <div>
                          <p className="font-medium">
                            {u.displayName}
                            {u.role !== "player" && <span className="text-muted ml-1 text-xs">（{ROLE_LABEL[u.role]}）</span>}
                          </p>
                          <p className="text-muted font-mono text-xs">{u.trainerNo}</p>
                        </div>
                        {u.isBound ? (
                          <span className="text-xs text-accent-600">已綁定</span>
                        ) : (
                          <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                            未綁定
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
