"use client";

import { useActionState, useEffect, useState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import type { Period } from "@/db/schema";
import { PERIOD_LABEL } from "@/lib/period";
import { submitClaimAction, type ClaimFormState } from "./actions";

type Mission = { id: number; name: string; hp: number; description: string | null; period: Period; maxPerPeriod: number | null };

export function ClaimForm({ missions, today, seasonStart }: { missions: Mission[]; today: string; seasonStart: string }) {
  const [state, action] = useActionState<ClaimFormState, FormData>(submitClaimAction, null);
  const [selectedId, setSelectedId] = useState<number>(missions[0]?.id ?? 0);
  const [flash, setFlash] = useState<string>();
  const selected = missions.find((m) => m.id === selectedId);

  useEffect(() => {
    if (state?.ok) {
      setFlash(state.message);
      const t = setTimeout(() => setFlash(undefined), 5000);
      return () => clearTimeout(t);
    }
  }, [state?.ok, state?.seq, state?.message]);

  return (
    <form key={state?.seq ?? 0} action={action} className="flex flex-col gap-3">
      {flash && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          ✓ {flash}
        </p>
      )}
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">任務</span>
        <select name="missionTypeId" className="input" value={selectedId} onChange={(e) => setSelectedId(Number(e.target.value))} required>
          {missions.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}（+{m.hp}）
            </option>
          ))}
        </select>
        {selected && (
          <span className="text-muted text-xs">
            {selected.description && <>{selected.description}・</>}
            {selected.maxPerPeriod != null ? `${PERIOD_LABEL[selected.period]}上限 ${selected.maxPerPeriod} 次` : "不限次數"}
          </span>
        )}
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">日期</span>
        <input name="occurredOn" type="date" className="input" defaultValue={today} min={seasonStart} max={today} required />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">
          說明 <span className="text-muted font-normal">（例如貼文連結、對戰對象，方便店員確認）</span>
        </span>
        <textarea name="note" className="input min-h-20" maxLength={200} />
      </label>
      <FormError message={state?.error} />
      <SubmitButton>送出申報</SubmitButton>
    </form>
  );
}
