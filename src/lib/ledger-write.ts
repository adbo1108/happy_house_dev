import "server-only";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, ledgerEntries, missionTypes, rewards, users, type LedgerEntry, type MissionType } from "@/db/schema";
import { PERIOD_LABEL, isValidDateStr, periodKeyFor, todayTaipei, type DateStr } from "./period";
import { getSeasonFor } from "./seasons";

/** 業務規則錯誤：訊息可直接顯示給店員 */
export class LedgerError extends Error {
  constructor(
    message: string,
    /** 週期上限已到、但可填理由覆寫 */
    public readonly needsOverride = false,
  ) {
    super(message);
  }
}

type RecordMissionInput = {
  userId: number;
  missionTypeId: number;
  occurredOn: DateStr;
  actorId: number;
  note?: string | null;
  overrideReason?: string | null;
  /** 雙方得點任務（如帶新玩家）的另一方 */
  relatedUserId?: number | null;
  /** 店員直記（預設）或申報核准 */
  source?: "staff_direct" | "claim_approved";
  claimId?: number | null;
};

async function assertBound(userId: number, label = "此訓練家") {
  const u = await db.select({ isBound: users.isBound, displayName: users.displayName }).from(users).where(eq(users.id, userId)).get();
  if (!u) throw new LedgerError(`${label}不存在`);
  if (!u.isBound) throw new LedgerError(`${u.displayName} 尚未完成櫃台核對，請先核對編號並綁定`);
  return u;
}

/** 同週期內「有效」（未被沖銷）的人工記點次數 */
async function countInPeriod(userId: number, missionTypeId: number, periodKey: string): Promise<number> {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(ledgerEntries)
    .where(
      and(
        eq(ledgerEntries.userId, userId),
        eq(ledgerEntries.missionTypeId, missionTypeId),
        eq(ledgerEntries.periodKey, periodKey),
        inArray(ledgerEntries.source, ["staff_direct", "claim_approved"]),
        sql`not exists (select 1 from ledger_entries r where r.reverses_id = ${ledgerEntries.id})`,
      ),
    )
    .get();
  return row?.n ?? 0;
}

/**
 * 店員直接記一筆任務點數。
 * - 玩家必須已綁定
 * - 日期必須在目前賽季內且不晚於今天
 * - 有週期上限的任務：超過上限 → 丟出 needsOverride；帶 overrideReason 再呼叫即可強制寫入
 * - 雙方得點任務：同一交易內替對方也寫一筆
 */
export async function recordMission(input: RecordMissionInput): Promise<LedgerEntry> {
  const mission = await db.select().from(missionTypes).where(eq(missionTypes.id, input.missionTypeId)).get();
  if (!mission || !mission.active) throw new LedgerError("此任務不存在或已停用");
  if (mission.autoRule) throw new LedgerError("門檻任務由系統自動結算，不能手動記點");

  if (!isValidDateStr(input.occurredOn)) throw new LedgerError("日期格式不正確");
  const today = todayTaipei();
  if (input.occurredOn > today) throw new LedgerError("日期不能是未來");
  const season = await getSeasonFor(today);
  if (input.occurredOn < season.startsOn) throw new LedgerError(`日期必須在 ${season.name} 內（${season.startsOn} 起）`);

  await assertBound(input.userId);

  let relatedUserId: number | null = null;
  if (mission.relatedHp != null) {
    if (!input.relatedUserId) throw new LedgerError(`「${mission.name}」需要指定另一位訓練家`);
    if (input.relatedUserId === input.userId) throw new LedgerError("不能選自己");
    await assertBound(input.relatedUserId, "另一位訓練家");
    relatedUserId = input.relatedUserId;
  }

  const periodKey = periodKeyFor(mission.period, input.occurredOn);
  const overrideReason = input.overrideReason?.trim() || null;
  if (periodKey && mission.maxPerPeriod != null) {
    const used = await countInPeriod(input.userId, mission.id, periodKey);
    if (used >= mission.maxPerPeriod && !overrideReason) {
      throw new LedgerError(
        `「${mission.name}」${PERIOD_LABEL[mission.period]}上限 ${mission.maxPerPeriod} 次，本期已記錄 ${used} 次。確定要再記請填寫覆寫理由。`,
        true,
      );
    }
  }

  const source = input.source ?? "staff_direct";
  return db.transaction(async (tx) => {
    const [entry] = await tx
      .insert(ledgerEntries)
      .values({
        userId: input.userId,
        seasonId: season.id,
        delta: mission.hp,
        source,
        missionTypeId: mission.id,
        claimId: input.claimId ?? null,
        relatedUserId,
        periodKey,
        note: input.note?.trim() || null,
        overrideReason,
        createdBy: input.actorId,
        occurredOn: input.occurredOn,
      })
      .returning();

    if (relatedUserId && mission.relatedHp) {
      await tx.insert(ledgerEntries).values({
        userId: relatedUserId,
        seasonId: season.id,
        delta: mission.relatedHp,
        source,
        missionTypeId: mission.id,
        claimId: input.claimId ?? null,
        relatedUserId: input.userId,
        periodKey,
        note: input.note?.trim() || null,
        createdBy: input.actorId,
        occurredOn: input.occurredOn,
      });
    }
    return entry;
  });
}

/**
 * 沖銷：寫一筆反向異動指向原筆。原筆與沖銷筆都保留。
 * 一筆只能被沖銷一次；沖銷筆本身不能再被沖銷。
 */
export async function reverseEntry(input: { entryId: number; actorId: number; reason: string }): Promise<LedgerEntry> {
  const reason = input.reason.trim();
  if (!reason) throw new LedgerError("請填寫沖銷理由");

  const original = await db.select().from(ledgerEntries).where(eq(ledgerEntries.id, input.entryId)).get();
  if (!original) throw new LedgerError("找不到這筆異動");
  if (original.source === "reversal") throw new LedgerError("沖銷紀錄不能再被沖銷");

  const already = await db
    .select({ id: ledgerEntries.id })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.reversesId, original.id))
    .get();
  if (already) throw new LedgerError("這筆已經沖銷過了");

  return db.transaction(async (tx) => {
    const [entry] = await tx
      .insert(ledgerEntries)
      .values({
        userId: original.userId,
        seasonId: original.seasonId,
        delta: -original.delta,
        source: "reversal",
        missionTypeId: original.missionTypeId,
        rewardId: original.rewardId,
        tournamentId: original.tournamentId,
        claimId: original.claimId,
        reversesId: original.id,
        relatedUserId: original.relatedUserId,
        periodKey: original.periodKey,
        note: reason,
        createdBy: input.actorId,
        occurredOn: todayTaipei(),
      })
      .returning();

    // 沖銷兌換 → 有管庫存的獎勵補回一件
    if (original.source === "redemption" && original.rewardId) {
      await tx
        .update(rewards)
        .set({ stock: sql`${rewards.stock} + 1` })
        .where(and(eq(rewards.id, original.rewardId), isNotNull(rewards.stock)));
    }
    return entry;
  });
}

/** 店員當面核對官方編號後綁定；之後才能累點 */
export async function bindUser(input: { userId: number; actorId: number }): Promise<void> {
  const u = await db.select({ isBound: users.isBound, trainerNo: users.trainerNo }).from(users).where(eq(users.id, input.userId)).get();
  if (!u) throw new LedgerError("訓練家不存在");
  if (u.isBound) return;
  await db.update(users).set({ isBound: true }).where(eq(users.id, input.userId));
  await db.insert(auditLog).values({ actorId: input.actorId, action: "user.bind", target: `user:${input.userId}`, detail: u.trainerNo });
}

export type { MissionType };
