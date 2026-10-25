"use client";

import { useCallback, useMemo, useState } from "react";
import { QrScanner } from "./QrScanner";

export type PlayerOption = { id: number; trainerNo: string; displayName: string };
export type RosterRow = { userId: number; trainerNo: string; displayName: string; wins: number; completed: boolean };

type Props = {
  players: PlayerOption[];
  /** 已在名單內、不能再加的 user id */
  exclude?: number[];
  /** 送出的 hidden 欄位名稱，值為 JSON */
  name?: string;
};

/**
 * 參賽名單建立器：搜尋或掃 QR 加入訓練家，逐人填勝場與是否完賽。
 * 以 hidden input 把名單 JSON 交給 server action。
 */
export function RosterPicker({ players, exclude = [], name = "entries" }: Props) {
  const [rows, setRows] = useState<RosterRow[]>([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<string>();

  const taken = useMemo(() => new Set([...exclude, ...rows.map((r) => r.userId)]), [exclude, rows]);

  const suggestions = useMemo(() => {
    const kw = q.trim().toLowerCase();
    if (!kw) return [];
    return players.filter((p) => !taken.has(p.id) && (p.displayName.toLowerCase().includes(kw) || p.trainerNo.includes(kw))).slice(0, 8);
  }, [q, players, taken]);

  const add = useCallback(
    (p: PlayerOption) => {
      if (taken.has(p.id)) {
        setMsg(`${p.displayName} 已在名單中`);
        return;
      }
      setRows((r) => [...r, { userId: p.id, trainerNo: p.trainerNo, displayName: p.displayName, wins: 0, completed: true }]);
      setMsg(undefined);
      setQ("");
    },
    [taken],
  );

  const onScan = useCallback(
    (trainerNo: string) => {
      const p = players.find((x) => x.trainerNo === trainerNo);
      if (!p) {
        setMsg(`找不到已綁定的訓練家 ${trainerNo}（未註冊或尚未在櫃台綁定）`);
        return;
      }
      add(p);
    },
    [players, add],
  );

  const update = (userId: number, patch: Partial<RosterRow>) =>
    setRows((r) => r.map((x) => (x.userId === userId ? { ...x, ...patch } : x)));
  const remove = (userId: number) => setRows((r) => r.filter((x) => x.userId !== userId));

  return (
    <div className="flex flex-col gap-3">
      <input
        type="hidden"
        name={name}
        value={JSON.stringify(rows.map(({ userId, wins, completed }) => ({ userId, wins, completed })))}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="relative">
          <input
            className="input"
            placeholder="輸入暱稱或編號加入參賽者"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (suggestions[0]) add(suggestions[0]);
              }
            }}
          />
          {suggestions.length > 0 && (
            <ul className="surface absolute z-10 mt-1 max-h-64 w-full overflow-y-auto shadow-lg">
              {suggestions.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => add(p)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-brand-50 dark:hover:bg-brand-900/20"
                  >
                    <span className="font-medium">{p.displayName}</span>
                    <span className="text-muted font-mono text-xs">{p.trainerNo}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <QrScanner onResult={onScan} label="📷 掃 QR 加入參賽者" />
      </div>

      {msg && <p className="text-sm text-amber-700 dark:text-amber-300">{msg}</p>}

      {rows.length === 0 ? (
        <p className="text-muted rounded-xl border border-dashed border-default p-4 text-center text-sm">尚未加入參賽者</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-default">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-xs dark:bg-stone-900">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">訓練家</th>
                <th className="w-20 px-2 py-2 text-center font-semibold">勝場</th>
                <th className="w-16 px-2 py-2 text-center font-semibold">完賽</th>
                <th className="w-10 px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-(--border)">
              {rows.map((r) => (
                <tr key={r.userId}>
                  <td className="px-3 py-2">
                    <p className="font-medium">{r.displayName}</p>
                    <p className="text-muted font-mono text-xs">{r.trainerNo}</p>
                  </td>
                  <td className="px-2 py-2 text-center">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={30}
                      value={r.wins}
                      onChange={(e) => update(r.userId, { wins: Math.max(0, Math.min(30, Number(e.target.value) || 0)) })}
                      className="input w-16 px-2 py-1.5 text-center"
                    />
                  </td>
                  <td className="px-2 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={r.completed}
                      onChange={(e) => update(r.userId, { completed: e.target.checked })}
                      className="h-5 w-5 accent-brand-500"
                    />
                  </td>
                  <td className="px-2 py-2 text-center">
                    <button type="button" onClick={() => remove(r.userId)} className="text-muted hover:text-red-600" aria-label="移除">
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-muted border-t border-default px-3 py-2 text-xs">共 {rows.length} 人</p>
        </div>
      )}
    </div>
  );
}
