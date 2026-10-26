import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-8 text-center">
        <img src="/images/joy-house-logo.png" alt="快樂小屋 JOY HOUSE" className="mx-auto mb-4 h-36 w-auto" />
        <h1 className="text-2xl font-bold">HP 存摺</h1>
        <p className="text-muted mt-1 text-sm">你的每次挑戰、勝利與任務，都化為 Happy Point</p>
      </div>
      {children}
    </main>
  );
}
