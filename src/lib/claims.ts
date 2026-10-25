import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { claims, missionTypes, users, type ClaimStatus, type MissionType } from "@/db/schema";
import { LedgerError, recordMission } from "./ledger-write";
import { isValidDateStr, todayTaipei, type DateStr } from "./period";
import { getSeasonFor } from "./seasons";
import { isPlayerClaimsEnabled } from "./settings";

export const CLAIM_STATUS_LABEL: Record<ClaimStatus, string> = {
  pending: "待審",
  approved: "已核准",
  rejected: "已駁回",
  cancelled: "已取消",
};

/** 玩家可申報的任務：啟用、允許申報、非系統結算 */
export async function listClaimableMissions(): Promise<MissionType[]> {
  const rows = await db
    .select()
    .from(missionTypes)
    .where(and(eq(missionTypes.active, true), eq(missionTypes.playerClaimable, true)))
    .orderBy(asc(missionTypes.sort));
  return rows.filter((m) => m.autoRule == null);
}

export async function submitClaim(input: { userId: number; missionTypeId: number; occurredOn: DateStr; note?: string | null }) {
  if (!(await isPlayerClaimsEnabled())) throw new LedgerError("目前未開放線上申報，請到櫃台由店員記錄");

  const mission = await db.select().from(missionTypes).where(eq(missionTypes.id, input.missionTypeId)).get();
  if (!mission || !mission.active || !mission.playerClaimable || mission.autoRule) throw new LedgerError("此任務不開放申報");

  const user = await db.select({ isBound: users.isBound }).from(users).where(eq(users.id, input.userId)).get();
  if (!user) throw new LedgerError("帳號不存在");
  if (!user.isBound) throw new LedgerError("請先到櫃台完成編號核對，綁定後才能申報");

  if (!isValidDateStr(input.occurredOn)) throw new LedgerError("日期格式不正確");
  const today = todayTaipei();
  if (input.occurredOn > today) throw new LedgerError("日期不能是未來");
  const season = await getSeasonFor(today);
  if (input.occurredOn < season.startsOn) throw new LedgerError(`日期必須在 ${season.name} 內`);

  const dup = await db
    .select({ id: claims.id })
    .from(claims)
    .where(
      and(
        eq(claims.userId, input.userId),
        eq(claims.missionTypeId, mission.id),
        eq(claims.occurredOn, input.occurredOn),
        eq(claims.status, "pending"),
      ),
    )
    .get();
  if (dup) throw new LedgerError("同一天的這項任務已有待審申報");

  const [claim] = await db
    .insert(claims)
    .values({ userId: input.userId, missionTypeId: mission.id, occurredOn: input.occurredOn, note: input.note?.trim() || null })
    .returning();
  return claim;
}

/** 玩家取消自己的待審申報 */
export async function cancelClaim(input: { claimId: number; userId: number }): Promise<void> {
  const [row] = await db
    .update(claims)
    .set({ status: "cancelled" })
    .where(and(eq(claims.id, input.claimId), eq(claims.userId, input.userId), eq(claims.status, "pending")))
    .returning({ id: claims.id });
  if (!row) throw new LedgerError("找不到可取消的申報");
}

/**
 * 店員審核。核准走 recordMission（來源 claim_approved），週期上限、覆寫、綁定檢查全部沿用。
 * 先以條件更新把申報佔住，再寫帳；寫帳失敗則退回待審，避免雙擊重複入帳。
 */
