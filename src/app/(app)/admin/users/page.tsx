import type { Metadata } from "next";
import Link from "next/link";
import { AdminFlash } from "@/components/AdminFlash";
import { ROLES } from "@/db/schema";
import { getUserForAdmin, listUsers } from "@/lib/admin";
import { ROLE_LABEL, requireUser } from "@/lib/auth";
import { fmtDateTime } from "@/lib/period";
import { saveUserAction } from "../actions";
import { ResetPasswordButton } from "./ResetPasswordButton";

export const metadata: Metadata = { title: "使用者" };

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; edit?: string; saved?: string; error?: string }>;
}) {
  const me = await requireUser();
  const sp = await searchParams;
  const q = sp.q ?? "";
  const [list, editing] = await Promise.all([listUsers(q), sp.edit ? getUserForAdmin(Number(sp.edit)) : Promise.resolve(undefined)]);
  const withQ = (href: string) => (q ? `${href}&q=${encodeURIComponent(q)}` : href);

  return (
    <>
      <AdminFlash saved={sp.saved} error={sp.error} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <section className="surface overflow-hidden">
          <form className="flex gap-2 px-5 py-4" action="/admin/users">
            <input name="q" className="input" defaultValue={q} placeholder="搜尋編號、暱稱或 Email" autoCapitalize="none" />
            <button type="submit" className="btn btn-ghost shrink-0">
              搜尋
            </button>
          </form>
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs dark:bg-stone-900">
              <tr>
                <th className="px-5 py-2 font-semibold">訓練家</th>
                <th className="hidden px-2 py-2 font-semibold md:table-cell">Email</th>
                <th className="px-2 py-2 font-semibold">角色</th>
                <th className="px-2 py-2 font-semibold">綁定</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--border)">
              {list.map((u) => (
                <tr key={u.id} className={editing?.id === u.id ? "bg-brand-50/60 dark:bg-brand-900/20" : ""}>
                  <td className="px-5 py-2.5">
                    <Link href={withQ(`/admin/users?edit=${u.id}`)} className="font-medium hover:text-brand-600">
                      {u.displayName}
                    </Link>
                    <p className="text-muted font-mono text-xs">{u.trainerNo}</p>
                  </td>
                  <td className="text-muted hidden px-2 py-2.5 text-xs break-all md:table-cell">{u.email}</td>
                  <td className="px-2 py-2.5 text-xs">{ROLE_LABEL[u.role]}</td>
                  <td className="px-2 py-2.5 text-xs">
                    {u.isBound ? <span className="text-accent-600">已綁定</span> : <span className="text-amber-700">未綁定</span>}
                    {u.mustChangePassword && <span className="text-muted block text-[11px]">臨時密碼</span>}
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-muted px-5 py-6 text-center text-sm">
                    找不到符合的使用者
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {!q && <p className="text-muted px-5 py-2 text-xs">顯示最近註冊的 50 位；用搜尋找其他人。</p>}
        </section>

        {editing && (
          <section className="surface flex flex-col gap-4 p-5 lg:sticky lg:top-6 lg:self-start">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">編輯使用者</h2>
              <Link href={q ? `/admin/users?q=${encodeURIComponent(q)}` : "/admin/users"} className="text-muted text-sm">
                關閉
              </Link>
            </div>
            <p className="text-muted text-xs">
              {editing.email}・註冊於 {fmtDateTime(editing.createdAt)}
            </p>
            <form action={saveUserAction} className="flex flex-col gap-3">
              <input type="hidden" name="id" value={editing.id} />
              <input type="hidden" name="q" value={q} />
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">暱稱</span>
                <input name="displayName" className="input" defaultValue={editing.displayName} maxLength={30} required />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">訓練家編號</span>
                <input name="trainerNo" className="input font-mono" defaultValue={editing.trainerNo} autoCapitalize="none" pattern="[A-Za-z]{2}[0-9]{8}" required />
                <span className="text-muted text-xs">修正會留在操作紀錄</span>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">角色</span>
                <select name="role" className="input" defaultValue={editing.role} disabled={editing.id === me.id}>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
                {editing.id === me.id && <span className="text-muted text-xs">不能更改自己的角色</span>}
              </label>
              {editing.id === me.id && <input type="hidden" name="role" value={editing.role} />}
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="isBound" defaultChecked={editing.isBound} className="h-5 w-5 accent-brand-500" />
                已在櫃台核對編號（綁定）
              </label>
              <button type="submit" className="btn btn-primary">
                儲存
              </button>
            </form>
            <div className="border-t border-default pt-4">
              <ResetPasswordButton userId={editing.id} name={editing.displayName} />
            </div>
          </section>
        )}
      </div>
    </>
  );
}
