import "server-only";
import { and, asc, desc, eq, like, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLog,
  claims,
  missionTypes,
  rewardTiers,
  rewards,
  seasons,
  sessions,
  SETTING_KEYS,
  tournamentTypes,
  users,
  ROLES,
  type MissionCategory,
  type Period,
  type Role,
} from "@/db/schema";
import { LedgerError } from "./ledger-write";
import { generateTempPassword, hashPassword } from "./password";
import { addDays, todayTaipei } from "./period";
import { getSeasonFor } from "./seasons";
import { setSetting } from "./settings";
import { validateTrainerNo } from "./trainer-no";

async function audit(actorId: number, action: string, target: string, detail?: unknown) {
  await db.insert(auditLog).values({ actorId, action, target, detail: detail == null ? null : JSON.stringify(detail) });
}

const CATEGORIES: MissionCategory[] = ["daily", "weekly", "monthly", "adversity", "special", "other"];
const PERIODS: Period[] = ["none", "day", "week", "month", "season"];

const int = (v: unknown, label: string, min: number, max: number): number => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new LedgerError(`${label}須為 ${min}–${max} 的整數`);
  return n;
};
const optInt = (v: unknown, label: string, min: number, max: number): number | null =>
  v === "" || v == null ? null : int(v, label, min, max);
const text = (v: unknown, label: string, max: number, required = true): string => {
  const s = String(v ?? "").trim();
  if (required && !s) throw new LedgerError(`請填寫${label}`);
  if (s.length > max) throw new LedgerError(`${label}最多 ${max} 字`);
  return s;
};

// ---------- 任務 ----------

export type MissionInput = {
  id?: number | null;
  name: string;
  description?: string;
  category: string;
  hp: unknown;
  relatedHp?: unknown;
  period: string;
  maxPerPeriod?: unknown;
  playerClaimable: boolean;
  active: boolean;
  sort: unknown;
  /** 門檻任務才有 */
  threshold?: unknown;
};

export async function saveMission(input: MissionInput, actorId: number) {
  const name = text(input.name, "任務名稱", 50);
  const description = text(input.description, "說明", 200, false) || null;
  const hp = int(input.hp, "HP", 0, 999);
  const relatedHp = optInt(input.relatedHp, "對方 HP", 0, 999);
  const sort = int(input.sort, "排序", 0, 9999);

  if (input.id) {
    const existing = await db.select().from(missionTypes).where(eq(missionTypes.id, input.id)).get();
    if (!existing) throw new LedgerError("任務不存在");

    if (existing.autoRule) {
      // 門檻任務：規則與週期鎖定，只能改門檻數字
      const threshold = int(input.threshold ?? existing.autoRule.threshold, "門檻", 1, 999);
      await db
        .update(missionTypes)
        .set({ name, description, hp, sort, active: input.active, autoRule: { ...existing.autoRule, threshold } })
        .where(eq(missionTypes.id, existing.id));
      await audit(actorId, "mission.update", `mission:${existing.id}`, { name, hp, threshold, active: input.active });
      return existing.id;
    }

    const category = CATEGORIES.includes(input.category as MissionCategory) ? (input.category as MissionCategory) : existing.category;
    const period = PERIODS.includes(input.period as Period) ? (input.period as Period) : existing.period;
    const maxPerPeriod = optInt(input.maxPerPeriod, "每期上限", 1, 99);
    if (maxPerPeriod != null && period === "none") throw new LedgerError("有每期上限時，週期不能是「不限」");

    await db
      .update(missionTypes)
      .set({ name, description, category, hp, relatedHp, period, maxPerPeriod, playerClaimable: input.playerClaimable, active: input.active, sort })
      .where(eq(missionTypes.id, existing.id));
    await audit(actorId, "mission.update", `mission:${existing.id}`, { name, category, hp, relatedHp, period, maxPerPeriod, playerClaimable: input.playerClaimable, active: input.active });
    return existing.id;
  }

  if (!CATEGORIES.includes(input.category as MissionCategory)) throw new LedgerError("請選擇類別");
  if (!PERIODS.includes(input.period as Period)) throw new LedgerError("請選擇週期");
  const maxPerPeriod = optInt(input.maxPerPeriod, "每期上限", 1, 99);
  if (maxPerPeriod != null && input.period === "none") throw new LedgerError("有每期上限時，週期不能是「不限」");

  const [row] = await db
    .insert(missionTypes)
    .values({
      code: `custom_${Date.now().toString(36)}`,
      name,
      description,
      category: input.category as MissionCategory,
      hp,
      relatedHp,
      period: input.period as Period,
      maxPerPeriod,
      playerClaimable: input.playerClaimable,
      active: input.active,
      sort,
      autoRule: null,
    })
    .returning({ id: missionTypes.id });
  await audit(actorId, "mission.create", `mission:${row.id}`, { name, category: input.category, hp });
  return row.id;
}

