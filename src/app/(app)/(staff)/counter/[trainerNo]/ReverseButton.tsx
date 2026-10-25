"use client";

import { useActionState, useEffect, useState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { reverseEntryAction, type ActionState } from "../actions";

/** 沖銷一筆異動：按下後展開理由欄，確認才送出 */
export function ReverseButton({ entryId, trainerNo }: { entryId: number; trainerNo: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<ActionState, FormData>(reverseEntryAction, null);

  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state?.ok, state?.seq]);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-muted text-xs underline-offset-2 hover:text-red-600 hover:underline">
        沖銷
      </button>
    );
  }

  return (
    <form action={action} className="flex w-44 flex-col gap-1.5">
      <input type="hidden" name="entryId" value={entryId} />
      <input type="hidden" name="trainerNo" value={trainerNo} />
      <input name="reason" className="input px-2 py-1.5 text-sm" placeholder="沖銷理由" maxLength={100} required autoFocus />
      <FormError message={state?.error} />
      <div className="flex gap-1">
        <button type="button" className="btn btn-ghost flex-1 px-2 py-1 text-xs" onClick={() => setOpen(false)}>
          取消
        </button>
        <SubmitButton className="btn flex-1 bg-red-600 px-2 py-1 text-xs text-white">確認</SubmitButton>
      </div>
    </form>
  );
}
