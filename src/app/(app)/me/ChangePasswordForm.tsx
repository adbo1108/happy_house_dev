"use client";

import { useActionState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { changePassword, type PasswordState } from "./actions";

export function ChangePasswordForm() {
  const [state, action] = useActionState<PasswordState, FormData>(changePassword, null);

  if (state?.ok) {
    return (
      <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
        ✓ 密碼已更新
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">目前密碼</span>
        <input name="current" type="password" className="input" autoComplete="current-password" required />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">新密碼（至少 8 碼）</span>
        <input name="next" type="password" className="input" autoComplete="new-password" minLength={8} required />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">再輸入一次新密碼</span>
        <input name="confirm" type="password" className="input" autoComplete="new-password" minLength={8} required />
      </label>
      <FormError message={state?.error} />
      <SubmitButton>更新密碼</SubmitButton>
    </form>
  );
}