export async function listAllMissions() {
  return db.select().from(missionTypes).orderBy(asc(missionTypes.sort), asc(missionTypes.id));
}

// ---------- 賽事類型 ----------

export async function saveTournamentType(input: { id?: number | null; name: string; bonusHp: unknown; sort: unknown; active: boolean }, actorId: number) {
  const name = text(input.name, "類型名稱", 30);
  const bonusHp = int(input.bonusHp, "參加加分", 0, 999);
  const sort = int(input.sort, "排序", 0, 9999);

  const dup = await db
    .select({ id: tournamentTypes.id })
    .from(tournamentTypes)
    .where(input.id ? and(eq(tournamentTypes.name, name), ne(tournamentTypes.id, input.id)) : eq(tournamentTypes.name, name))
    .get();
  if (dup) throw new LedgerError(`已有同名類型「${name}」`);

  if (input.id) {
    const [row] = await db.update(tournamentTypes).set({ name, bonusHp, sort, active: input.active }).where(eq(tournamentTypes.id, input.id)).returning({ id: tournamentTypes.id });
    if (!row) throw new LedgerError("類型不存在");
    await audit(actorId, "tournament_type.update", `tournament_type:${row.id}`, { name, bonusHp, active: input.active });
    return row.id;
  }
  const [row] = await db.insert(tournamentTypes).values({ name, bonusHp, sort, active: input.active }).returning({ id: tournamentTypes.id });
  await audit(actorId, "tournament_type.create", `tournament_type:${row.id}`, { name, bonusHp });
  return row.id;
}

export async function listAllTournamentTypes() {
  return db.select().from(tournamentTypes).orderBy(asc(tournamentTypes.sort), asc(tournamentTypes.id));
}

// ---------- 獎勵與分級 ----------

export async function saveTier(input: { id?: number | null; name: string; sort: unknown }, actorId: number) {
  const name = text(input.name, "分級名稱", 30);
  const sort = int(input.sort, "排序", 0, 9999);
  if (input.id) {
    const [row] = await db.update(rewardTiers).set({ name, sort }).where(eq(rewardTiers.id, input.id)).returning({ id: rewardTiers.id });
    if (!row) throw new LedgerError("分級不存在");
    await audit(actorId, "reward_tier.update", `reward_tier:${row.id}`, { name, sort });
    return row.id;
  }
  const [row] = await db.insert(rewardTiers).values({ name, sort }).returning({ id: rewardTiers.id });
  await audit(actorId, "reward_tier.create", `reward_tier:${row.id}`, { name });
  return row.id;
}

export async function saveReward(
  input: { id?: number | null; tierId: unknown; name: string; costHp: unknown; stock?: unknown; note?: string; active: boolean; sort: unknown },
  actorId: number,
) {
  const name = text(input.name, "獎勵名稱", 50);
  const costHp = int(input.costHp, "所需 HP", 1, 99999);
  const stock = optInt(input.stock, "庫存", 0, 99999);
  const sort = int(input.sort, "排序", 0, 9999);
  const note = text(input.note, "備註", 100, false) || null;
  const tierId = int(input.tierId, "分級", 1, 1e9);
  const tier = await db.select({ id: rewardTiers.id }).from(rewardTiers).where(eq(rewardTiers.id, tierId)).get();
  if (!tier) throw new LedgerError("請選擇分級");

  if (input.id) {
    const [row] = await db.update(rewards).set({ tierId, name, costHp, stock, note, active: input.active, sort }).where(eq(rewards.id, input.id)).returning({ id: rewards.id });
    if (!row) throw new LedgerError("獎勵不存在");
    await audit(actorId, "reward.update", `reward:${row.id}`, { name, costHp, stock, active: input.active, tierId });
    return row.id;
  }
  const [row] = await db.insert(rewards).values({ tierId, name, costHp, stock, note, active: input.active, sort }).returning({ id: rewards.id });
  await audit(actorId, "reward.create", `reward:${row.id}`, { name, costHp, stock, tierId });
  return row.id;
}

