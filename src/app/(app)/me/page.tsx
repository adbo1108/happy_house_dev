import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { QrCode } from "@/components/QrCode";
import { ROLE_LABEL, requireUser } from "@/lib/auth";
import { fmtDateTime } from "@/lib/period";
import { ChangePasswordForm } from "./ChangePasswordForm";

export const metadata: Metadata = { title: "我的帳號" };

export default async function MePage({ searchParams }: { searchParams: Promise<{ change?: string }> }) {
  const user = await requireUser();
  const { change } = await searchParams;
  const forceChange = user.mustChangePassword || change === "1";

  return (
    <>
      <PageHeader title="我的帳號" />

      {forceChange && (
        <section className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-semibold">請設定新密碼</p>
          <p className="mt-1">你目前使用的是店員設定的臨時密碼，請立即更改。</p>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <section className="surface p-5">
          <h2 className="mb-3 font-bold">基本資料</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">暱稱</dt>
            <dd className="font-medium">{user.displayName}</dd>
            <dt className="text-muted">訓練家編號</dt>
            <dd className="font-mono">{user.trainerNo}</dd>
            <dt className="text-muted">Email</dt>
            <dd className="break-all">{user.email}</dd>
            <dt className="text-muted">身分</dt>
            <dd>{ROLE_LABEL[user.role]}</dd>
            <dt className="text-muted">櫃台核對</dt>
            <dd>{user.isBound ? <span className="text-accent-600">已綁定</span> : <span className="text-amber-700">尚未綁定</span>}</dd>
            <dt className="text-muted">註冊時間</dt>
            <dd>{fmtDateTime(user.createdAt)}</dd>
          </dl>
          <div className="mt-4 flex flex-col items-center gap-2 border-t border-default pt-4">
            <QrCode value={user.trainerNo} size={160} />
            <p className="text-muted text-xs">暱稱或編號有誤請洽櫃台修正</p>
          </div>
        </section>

        <section className="surface p-5">
          <h2 className="mb-3 font-bold">修改密碼</h2>
          <ChangePasswordForm />
        </section>
      </div>
    </>
  );
}
