import "server-only";
import { and, asc, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import { db, type Dbx } from "@/db";
import { ledgerEntries, missionTypes, tournamentEntries, tournaments, type AutoRule, type MissionType } from "@/db/schema";
import { monthRange, periodKeyFor, weekRange, type DateStr } from "./period";

export type { Dbx };

export type RangeStats = { tournaments: number; wins: number; types: number };

/** 某區間內的參賽場次、總勝場、不同賽事類型數 */
export async function statsInRange(dbx: Dbx, userId: number, start: DateStr, end: DateStr): Promise<RangeStats> {
  const row = await dbx
    .select({
      tournaments: sql<number>`count(*)`,
      wins: sql<number>`coalesce(sum(${tournamentEntries.wins}), 0)`,
      types: sql<number>`count(distinct ${tournaments.typeId})`,
    })
    .from(tournamentEntries)
    .innerJoin(tournaments, eq(tournamentEntries.tournamentId, tournaments.id))
    .where(
      and(
        eq(tournamentEntries.userId, userId),
        // 只計已核准入帳的成績；報名中 / 待審 / 已駁回不觸發門檻任務
        eq(tournamentEntries.status, "approved"),
        gte(tournaments.heldOn, start),
        lte(tournaments.heldOn, end),
      ),
    )
    .get();
  return { tournaments: row?.tournaments ?? 0, wins: row?.wins ?? 0, types: row?.types ?? 0 };
}

function metricOf(rule: AutoRule, s: RangeStats): number {
  switch (rule.kind) {
    case "tournament_count":
      return s.tournaments;
    case "win_count":
      return s.wins;
    case "distinct_tournament_types":
      return s.types;
  }
}

function metricLabel(rule: AutoRule, current: number): string {
  const scope = rule.scope === "week" ? "本週" : "本月";
  switch (rule.kind) {
    case "tournament_count":
      return `${scope}參賽 ${current} 場`;
    case "win_count":
      return `${scope}累積 ${current} 勝`;
    case "distinct_tournament_types":
      return `${scope}參加 ${current} 種賽事`;
  }
}

export async function listAutoMissions(dbx: Dbx = db): Promise<MissionType[]> {
  return dbx
    .select()
    .from(missionTypes)
    .where(and(eq(missionTypes.active, true), isNotNull(missionTypes.autoRule)))
    .orderBy(asc(missionTypes.sort));
}

async function statsByScope(dbx: Dbx, userId: number, date: DateStr) {
  const w = weekRange(date);
  const m = monthRange(date);
  return {
    week: await statsInRange(dbx, userId, w.start, w.end),
    month: await statsInRange(dbx, userId, m.start, m.end),
  };
}

export type SettleResult = {
  awarded: { mission: MissionType; delta: number }[];
  revoked: { mission: MissionType; delta: number }[];
};

/**
 * 以 date 所屬的週 / 月重新評估所有門檻任務：
 * - 達標且本期尚無有效獎勵 → 入帳（source = system_rule）
 * - 不達標但本期有有效獎勵（例如參賽紀錄被移除）→ 自動撤銷（寫沖銷）
 * 冪等：重複呼叫不會重複入帳。
 */
export async function settleUser(
  dbx: Dbx,
  input: { userId: number; date: DateStr; seasonId: number; tournamentId?: number | null; actorId?: number | null },
): Promise<SettleResult> {
  const missions = await listAutoMissions(dbx);
  const stats = await statsByScope(dbx, input.userId, input.date);
  const result: SettleResult = { awarded: [], revoked: [] };

  for (const mission of missions) {
    const rule = mission.autoRule!;
    const current = metricOf(rule, stats[rule.scope]);
    const periodKey = periodKeyFor(rule.scope, input.date)!;

    // 本期仍有效（未被沖銷）的獎勵。
    // 注意：這裡刻意用 NOT EXISTS 篩選，而不是在 select 裡放相關子查詢欄位 ——
    // 後者在 libsql 交易內會回傳 null（看不到已 commit 的沖銷列），導致撤銷後無法重新發放。
    const active = await dbx
      .select({ id: ledgerEntries.id, delta: ledgerEntries.delta })
      .from(ledgerEntries)
      .where(
        and(
          eq(ledgerEntries.userId, input.userId),
          eq(ledgerEntries.missionTypeId, mission.id),
          eq(ledgerEntries.periodKey, periodKey),
          eq(ledgerEntries.source, "system_rule"),
          sql`not exists (select 1 from ledger_entries r where r.reverses_id = ${ledgerEntries.id})`,
        ),
      )
      .get();

    if (current >= rule.threshold && !active) {
      await dbx.insert(ledgerEntries).values({
        userId: input.userId,
        seasonId: input.seasonId,
        delta: mission.hp,
        source: "system_rule",
        missionTypeId: mission.id,
        tournamentId: input.tournamentId ?? null,
        periodKey,
        note: metricLabel(rule, current),
        createdBy: null,
        occurredOn: input.date,
      });
      result.awarded.push({ mission, delta: mission.hp });
    } else if (current < rule.threshold && active) {
      await dbx.insert(ledgerEntries).values({
        userId: input.userId,
        seasonId: input.seasonId,
        delta: -active.delta,
        source: "reversal",
        missionTypeId: mission.id,
        tournamentId: input.tournamentId ?? null,
        reversesId: active.id,
        periodKey,
        note: `參賽紀錄變更後不再達標（${metricLabel(rule, current)}）`,
        createdBy: input.actorId ?? null,
        occurredOn: input.date,
      });
      result.revoked.push({ mission, delta: -active.delta });
    }
  }
  return result;
}

// ---------- 進度（玩家首頁 / 櫃台玩家卡） ----------

export type ProgressItem = {
  id: number;
  name: string;
  hp: number;
  scope: "week" | "month";
  current: number;
  threshold: number;
  awarded: boolean;
};

export type Progress = { items: ProgressItem[]; week: RangeStats; month: RangeStats };

export async function getProgress(userId: number, date: DateStr): Promise<Progress> {
  const [missions, stats] = await Promise.all([listAutoMissions(), statsByScope(db, userId, date)]);
  const items: ProgressItem[] = [];

  for (const mission of missions) {
    const rule = mission.autoRule!;
    const periodKey = periodKeyFor(rule.scope, date)!;
    const award = await db
      .select({ n: sql<number>`count(*)` })
      .from(ledgerEntries)
      .where(
        and(
          eq(ledgerEntries.userId, userId),
          eq(ledgerEntries.missionTypeId, mission.id),
          eq(ledgerEntries.periodKey, periodKey),
          eq(ledgerEntries.source, "system_rule"),
          sql`not exists (select 1 from ledger_entries r where r.reverses_id = ${ledgerEntries.id})`,
        ),
      )
      .get();
    items.push({
      id: mission.id,
      name: mission.name,
      hp: mission.hp,
      scope: rule.scope,
      current: metricOf(rule, stats[rule.scope]),
      threshold: rule.threshold,
      awarded: (award?.n ?? 0) > 0,
    });
  }
  return { items, ...stats };
}
