import { requireUser, hasRole, ROLE_LABEL } from "@/lib/auth";
import { BottomNav } from "@/components/BottomNav";
import { StaffBar } from "@/components/StaffBar";
import { logout } from "@/app/(auth)/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const isStaff = hasRole(user, "staff");

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-default bg-(--bg)/90 backdrop-blur">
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
        {isStaff && <StaffBar isAdmin={hasRole(user, "admin")} />}
      </header>

      <main className="mx-auto w-full max-w-md px-4 py-4">{children}</main>

      <BottomNav />
    </>
  );
}
