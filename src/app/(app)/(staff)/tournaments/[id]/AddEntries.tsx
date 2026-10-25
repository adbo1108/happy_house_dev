"use client";

import { useActionState, useEffect, useState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { RosterPicker, type PlayerOption } from "@/components/RosterPicker";
import { addEntriesAction, type TournamentActionState } from "../actions";

export function AddEntries({ tournamentId, players, exclude }: { tournamentId: number; players: PlayerOption[]; exclude: number[] }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<TournamentActionState, FormData>(addEntriesAction, null);
  const [flash, setFlash] = useState<string>();

  useEffect(() => {
    if (state?.ok) {
      setOpen(false);
      setFlash(state.message);
      const t = setTimeout(() => setFlash(undefined), 5000);
      return () => clearTimeout(t);
    }
  }, [state?.ok, state?.seq, state?.message]);

  return (
    <div className="flex flex-col gap-3">
      {flash && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          ✓ {flash}
        </p>
      )}
      {!open ? (
        <button type="button" className="btn btn-ghost w-full lg:w-auto" onClick={() => setOpen(true)}>
          ＋ 補登參賽者
        </button>
      ) : (
        <form key={state?.seq ?? 0} action={action} className="flex flex-col gap-3">
          <input type="hidden" name="tournamentId" value={tournamentId} />
          <RosterPicker players={players} exclude={exclude} />
          <FormError message={state?.error} />
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              取消
            </button>
            <SubmitButton className="btn btn-primary flex-1 lg:flex-none">補登並記錄點數</SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}
