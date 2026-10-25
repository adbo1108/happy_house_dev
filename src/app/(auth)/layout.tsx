import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500 text-2xl font-black text-white shadow-lg shadow-brand-500/30">
          HP
        </div>
        <h1 className="text-2xl font-bold">快樂小屋 HP 存摺</h1>
        <p className="text-muted mt-1 text-sm">你的每次挑戰、勝利與任務，都化為 Happy Point</p>
      </div>
      {children}
    </main>
  );
}