export async function listTiersWithAllRewards() {
  const [tiers, items] = await Promise.all([
    db.select().from(rewardTiers).orderBy(asc(rewardTiers.sort), asc(rewardTiers.id)),
    db.select().from(rewards).orderBy(asc(rewards.sort), asc(rewards.costHp), asc(rewards.id)),
  ]);
  return tiers.map((t) => ({ ...t, rewards: items.filter((r) => r.tierId === t.id) }));
}

// ---------- 使用者 ----------

export async function listUsers(q = "", limit = 50) {
  const kw = q.trim();
  const base = db
    .select({
      id: users.id,
      trainerNo: users.trainerNo,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      isBound: users.isBound,
      mustChangePassword: users.mustChangePassword,
      createdAt: users.createdAt,
    })
    .from(users);
  const rows = kw
    ? await base
        .where(or(like(users.trainerNo, `%${kw.toLowerCase()}%`), like(users.displayName, `%${kw}%`), like(users.email, `%${kw.toLowerCase()}%`)))
        .orderBy(asc(users.displayName))
        .limit(limit)
    : await base.orderBy(desc(users.createdAt)).limit(limit);
  return rows;
}

export async function getUserForAdmin(id: number) {
  return db
    .select({
      id: users.id,
      trainerNo: users.trainerNo,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      isBound: users.isBound,
      mustChangePassword: users.mustChangePassword,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .get();
}

export async function saveUser(input: { id: number; displayName: string; trainerNo: string; role: string; isBound: boolean }, actorId: number) {
  const existing = await db.select().from(users).where(eq(users.id, input.id)).get();
  if (!existing) throw new LedgerError("使用者不存在");

  const displayName = text(input.displayName, "暱稱", 30);
  const tn = validateTrainerNo(input.trainerNo);
  if (!tn.ok) throw new LedgerError(tn.error);
  if (!ROLES.includes(input.role as Role)) throw new LedgerError("角色不正確");
  const role = input.role as Role;

  if (tn.value !== existing.trainerNo) {
    const dup = await db.select({ id: users.id }).from(users).where(and(eq(users.trainerNo, tn.value), ne(users.id, existing.id))).get();
    if (dup) throw new LedgerError(`訓練家編號 ${tn.value} 已被其他帳號使用`);
  }
  if (role !== existing.role) {
    if (existing.id === actorId) throw new LedgerError("不能更改自己的角色");
    if (existing.role === "admin") {
      const admins = await db.select({ n: sql<number>`count(*)` }).from(users).where(eq(users.role, "admin")).get();
      if ((admins?.n ?? 0) <= 1) throw new LedgerError("至少要保留一位管理者");
    }
  }

  await db.update(users).set({ displayName, trainerNo: tn.value, role, isBound: input.isBound }).where(eq(users.id, existing.id));

  const changes: Record<string, [unknown, unknown]> = {};
  if (displayName !== existing.displayName) changes.displayName = [existing.displayName, displayName];
  if (tn.value !== existing.trainerNo) changes.trainerNo = [existing.trainerNo, tn.value];
  if (role !== existing.role) changes.role = [existing.role, role];
  if (input.isBound !== existing.isBound) changes.isBound = [existing.isBound, input.isBound];
  if (Object.keys(changes).length) await audit(actorId, "user.update", `user:${existing.id}`, changes);
}

/** 重設為臨時密碼；回傳明碼只顯示一次。踢掉該帳號所有 session。 */
export async function resetPassword(userId: number, actorId: number): Promise<string> {
  const existing = await db.select({ id: users.id, trainerNo: users.trainerNo }).from(users).where(eq(users.id, userId)).get();
  if (!existing) throw new LedgerError("使用者不存在");
  const temp = generateTempPassword();
  await db.update(users).set({ passwordHash: await hashPassword(temp), mustChangePassword: true }).where(eq(users.id, userId));
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await audit(actorId, "user.reset_password", `user:${userId}`, { trainerNo: existing.trainerNo });
  return temp;
}

// ---------- 設定 ----------

export async function saveSettings(input: { playerClaimsEnabled: boolean; attributeOfMonth: string }, actorId: number) {
  const attr = text(input.attributeOfMonth, "當月屬性", 20, false);
  await setSetting(SETTING_KEYS.playerClaimsEnabled, input.playerClaimsEnabled ? "true" : "false");
  await setSetting(SETTING_KEYS.attributeOfMonth, attr);
  await audit(actorId, "settings.update", "settings", { playerClaimsEnabled: input.playerClaimsEnabled, attributeOfMonth: attr });
}

// ---------- 賽季 ----------

export async function listSeasons() {
  return db.select().from(seasons).orderBy(desc(seasons.startsOn), desc(seasons.id));
}

export async function renameSeason(id: number, name: string, actorId: number) {
  const n = text(name, "賽季名稱", 30);
  const [row] = await db.update(seasons).set({ name: n }).where(eq(seasons.id, id)).returning({ id: seasons.id });
  if (!row) throw new LedgerError("賽季不存在");
  await audit(actorId, "season.rename", `season:${id}`, { name: n });
}

/**
 * 提前結算目前賽季：舊賽季結束於昨天並標記關閉；新賽季從今天起到當年年底。
 * 今天若是 12/31，新賽季直接是明年整年。
 */
export async function closeCurrentSeason(actorId: number) {
  const today = todayTaipei();
  const current = await getSeasonFor(today);
  if (current.closedAt) throw new LedgerError("目前賽季已經結算過了");
  if (current.startsOn >= today) throw new LedgerError(`「${current.name}」今天才開始，不能在同一天再次結算`);

  const yesterday = addDays(today, -1);
  const oldEnd = yesterday < current.startsOn ? current.startsOn : yesterday;

  const isDec31 = today.slice(5) === "12-31";
  const newStart = isDec31 ? `${Number(today.slice(0, 4)) + 1}-01-01` : today;
  const newYear = newStart.slice(0, 4);
  const newName = isDec31 || newStart.slice(5) === "01-01" ? `${newYear} 賽季` : `${newYear} 賽季（${Number(newStart.slice(5, 7))}/${Number(newStart.slice(8))} 起）`;

  return db.transaction(async (tx) => {
    await tx.update(seasons).set({ endsOn: oldEnd, closedAt: new Date() }).where(eq(seasons.id, current.id));
    const [next] = await tx.insert(seasons).values({ name: newName, startsOn: newStart, endsOn: `${newYear}-12-31` }).returning();
    await tx.insert(auditLog).values({ actorId, action: "season.close", target: `season:${current.id}`, detail: JSON.stringify({ closed: current.name, endsOn: oldEnd, next: next.name }) });
    return { closed: { ...current, endsOn: oldEnd }, next };
  });
}

// ---------- 總覽 / 稽核 ----------

export async function adminOverview() {
  const [u, pending, m, r, t] = await Promise.all([
    db.select({ n: sql<number>`count(*)`, bound: sql<number>`sum(case when is_bound then 1 else 0 end)` }).from(users).get(),
    db.select({ n: sql<number>`count(*)` }).from(claims).where(eq(claims.status, "pending")).get(),
    db.select({ n: sql<number>`count(*)` }).from(missionTypes).where(eq(missionTypes.active, true)).get(),
    db.select({ n: sql<number>`count(*)` }).from(rewards).where(eq(rewards.active, true)).get(),
    db.select({ n: sql<number>`count(*)` }).from(tournamentTypes).where(eq(tournamentTypes.active, true)).get(),
  ]);
  return { users: u?.n ?? 0, bound: u?.bound ?? 0, pendingClaims: pending?.n ?? 0, missions: m?.n ?? 0, rewards: r?.n ?? 0, tournamentTypes: t?.n ?? 0 };
}

export async function listAudit(limit = 100) {
  return db
    .select({ id: auditLog.id, action: auditLog.action, target: auditLog.target, detail: auditLog.detail, createdAt: auditLog.createdAt, actorName: users.displayName })
    .from(auditLog)
    .leftJoin(users, eq(auditLog.actorId, users.id))
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(limit);
}
