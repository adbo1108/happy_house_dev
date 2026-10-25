"use client";

import { useActionState, useEffect, useState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { removeEntryAction, type TournamentActionState } from "../actions";

/** 移除參賽者：沖銷他這場的點數並重算門檻 */
export function RemoveEntryButton({ entryId, tournamentId, name }: { entryId: number; tournamentId: number; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<TournamentActionState, FormData>(removeEntryAction, null);

  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state?.ok, state?.seq]);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-muted text-xs underline-offset-2 hover:text-red-600 hover:underline">
        移除
      </button>
    );
  }

  return (
    <form action={action} className="flex w-48 flex-col gap-1.5 text-left">
      <input type="hidden" name="entryId" value={entryId} />
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <p className="text-xs">移除 {name}？會沖銷他這場的點數。</p>
      <input name="reason" className="input px-2 py-1.5 text-sm" placeholder="理由" maxLength={100} required autoFocus />
      <FormError message={state?.error} />
      <div className="flex gap-1">
        <button type="button" className="btn btn-ghost flex-1 px-2 py-1 text-xs" onClick={() => setOpen(false)}>
          取消
        </button>
        <SubmitButton className="btn flex-1 bg-red-600 px-2 py-1 text-xs text-white">確認移除</SubmitButton>
      </div>
    </form>
  );
}
