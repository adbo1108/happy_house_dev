"use client";

import { useActionState, useState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { reviewClaimAction, type ReviewState } from "./actions";

type Props = {
  claimId: number;
  displayName: string;
  trainerNo: string;
  missionName: string;
  missionHp: number;
  occurredOn: string;
  note: string | null;
  submittedAt: string;
};

/** 待審申報一筆：核准（必要時填覆寫理由）／駁回（必填理由） */
export function ReviewItem(p: Props) {
  const [mode, setMode] = useState<"idle" | "reject">("idle");
  const [state, action] = useActionState<ReviewState, FormData>(reviewClaimAction, null);

  if (state?.ok) {
    return (
      <li className="flex items-center justify-between gap-3 py-3 opacity-70">
        <p className="text-sm">
          {p.displayName}・{p.missionName}
        </p>
        <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">✓ {state.message}</span>
      </li>
    );
  }

  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {p.displayName} <span className="text-muted font-mono text-xs font-normal">{p.trainerNo}</span>
          </p>
          <p className="text-sm">
            {p.missionName} <span className="font-mono text-brand-600">+{p.missionHp}</span>
            <span className="text-muted ml-1 text-xs">・{p.occurredOn}</span>
          </p>
          {p.note && <p className="text-muted mt-0.5 text-xs break-words">「{p.note}」</p>}
          <p className="text-muted mt-0.5 text-[11px]">送出於 {p.submittedAt}</p>
        </div>
      </div>

      <form action={action} className="mt-2 flex flex-col gap-2">
        <input type="hidden" name="claimId" value={p.claimId} />

        {state?.needsOverride && (
          <label className="flex flex-col gap-1 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950/30">
            <span className="text-xs font-medium text-amber-900 dark:text-amber-200">本期已達上限，要核准請填覆寫理由</span>
            <input name="overrideReason" className="input px-2 py-1.5 text-sm" maxLength={100} required autoFocus />
          </label>
        )}

        {mode === "reject" && (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">駁回理由（玩家看得到）</span>
            <input name="note" className="input px-2 py-1.5 text-sm" maxLength={100} required autoFocus />
          </label>
        )}

        <FormError message={state?.error} />

        <div className="flex gap-2">
          {mode === "idle" ? (
            <>
              <SubmitButton className={`btn flex-1 px-3 py-1.5 text-sm ${state?.needsOverride ? "bg-amber-500 text-white" : "btn-primary"}`}>
                {state?.needsOverride ? "強制核准" : "核准"}
              </SubmitButton>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => setMode("reject")}>
                駁回
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => setMode("idle")}>
                取消
              </button>
              <button type="submit" name="decision" value="reject" className="btn flex-1 bg-red-600 px-3 py-1.5 text-sm text-white">
                確認駁回
              </button>
            </>
          )}
        </div>
      </form>
    </li>
  );
}
