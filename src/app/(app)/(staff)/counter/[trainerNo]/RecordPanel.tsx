"use client";

import { useActionState, useEffect, useState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import type { MissionCategory, Period } from "@/db/schema";
import { PERIOD_LABEL } from "@/lib/period";
import { recordMissionAction, type ActionState } from "../actions";

type MissionItem = {
  id: number;
  name: string;
  hp: number;
  relatedHp: number | null;
  period: Period;
  maxPerPeriod: number | null;
  description: string | null;
};

const CATEGORY_LABEL: Record<MissionCategory, string> = {
  daily: "每日",
  weekly: "每週",
  monthly: "每月",
  adversity: "逆境",
  special: "特殊",
  other: "其他",
};

type Props = {
  userId: number;
  trainerNo: string;
  groups: { category: MissionCategory; items: MissionItem[] }[];
  today: string;
  seasonStart: string;
};

/** 店員快捷記點：點任務 → 填日期 / 備註 →（必要時）覆寫理由 → 送出 */
export function RecordPanel({ userId, trainerNo, groups, today, seasonStart }: Props) {
  const [selected, setSelected] = useState<MissionItem | null>(null);
  const [state, action] = useActionState<ActionState, FormData>(recordMissionAction, null);
  const [flash, setFlash] = useState<string>();

  // 成功後：關閉表單、顯示提示幾秒
  useEffect(() => {
    if (state?.ok) {
      setSelected(null);
      setFlash(state.message);
      const t = setTimeout(() => setFlash(undefined), 4000);
      return () => clearTimeout(t);
    }
  }, [state?.ok, state?.seq, state?.message]);

  return (
    <div className="flex flex-col gap-4">
      {flash && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          ✓ {flash}
        </p>
      )}

      {/* 任務按鈕 */}
      {groups.map((g) => (
        <div key={g.category}>
          <p className="text-muted mb-1.5 text-xs font-semibold">{CATEGORY_LABEL[g.category]}</p>
          <div className="flex flex-wrap gap-2">
            {g.items.map((m) => {
              const on = selected?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelected(on ? null : m)}
                  className={`rounded-xl border px-3 py-2 text-left text-sm transition-colors ${
                    on
                      ? "border-brand-500 bg-brand-500 text-white"
                      : "border-default hover:border-brand-300 hover:bg-brand-50 dark:hover:bg-brand-900/20"
                  }`}
                >
                  <span className="font-medium">{m.name}</span>
                  <span className={`ml-1.5 font-mono text-xs ${on ? "text-white/90" : "text-brand-600"}`}>
                    +{m.hp}
                    {m.relatedHp != null && ` / +${m.relatedHp}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {/* 表單 */}
      {selected && (
        <form
          key={`${selected.id}-${state?.seq ?? 0}`}
          action={action}
          className="flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-4 dark:border-brand-800 dark:bg-brand-900/10"
        >
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="trainerNo" value={trainerNo} />
          <input type="hidden" name="missionTypeId" value={selected.id} />

          <div>
            <p className="font-semibold">
              {selected.name} <span className="font-mono text-brand-600">+{selected.hp} HP</span>
            </p>
            <p className="text-muted text-xs">
              {selected.description && <>{selected.description}・</>}
              {selected.maxPerPeriod != null ? `${PERIOD_LABEL[selected.period]}上限 ${selected.maxPerPeriod} 次` : "不限次數"}
            </p>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">日期</span>
            <input name="occurredOn" type="date" className="input" defaultValue={today} min={seasonStart} max={today} required />
          </label>

          {selected.relatedHp != null && (
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium">
                另一位訓練家的編號 <span className="text-muted font-normal">（對方 +{selected.relatedHp} HP）</span>
              </span>
              <input
                name="relatedTrainerNo"
                className="input font-mono"
                placeholder="tw00000000"
                autoCapitalize="none"
                autoCorrect="off"
                required
              />
            </label>
          )}

          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">
              備註 <span className="text-muted font-normal">（選填）</span>
            </span>
            <input name="note" className="input" maxLength={100} />
          </label>

          {state?.needsOverride && (
            <label className="flex flex-col gap-1 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950/30">
              <span className="text-sm font-medium text-amber-900 dark:text-amber-200">覆寫理由（必填才能強制記錄）</span>
              <input name="overrideReason" className="input" maxLength={100} required autoFocus />
            </label>
          )}

          <FormError message={state?.error} />

          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>
              取消
            </button>
            <SubmitButton className={`btn flex-1 ${state?.needsOverride ? "bg-amber-500 text-white" : "btn-primary"}`}>
              {state?.needsOverride ? "強制記錄" : "記錄"}
            </SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}
