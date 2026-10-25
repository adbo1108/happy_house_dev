"use client";

import { useActionState, useEffect, useState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { redeemRewardAction, type ActionState } from "../actions";

type RewardItem = { id: number; name: string; costHp: number; stock: number | null; note: string | null };
type Tier = { id: number; name: string; rewards: RewardItem[] };

/** 櫃台兌換：選獎勵 → 確認扣點 */
export function RedeemPanel({ userId, trainerNo, balance, tiers }: { userId: number; trainerNo: string; balance: number; tiers: Tier[] }) {
  const [selected, setSelected] = useState<RewardItem | null>(null);
  const [state, action] = useActionState<ActionState, FormData>(redeemRewardAction, null);
  const [flash, setFlash] = useState<string>();

  useEffect(() => {
    if (state?.ok) {
      setSelected(null);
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

      {tiers.map((tier) => (
        <div key={tier.id}>
          <p className="text-muted mb-1.5 text-xs font-semibold">{tier.name}</p>
          <div className="flex flex-wrap gap-2">
            {tier.rewards.map((r) => {
              const soldOut = r.stock != null && r.stock <= 0;
              const ok = balance >= r.costHp && !soldOut;
              const on = selected?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={!ok}
                  onClick={() => setSelected(on ? null : r)}
                  title={soldOut ? "已兌完" : ok ? "" : `還差 ${r.costHp - balance} HP`}
                  className={`rounded-xl border px-3 py-2 text-left text-sm transition-colors disabled:opacity-40 ${
                    on ? "border-brand-500 bg-brand-500 text-white" : "border-default hover:border-brand-300 hover:bg-brand-50 dark:hover:bg-brand-900/20"
                  }`}
                >
                  <span className="font-medium">{r.name}</span>
                  <span className={`ml-1.5 font-mono text-xs ${on ? "text-white/90" : "text-brand-600"}`}>{r.costHp}</span>
                  {r.stock != null && r.stock > 0 && r.stock <= 5 && <span className={`ml-1 text-[11px] ${on ? "text-white/80" : "text-muted"}`}>剩 {r.stock}</span>}
                  {soldOut && <span className="text-muted ml-1 text-[11px]">已兌完</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {selected && (
        <form
          key={`${selected.id}-${state?.seq ?? 0}`}
          action={action}
          className="flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-4 dark:border-brand-800 dark:bg-brand-900/10"
        >
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="trainerNo" value={trainerNo} />
          <input type="hidden" name="rewardId" value={selected.id} />
          <p className="font-semibold">
            兌換「{selected.name}」<span className="font-mono text-brand-600">−{selected.costHp} HP</span>
          </p>
          <p className="text-muted text-xs">
            目前 {balance} → 兌換後 {balance - selected.costHp}
            {selected.note && `・${selected.note}`}
          </p>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">
              備註 <span className="text-muted font-normal">（選填）</span>
            </span>
            <input name="note" className="input" maxLength={100} />
          </label>
          <FormError message={state?.error} />
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>
              取消
            </button>
            <SubmitButton className="btn btn-primary flex-1">確認兌換並扣點</SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}
