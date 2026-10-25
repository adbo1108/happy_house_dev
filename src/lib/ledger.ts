import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, type Dbx } from "@/db";
import { ledgerEntries, missionTypes, rewards, users, type LedgerSource } from "@/db/schema";

/** 本賽季餘額 = 該使用者在該賽季所有 delta 加總 */
export async function getBalance(userId: number, seasonId: number, dbx: Dbx = db): Promise<number> {
  const row = await dbx
    .select({ total: sql<number>`coalesce(sum(${ledgerEntries.delta}), 0)` })
    .from(ledgerEntries)
    .where(and(eq(ledgerEntries.userId, userId), eq(ledgerEntries.seasonId, seasonId)))
    .get();
  return row?.total ?? 0;
}

/** 明細列表（含任務 / 獎勵 / 操作者名稱、是否已被沖銷），新到舊 */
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
      relatedUserId: ledgerEntries.relatedUserId,
      missionName: missionTypes.name,
      rewardName: rewards.name,
      operatorName: users.displayName,
      /** 若此筆已被沖銷，沖銷那筆的 id */
      reversedById: sql<number | null>`(select r.id from ledger_entries r where r.reverses_id = ${ledgerEntries.id} limit 1)`,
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

export const SOURCE_LABEL: Record<LedgerSource, string> = {
  staff_direct: "店員記點",
  tournament: "賽事",
  system_rule: "系統結算",
  claim_approved: "申報核准",
  redemption: "兌換",
  reversal: "沖銷",
};

/** 一筆明細的顯示標題 */
export function entryTitle(e: Pick<EntryRow, "source" | "missionName" | "rewardName" | "reversesId">): string {
  const base = e.rewardName ? `兌換：${e.rewardName}` : e.missionName ?? SOURCE_LABEL[e.source];
  return e.source === "reversal" ? `沖銷：${base}` : base;
}

/** 可被沖銷：不是沖銷本身、且尚未被沖銷 */
export function canReverse(e: Pick<EntryRow, "source" | "reversedById">): boolean {
  return e.source !== "reversal" && e.reversedById == null;
}
