import "server-only";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { ledgerEntries, redemptions, rewardTiers, rewards, users, type Reward, type RewardTier } from "@/db/schema";
import { getBalance } from "./ledger";
import { LedgerError } from "./ledger-write";
import { todayTaipei } from "./period";
import { getCurrentSeason } from "./seasons";

export type CatalogTier = RewardTier & { rewards: Reward[] };

/** 獎勵目錄：依分級分組，只含啟用品項（含已兌完，讓玩家知道有這個東西） */
export async function listRewardCatalog(): Promise<CatalogTier[]> {
  const [tiers, items] = await Promise.all([
    db.select().from(rewardTiers).orderBy(asc(rewardTiers.sort), asc(rewardTiers.id)),
    db.select().from(rewards).where(eq(rewards.active, true)).orderBy(asc(rewards.sort), asc(rewards.costHp)),
  ]);
  return tiers.map((t) => ({ ...t, rewards: items.filter((r) => r.tierId === t.id) })).filter((t) => t.rewards.length > 0);
}

/**
 * 櫃台兌換：餘額足夠 → 扣庫存（有管庫存者）→ 寫兌換異動 → 兌換紀錄，一個交易。
 */
export async function redeemReward(input: { userId: number; rewardId: number; actorId: number; note?: string | null }) {
  const reward = await db.select().from(rewards).where(eq(rewards.id, input.rewardId)).get();
  if (!reward || !reward.active) throw new LedgerError("此獎勵不存在或已停用");

  const user = await db.select({ isBound: users.isBound, displayName: users.displayName }).from(users).where(eq(users.id, input.userId)).get();
  if (!user) throw new LedgerError("訓練家不存在");
  if (!user.isBound) throw new LedgerError(`${user.displayName} 尚未完成櫃台核對`);

  const season = await getCurrentSeason();
  const today = todayTaipei();

  return db.transaction(async (tx) => {
    const balance = await getBalance(input.userId, season.id, tx);
    if (balance < reward.costHp) throw new LedgerError(`HP 不足：目前 ${balance}，「${reward.name}」需要 ${reward.costHp}`);

    if (reward.stock != null) {
      const [took] = await tx
        .update(rewards)
        .set({ stock: sql`${rewards.stock} - 1` })
        .where(and(eq(rewards.id, reward.id), gt(rewards.stock, 0)))
        .returning({ stock: rewards.stock });
      if (!took) throw new LedgerError(`「${reward.name}」已兌完`);
    }

    const [entry] = await tx
      .insert(ledgerEntries)
      .values({
        userId: input.userId,
        seasonId: season.id,
        delta: -reward.costHp,
        source: "redemption",
        rewardId: reward.id,
        note: input.note?.trim() || null,
        createdBy: input.actorId,
        occurredOn: today,
      })
      .returning();

    await tx.insert(redemptions).values({ userId: input.userId, rewardId: reward.id, ledgerEntryId: entry.id, createdBy: input.actorId });
    return { entry, reward, balanceAfter: balance - reward.costHp };
  });
}

export async function listRedemptionsForUser(userId: number, limit = 50) {
  return db
    .select({
      id: redemptions.id,
      createdAt: redemptions.createdAt,
      rewardName: rewards.name,
      costHp: rewards.costHp,
      staffName: users.displayName,
      ledgerEntryId: redemptions.ledgerEntryId,
    })
    .from(redemptions)
    .innerJoin(rewards, eq(redemptions.rewardId, rewards.id))
    .innerJoin(users, eq(redemptions.createdBy, users.id))
    .where(eq(redemptions.userId, userId))
    .orderBy(desc(redemptions.createdAt), desc(redemptions.id))
    .limit(limit);
}
