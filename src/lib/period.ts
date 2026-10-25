/**
 * 所有日期運算固定以 Asia/Taipei（UTC+8，無日光節約）為準。
 * 日期一律以 "YYYY-MM-DD" 字串在系統中流動，避免時區在 server / client 間漂移。
 */

import type { Period } from "@/db/schema";

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;

export type DateStr = string; // YYYY-MM-DD

const pad = (n: number) => String(n).padStart(2, "0");

/** 目前台北時間的日期字串 */
export function todayTaipei(now: Date = new Date()): DateStr {
  const t = new Date(now.getTime() + TAIPEI_OFFSET_MS);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function parseDate(s: DateStr): { y: number; m: number; d: number } {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}

export function isValidDateStr(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const { y, m, d } = parseDate(s);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function toUtcDate(s: DateStr): Date {
  const { y, m, d } = parseDate(s);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtcDate(dt: Date): DateStr {
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function addDays(s: DateStr, n: number): DateStr {
  const dt = toUtcDate(s);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUtcDate(dt);
}

/** ISO 8601 週：週一為一週之始；回傳 { year, week } */
export function isoWeek(s: DateStr): { year: number; week: number } {
  const dt = toUtcDate(s);
  const day = dt.getUTCDay() || 7; // 週日 = 7
  dt.setUTCDate(dt.getUTCDate() + 4 - day); // 移到該週的週四
  const yearStart = Date.UTC(dt.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((dt.getTime() - yearStart) / 86400000 + 1) / 7);
  return { year: dt.getUTCFullYear(), week };
}

export function weekKey(s: DateStr): string {
  const { year, week } = isoWeek(s);
  return `${year}-W${pad(week)}`;
}

export function monthKey(s: DateStr): string {
  return s.slice(0, 7);
}

export function yearKey(s: DateStr): string {
  return s.slice(0, 4);
}

/** 該日所屬週的 [週一, 週日] */
export function weekRange(s: DateStr): { start: DateStr; end: DateStr } {
  const dt = toUtcDate(s);
  const day = dt.getUTCDay() || 7;
  const start = addDays(s, 1 - day);
  return { start, end: addDays(start, 6) };
}

/** 該日所屬月的 [1 日, 月底] */
export function monthRange(s: DateStr): { start: DateStr; end: DateStr } {
  const { y, m } = parseDate(s);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(last)}` };
}

/** 依任務週期回傳該筆異動的 period_key；none 回傳 null */
export function periodKeyFor(period: Period, s: DateStr): string | null {
  switch (period) {
    case "day":
      return s;
    case "week":
      return weekKey(s);
    case "month":
      return monthKey(s);
    case "season":
      return yearKey(s);
    default:
      return null;
  }
}

export function scopeRange(scope: "week" | "month", s: DateStr) {
  return scope === "week" ? weekRange(s) : monthRange(s);
}

export const PERIOD_LABEL: Record<Period, string> = {
  none: "不限",
  day: "每日",
  week: "每週",
  month: "每月",
  season: "每賽季",
};

/** 顯示用：2026-10-26 → 10/26 */
export function fmtShort(s: DateStr): string {
  const { m, d } = parseDate(s);
  return `${m}/${d}`;
}

export function fmtDateTime(d: Date): string {
  const t = new Date(d.getTime() + TAIPEI_OFFSET_MS);
  return `${t.getUTCFullYear()}/${pad(t.getUTCMonth() + 1)}/${pad(t.getUTCDate())} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
}
