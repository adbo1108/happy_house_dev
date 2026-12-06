"use client";

import { useActionState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { submitResultAction, type EventActionState } from "./actions";

type Props = { entryId: number; wins: number; completed: boolean; cta: string };

/** 玩家回報自己這場的勝場與是否完賽 → 送審 */
export function ReportForm({ entryId, wins, completed, cta }: Props) {
  const [state, action] = useActionState<EventActionState, FormData>(submitResultAction, null);

  return (
    <form action={action} className="mt-2 flex flex-wrap items-end gap-3 rounded-xl bg-stone-50 p-3 dark:bg-stone-900">
      <input type="hidden" name="entryId" value={entryId} />
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium">勝場</span>
        <input
          name="wins"
          type="number"
          inputMode="numeric"
          min={0}
          max={30}
          defaultValue={wins}
          className="input w-20 px-2 py-1.5 text-center"
          required
        />
      </label>
      <label className="flex items-center gap-2 py-2 text-sm">
        <input name="completed" type="checkbox" defaultChecked={completed} className="h-5 w-5 accent-brand-500" />
        完賽（打完所有輪次）
      </label>
      <SubmitButton className="btn btn-primary ml-auto px-4 py-1.5 text-sm">{cta}</SubmitButton>
      <FormError message={state?.error} />
    </form>
  );
}
