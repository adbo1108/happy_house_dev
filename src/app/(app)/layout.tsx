import { requireUser, hasRole, ROLE_LABEL } from "@/lib/auth";
import { BottomNav } from "@/components/BottomNav";
import { StaffBar } from "@/components/StaffBar";
import { Sidebar } from "@/components/Sidebar";
import { logout } from "@/app/(auth)/actions";

/**
 * 應用殼層，依螢幕寬度切換：
 *   手機（<1024px）：頂欄 + 店員捷徑列 + 底部導覽，內容單欄 max-w-md
 *   桌機（≥1024px）：左側導覽欄 + 寬內容區 max-w-6xl
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const isStaff = hasRole(user, "staff");
  const isAdmin = hasRole(user, "admin");

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[16rem_minmax(0,1fr)]">
      <Sidebar displayName={user.displayName} roleLabel={ROLE_LABEL[user.role]} isStaff={isStaff} isAdmin={isAdmin} />

      <div className="min-w-0">
        {/* 手機頂欄 */}
        <header className="sticky top-0 z-20 border-b border-default bg-(--bg)/90 backdrop-blur lg:hidden">
          <div className="mx-auto flex h-14 w-full max-w-md items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-sm font-black text-white">
                HP
              </span>
              <span className="font-bold">快樂小屋</span>
            </div>
            <form action={logout} className="flex items-center gap-3">
              <span className="text-muted text-sm">
                {user.displayName}
                {user.role !== "player" && <span className="ml-1 text-xs">（{ROLE_LABEL[user.role]}）</span>}
              </span>
              <button type="submit" className="text-muted text-sm underline-offset-2 hover:underline">
                登出
              </button>
            </form>
          </div>
          {isStaff && <StaffBar isAdmin={isAdmin} />}
        </header>

        <main className="mx-auto w-full max-w-md px-4 py-4 pb-24 lg:max-w-6xl lg:px-8 lg:py-8 lg:pb-8">
          {user.mustChangePassword && (
            <a
              href="/me?change=1"
              className="mb-4 block rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
            >
              ⚠ 你正在使用臨時密碼，請點此設定新密碼 →
            </a>
          )}
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
