import "server-only";
import { and, gte, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { seasons, type Season } from "@/db/schema";
import { todayTaipei, type DateStr } from "./period";

/**
 * 取得某日期所屬且尚未結算的賽季；沒有就依日曆年自動開一個。
 * 賽季 = 日曆年，管理者可手動提前結算（M5）。
 */
export async function getSeasonFor(date: DateStr = todayTaipei()): Promise<Season> {
  const found = await db
    .select()
    .from(seasons)
    .where(and(lte(seasons.startsOn, date), gte(seasons.endsOn, date), isNull(seasons.closedAt)))
    .get();
  if (found) return found;

  const year = date.slice(0, 4);
  const [created] = await db
    .insert(seasons)
    .values({ name: `${year} 賽季`, startsOn: `${year}-01-01`, endsOn: `${year}-12-31` })
    .returning();
  return created;
}

export const getCurrentSeason = () => getSeasonFor(todayTaipei());
