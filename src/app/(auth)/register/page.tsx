import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "註冊" };

export default function RegisterPage() {
  return (
    <div className="surface p-6">
      <h2 className="mb-4 text-lg font-bold">註冊訓練家帳號</h2>
      <RegisterForm />
      <p className="text-muted mt-6 text-center text-sm">
        已經有帳號？{" "}
        <Link href="/login" className="font-semibold text-brand-600">
          登入
        </Link>
      </p>
    </div>
  );
}
