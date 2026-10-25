"use client";

import { useActionState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { resetPasswordAction, type ResetState } from "../actions";

/** 重設為臨時密碼並只顯示一次 */
export function ResetPasswordButton({ userId, name }: { userId: number; name: string }) {
  const [state, action] = useActionState<ResetState, FormData>(resetPasswordAction, null);

  if (state?.tempPassword) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-700 dark:bg-amber-950/30">
        <p className="font-medium text-amber-900 dark:text-amber-200">{name} 的臨時密碼（只顯示這一次）</p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-wider select-all">{state.tempPassword}</p>
        <p className="text-muted mt-1 text-xs">請當面告知玩家；下次登入會被要求立刻更改。該帳號所有裝置已登出。</p>
      </div>
    );
  }

  return (
    <form
      action={action}
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        if (!window.confirm(`要重設 ${name} 的密碼嗎？會產生一組臨時密碼並登出其所有裝置。`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={userId} />
      <FormError message={state?.error} />
      <SubmitButton className="btn btn-ghost">重設密碼</SubmitButton>
    </form>
  );
}
