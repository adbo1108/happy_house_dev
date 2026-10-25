import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "登入" };

export default function LoginPage() {
  return (
    <div className="surface p-6">
      <LoginForm />
      <p className="text-muted mt-6 text-center text-sm">
        還沒有帳號？{" "}
        <Link href="/register" className="font-semibold text-brand-600">
          註冊訓練家
        </Link>
      </p>
    </div>
  );
}
