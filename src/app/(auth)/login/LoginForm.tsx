"use client";

import { useActionState } from "react";
import { login } from "../actions";
import { FormError, SubmitButton } from "@/components/Form";

export function LoginForm() {
  const [state, action] = useActionState(login, null);

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">訓練家編號或 Email</span>
        <input
          name="identifier"
          className="input"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="tw48375877 或 Email"
          defaultValue={state?.fields?.identifier}
          required
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">密碼</span>
        <input name="password" type="password" className="input" autoComplete="current-password" required />
      </label>
      <FormError message={state?.error} />
      <SubmitButton>登入</SubmitButton>
    </form>
  );
}