export async function reviewClaim(input: {
  claimId: number;
  actorId: number;
  decision: "approve" | "reject";
  note?: string | null;
  overrideReason?: string | null;
}) {
  const note = input.note?.trim() || null;
  if (input.decision === "reject" && !note) throw new LedgerError("駁回請填寫理由，玩家會看到");

  const claim = await db.select().from(claims).where(eq(claims.id, input.claimId)).get();
  if (!claim) throw new LedgerError("找不到這筆申報");
  if (claim.status !== "pending") throw new LedgerError(`此申報已${CLAIM_STATUS_LABEL[claim.status]}`);

  const target: ClaimStatus = input.decision === "approve" ? "approved" : "rejected";
  const [taken] = await db
    .update(claims)
    .set({ status: target, reviewedBy: input.actorId, reviewedAt: new Date(), reviewNote: note ?? input.overrideReason?.trim() ?? null })
    .where(and(eq(claims.id, claim.id), eq(claims.status, "pending")))
    .returning({ id: claims.id });
  if (!taken) throw new LedgerError("此申報剛被其他店員處理了");

  if (input.decision === "reject") return;

  try {
    return await recordMission({
      userId: claim.userId,
      missionTypeId: claim.missionTypeId,
      occurredOn: claim.occurredOn,
      note: claim.note,
      overrideReason: input.overrideReason,
      actorId: input.actorId,
      source: "claim_approved",
      claimId: claim.id,
    });
  } catch (e) {
    await db
      .update(claims)
      .set({ status: "pending", reviewedBy: null, reviewedAt: null, reviewNote: null })
      .where(eq(claims.id, claim.id));
    throw e;
  }
}

// ---------- 查詢 ----------

const claimCols = {
  id: claims.id,
  userId: claims.userId,
  occurredOn: claims.occurredOn,
  note: claims.note,
  status: claims.status,
  reviewNote: claims.reviewNote,
  reviewedAt: claims.reviewedAt,
  createdAt: claims.createdAt,
  missionName: missionTypes.name,
  missionHp: missionTypes.hp,
  displayName: users.displayName,
  trainerNo: users.trainerNo,
};

export async function listPendingClaims() {
  return db
    .select(claimCols)
    .from(claims)
    .innerJoin(missionTypes, eq(claims.missionTypeId, missionTypes.id))
    .innerJoin(users, eq(claims.userId, users.id))
    .where(eq(claims.status, "pending"))
    .orderBy(asc(claims.createdAt), asc(claims.id));
}

export async function listRecentReviewed(limit = 20) {
  const reviewer = { reviewerName: users.displayName };
  return db
    .select({ ...claimCols, ...reviewer })
    .from(claims)
    .innerJoin(missionTypes, eq(claims.missionTypeId, missionTypes.id))
    .innerJoin(users, eq(claims.userId, users.id))
    .where(inArray(claims.status, ["approved", "rejected"]))
    .orderBy(desc(claims.reviewedAt), desc(claims.id))
    .limit(limit)
    .then(async (rows) => {
      // 審核者名稱另查（避免同一張表 join 兩次的別名問題）
      const ids = [...new Set(rows.map((r) => r.userId))];
      void ids;
      const reviewers = await db
        .select({ id: claims.id, name: users.displayName })
        .from(claims)
        .innerJoin(users, eq(claims.reviewedBy, users.id))
        .where(inArray(claims.id, rows.map((r) => r.id)));
      const byId = new Map(reviewers.map((r) => [r.id, r.name]));
      return rows.map((r) => ({ ...r, reviewerName: byId.get(r.id) ?? "—" }));
    });
}

export async function listClaimsForUser(userId: number, limit = 50) {
  return db
    .select(claimCols)
    .from(claims)
    .innerJoin(missionTypes, eq(claims.missionTypeId, missionTypes.id))
    .innerJoin(users, eq(claims.userId, users.id))
    .where(eq(claims.userId, userId))
    .orderBy(desc(claims.createdAt), desc(claims.id))
    .limit(limit);
}

export async function countPendingClaims(userId?: number): Promise<number> {
  const rows = await db
    .select({ id: claims.id })
    .from(claims)
    .where(userId ? and(eq(claims.status, "pending"), eq(claims.userId, userId)) : eq(claims.status, "pending"));
  return rows.length;
}

export type ClaimRow = Awaited<ReturnType<typeof listClaimsForUser>>[number];
