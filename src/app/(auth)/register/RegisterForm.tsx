"use client";

import { useActionState } from "react";
import { register } from "../actions";
import { FormError, SubmitButton } from "@/components/Form";

export function RegisterForm() {
  const [state, action] = useActionState(register, null);
  const f = state?.fields ?? {};

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">官方訓練家編號</span>
        <input
          name="trainerNo"
          className="input font-mono"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          inputMode="text"
          defaultValue={f.trainerNo}
          placeholder="例如 tw48375877"
          pattern="[A-Za-z]{2}[0-9]{8}"
          title="2 碼英文 + 8 碼數字"
          required
        />
        <span className="text-muted text-xs">寶可夢卡牌官方玩家編號。之後在櫃台由店員核對，核對後才能開始累點</span>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">暱稱</span>
        <input name="displayName" className="input" maxLength={30} defaultValue={f.displayName} required />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Email</span>
        <input name="email" type="email" className="input" autoComplete="email" defaultValue={f.email} required />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">密碼（至少 8 碼）</span>
        <input name="password" type="password" className="input" autoComplete="new-password" minLength={8} required />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">再輸入一次密碼</span>
        <input name="confirm" type="password" className="input" autoComplete="new-password" minLength={8} required />
      </label>
      <FormError message={state?.error} />
      <SubmitButton>建立帳號</SubmitButton>
    </form>
  );
}
