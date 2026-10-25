import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { missionTypes, type MissionCategory, type MissionType } from "@/db/schema";

export const CATEGORY_LABEL: Record<MissionCategory, string> = {
  daily: "每日",
  weekly: "每週",
  monthly: "每月",
  adversity: "逆境",
  special: "特殊",
  other: "其他",
};

export const CATEGORY_ORDER: MissionCategory[] = ["daily", "weekly", "monthly", "adversity", "special", "other"];

/**
 * 可由店員手動記點 / 玩家申報的任務：
 * 排除賽事批次自動產生的（tournament_*）與系統結算的門檻任務（有 autoRule）。
 */
export function isManualMission(m: Pick<MissionType, "code" | "autoRule">): boolean {
  return !m.code.startsWith("tournament_") && m.autoRule == null;
}

export async function listManualMissions(): Promise<MissionType[]> {
  const all = await db.select().from(missionTypes).where(eq(missionTypes.active, true)).orderBy(asc(missionTypes.sort));
  return all.filter(isManualMission);
}

export function groupByCategory(list: MissionType[]): { category: MissionCategory; items: MissionType[] }[] {
  return CATEGORY_ORDER.map((category) => ({ category, items: list.filter((m) => m.category === category) })).filter(
    (g) => g.items.length > 0,
  );
}
