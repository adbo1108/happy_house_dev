"use client";

import { useActionState, useState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { reviewEntryAction, type TournamentActionState } from "../tournaments/actions";

type Props = {
  entryId: number;
  displayName: string;
  trainerNo: string;
  typeName: string;
  name: string | null;
  heldOn: string;
  bonusHp: number;
  wins: number;
  completed: boolean;
  reportedAt: string;
};

/** 待審的賽事成績一筆：核准（可更正勝場／完賽）／駁回（必填理由） */
export function EntryReviewItem(p: Props) {
  const [mode, setMode] = useState<"idle" | "reject">("idle");
  const [state, action] = useActionState<TournamentActionState, FormData>(reviewEntryAction, null);

  if (state?.ok) {
    return (
      <li className="flex items-center justify-between gap-3 py-3 opacity-70">
        <p className="text-sm">
          {p.displayName}・{p.typeName}
        </p>
        <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">✓ {state.message}</span>
      </li>
    );
  }

  return (
    <li className="py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold">
          {p.displayName} <span className="text-muted font-mono text-xs font-normal">{p.trainerNo}</span>
        </p>
        <p className="text-sm">
          {p.typeName}
          {p.name && <span className="text-muted">・{p.name}</span>}
          {p.bonusHp > 0 && <span className="ml-1 font-mono text-xs text-accent-600">+{p.bonusHp}</span>}
          <span className="text-muted ml-1 text-xs">・{p.heldOn}</span>
        </p>
        <p className="text-muted mt-0.5 text-[11px]">回報於 {p.reportedAt}</p>
      </div>

      <form action={action} className="mt-2 flex flex-col gap-2">
        <input type="hidden" name="entryId" value={p.entryId} />

        {mode === "idle" ? (
          <>
            <div className="flex flex-wrap items-end gap-3 rounded-xl bg-stone-50 p-3 dark:bg-stone-900">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium">勝場</span>
                <input
                  name="wins"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={30}
                  defaultValue={p.wins}
                  className="input w-20 px-2 py-1.5 text-center"
                  required
                />
              </label>
              <label className="flex items-center gap-2 py-2 text-sm">
                <input name="completed" type="checkbox" defaultChecked={p.completed} className="h-5 w-5 accent-brand-500" />
                完賽
              </label>
            </div>
            <FormError message={state?.error} />
            <div className="flex gap-2">
              <SubmitButton className="btn btn-primary flex-1 px-3 py-1.5 text-sm">核准入帳</SubmitButton>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => setMode("reject")}>
                駁回
              </button>
            </div>
          </>
        ) : (
          <>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">駁回理由（玩家看得到）</span>
              <input name="note" className="input px-2 py-1.5 text-sm" maxLength={100} required autoFocus />
            </label>
            <FormError message={state?.error} />
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => setMode("idle")}>
                取消
              </button>
              <button type="submit" name="decision" value="reject" className="btn flex-1 bg-red-600 px-3 py-1.5 text-sm text-white">
                確認駁回
              </button>
            </div>
          </>
        )}
      </form>
    </li>
  );
}
