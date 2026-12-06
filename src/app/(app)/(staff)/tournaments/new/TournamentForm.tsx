"use client";

import { useActionState } from "react";
import { FormError, SubmitButton } from "@/components/Form";
import { RosterPicker, type PlayerOption } from "@/components/RosterPicker";
import { createTournamentAction, type TournamentActionState } from "../actions";

type Props = {
  types: { id: number; name: string; bonusHp: number }[];
  players: PlayerOption[];
  today: string;
  seasonStart: string;
};

export function TournamentForm({ types, players, today, seasonStart }: Props) {
  const [state, action] = useActionState<TournamentActionState, FormData>(createTournamentAction, null);

  return (
    <form action={action} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-6">
      <section className="surface flex flex-col gap-3 p-5">
        <h2 className="font-bold">賽事資料</h2>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">類型</span>
          <select name="typeId" className="input" required defaultValue={types[0]?.id}>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.bonusHp > 0 ? `（參加加分 +${t.bonusHp}）` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">日期</span>
          <input name="heldOn" type="date" className="input" defaultValue={today} min={seasonStart} max={today} required />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            名稱 <span className="text-muted font-normal">（選填，例如「週三夜賽」）</span>
          </span>
          <input name="name" className="input" maxLength={50} />
        </label>
        <div className="text-muted rounded-xl bg-stone-50 p-3 text-xs leading-relaxed dark:bg-stone-900">
          每位參賽者：參賽 +1、每勝 +1、完賽 +1、再加該類型的參加加分。
          <br />
          自動檢查「本週 2 場／3 勝」「本月 6 場／10 勝／3 種賽事」。
        </div>
      </section>

      <section className="surface flex flex-col gap-4 p-5">
        <h2 className="font-bold">
          參賽名單 <span className="text-muted text-sm font-normal">（選填）</span>
        </h2>
        <p className="text-muted -mt-2 text-xs leading-relaxed">
          留空直接建立 → 賽事開放報名，玩家自己在手機上加入、賽後回報成績供你審核。
          <br />
          現在就想記好的人也可以直接加進名單，這些人會立即入帳。
        </p>
        <RosterPicker players={players} />
        <FormError message={state?.error} />
        <SubmitButton className="btn btn-primary w-full lg:w-auto lg:self-end">建立賽事</SubmitButton>
      </section>
    </form>
  );
}
