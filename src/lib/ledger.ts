import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { ledgerEntries, missionTypes, rewards, users } from "@/db/schema";

/** 本賽季餘額 = 該使用者在該賽季所有 delta 加總 */
export async function getBalance(userId: number, seasonId: number): Promise<number> {
  const row = await db
    .select({ total: sql<number>`coalesce(sum(${ledgerEntries.delta}), 0)` })
    .from(ledgerEntries)
    .where(and(eq(ledgerEntries.userId, userId), eq(ledgerEntries.seasonId, seasonId)))
    .get();
  return row?.total ?? 0;
}

/** 明細列表（含任務 / 獎勵 / 操作者名稱），新到舊 */
export async function listEntries(userId: number, seasonId: number, limit = 50) {
  return db
    .select({
      id: ledgerEntries.id,
      delta: ledgerEntries.delta,
      source: ledgerEntries.source,
      occurredOn: ledgerEntries.occurredOn,
      createdAt: ledgerEntries.createdAt,
      note: ledgerEntries.note,
      overrideReason: ledgerEntries.overrideReason,
      reversesId: ledgerEntries.reversesId,
      missionName: missionTypes.name,
      rewardName: rewards.name,
      operatorName: users.displayName,
    })
    .from(ledgerEntries)
    .leftJoin(missionTypes, eq(ledgerEntries.missionTypeId, missionTypes.id))
    .leftJoin(rewards, eq(ledgerEntries.rewardId, rewards.id))
    .leftJoin(users, eq(ledgerEntries.createdBy, users.id))
    .where(and(eq(ledgerEntries.userId, userId), eq(ledgerEntries.seasonId, seasonId)))
    .orderBy(desc(ledgerEntries.createdAt), desc(ledgerEntries.id))
    .limit(limit);
}

export type EntryRow = Awaited<ReturnType<typeof listEntries>>[number];

export const SOURCE_LABEL: Record<EntryRow["source"], string> = {
  staff_direct: "店員記點",
  tournament: "賽事",
  system_rule: "系統結算",
  claim_approved: "申報核准",
  redemption: "兌換",
  reversal: "沖銷",
};

/** 一筆明細的顯示標題 */
export function entryTitle(e: EntryRow): string {
  if (e.rewardName) return `兌換：${e.rewardName}`;
  if (e.missionName) return e.missionName;
  return SOURCE_LABEL[e.source];
}
