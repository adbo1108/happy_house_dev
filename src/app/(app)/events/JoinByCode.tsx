"use client";

import { useActionState, useEffect, useState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { joinByCodeAction, type EventActionState } from "./actions";

/** 用店員給的報名碼加入賽事 */
export function JoinByCode() {
  const [state, action] = useActionState<EventActionState, FormData>(joinByCodeAction, null);
  const [flash, setFlash] = useState<string>();

  useEffect(() => {
    if (state?.ok) {
      setFlash(state.message);
      const t = setTimeout(() => setFlash(undefined), 5000);
      return () => clearTimeout(t);
    }
  }, [state?.ok, state?.seq, state?.message]);

  return (
    <form key={state?.seq ?? 0} action={action} className="flex flex-col gap-2">
      {flash && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          ✓ {flash}
        </p>
      )}
      <div className="flex gap-2">
        <input
          name="joinCode"
          className="input flex-1 font-mono tracking-widest uppercase"
          placeholder="報名碼"
          maxLength={8}
          autoCapitalize="characters"
          autoComplete="off"
          required
        />
        <SubmitButton className="btn btn-primary shrink-0 px-4">加入</SubmitButton>
      </div>
      <FormError message={state?.error} />
    </form>
  );
}
