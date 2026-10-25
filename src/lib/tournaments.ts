import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  ledgerEntries,
  missionTypes,
  tournamentEntries,
  tournamentTypes,
  tournaments,
  users,
  type MissionType,
  type TournamentType,
} from "@/db/schema";
import { LedgerError } from "./ledger-write";
import { fmtShort, isValidDateStr, todayTaipei, type DateStr } from "./period";
import { getSeasonFor } from "./seasons";
import { settleUser, type Dbx, type SettleResult } from "./settlement";

export type EntryInput = { userId: number; wins: number; completed: boolean };

const TOURNAMENT_MISSION_CODES = ["tournament_join", "tournament_win", "tournament_complete", "tournament_bonus"] as const;
type TournamentMissions = Record<(typeof TOURNAMENT_MISSION_CODES)[number], MissionType>;

async function loadTournamentMissions(dbx: Dbx): Promise<TournamentMissions> {
  const rows = await dbx
    .select()
    .from(missionTypes)
    .where(inArray(missionTypes.code, [...TOURNAMENT_MISSION_CODES]));
  const map = Object.fromEntries(rows.map((r) => [r.code, r])) as Partial<TournamentMissions>;
  for (const c of TOURNAMENT_MISSION_CODES) if (!map[c]) throw new LedgerError(`任務目錄缺少 ${c}，請重新執行 db:seed`);
  return map as TournamentMissions;
}

function validateEntries(entries: EntryInput[]) {
  if (entries.length === 0) throw new LedgerError("至少要有一位參賽者");
  const ids = new Set<number>();
  for (const e of entries) {
    if (!Number.isInteger(e.userId) || e.userId <= 0) throw new LedgerError("參賽者資料不正確");
    if (ids.has(e.userId)) throw new LedgerError("同一位訓練家重複出現");
    ids.add(e.userId);
    if (!Number.isInteger(e.wins) || e.wins < 0 || e.wins > 30) throw new LedgerError("勝場數須為 0–30 的整數");
  }
}

async function assertAllBound(dbx: Dbx, userIds: number[]) {
  const rows = await dbx
    .select({ id: users.id, displayName: users.displayName, isBound: users.isBound })
    .from(users)
    .where(inArray(users.id, userIds));
  if (rows.length !== userIds.length) throw new LedgerError("有參賽者不存在");
  const unbound = rows.filter((r) => !r.isBound).map((r) => r.displayName);
  if (unbound.length) throw new LedgerError(`尚未綁定，不能累點：${unbound.join("、")}`);
}

async function validateHeldOn(heldOn: string) {
  if (!isValidDateStr(heldOn)) throw new LedgerError("日期格式不正確");
  const today = todayTaipei();
  if (heldOn > today) throw new LedgerError("賽事日期不能是未來");
  const season = await getSeasonFor(today);
  if (heldOn < season.startsOn) throw new LedgerError(`賽事日期必須在 ${season.name} 內`);
  return season;
}

/** 替一位參賽者寫入這場賽事的所有基本點數 */
async function writeEntryLedger(
  dbx: Dbx,
  p: {
    tournamentId: number;
    type: TournamentType;
    heldOn: DateStr;
    seasonId: number;
    actorId: number;
    entry: EntryInput;
    missions: TournamentMissions;
  },
) {
  const base = {
    userId: p.entry.userId,
    seasonId: p.seasonId,
    source: "tournament" as const,
    tournamentId: p.tournamentId,
    createdBy: p.actorId,
    occurredOn: p.heldOn,
  };
  const label = `${p.type.name} ${fmtShort(p.heldOn)}`;
  const rows = [
    { ...base, delta: p.missions.tournament_join.hp, missionTypeId: p.missions.tournament_join.id, note: label },
    ...(p.entry.wins > 0
      ? [{ ...base, delta: p.entry.wins * p.missions.tournament_win.hp, missionTypeId: p.missions.tournament_win.id, note: `${label}・${p.entry.wins} 勝` }]
      : []),
    ...(p.entry.completed
      ? [{ ...base, delta: p.missions.tournament_complete.hp, missionTypeId: p.missions.tournament_complete.id, note: label }]
      : []),
    ...(p.type.bonusHp > 0
      ? [{ ...base, delta: p.type.bonusHp, missionTypeId: p.missions.tournament_bonus.id, note: `${p.type.name}加分` }]
      : []),
  ];
  await dbx.insert(ledgerEntries).values(rows);
}

export type CreateTournamentInput = { typeId: number; heldOn: string; name?: string | null; actorId: number; entries: EntryInput[] };

/** 建立賽事 + 批次記錄所有參賽者 + 自動結算門檻任務，一個交易 */
export async function createTournament(input: CreateTournamentInput): Promise<{ id: number; settled: Map<number, SettleResult> }> {
  const type = await db.select().from(tournamentTypes).where(eq(tournamentTypes.id, input.typeId)).get();
  if (!type || !type.active) throw new LedgerError("賽事類型不存在或已停用");
  const season = await validateHeldOn(input.heldOn);
  validateEntries(input.entries);
  await assertAllBound(db, input.entries.map((e) => e.userId));

  return db.transaction(async (tx) => {
    const missions = await loadTournamentMissions(tx);
    const [t] = await tx
      .insert(tournaments)
      .values({ typeId: type.id, heldOn: input.heldOn, name: input.name?.trim() || null, createdBy: input.actorId })
      .returning({ id: tournaments.id });

    await tx.insert(tournamentEntries).values(input.entries.map((e) => ({ tournamentId: t.id, ...e })));

    const settled = new Map<number, SettleResult>();
    for (const entry of input.entries) {
      await writeEntryLedger(tx, { tournamentId: t.id, type, heldOn: input.heldOn, seasonId: season.id, actorId: input.actorId, entry, missions });
      settled.set(
        entry.userId,
        await settleUser(tx, { userId: entry.userId, date: input.heldOn, seasonId: season.id, tournamentId: t.id, actorId: input.actorId }),
      );
    }
    return { id: t.id, settled };
  });
}

/** 事後補登參賽者 */
export async function addEntries(input: { tournamentId: number; actorId: number; entries: EntryInput[] }): Promise<Map<number, SettleResult>> {
  const t = await db
    .select({ t: tournaments, type: tournamentTypes })
    .from(tournaments)
    .innerJoin(tournamentTypes, eq(tournaments.typeId, tournamentTypes.id))
    .where(eq(tournaments.id, input.tournamentId))
    .get();
  if (!t) throw new LedgerError("賽事不存在");
  validateEntries(input.entries);
  await assertAllBound(db, input.entries.map((e) => e.userId));

  const existing = await db
    .select({ userId: tournamentEntries.userId })
    .from(tournamentEntries)
    .where(eq(tournamentEntries.tournamentId, input.tournamentId));
  const dup = input.entries.filter((e) => existing.some((x) => x.userId === e.userId));
  if (dup.length) throw new LedgerError("有參賽者已在這場賽事中");

  const season = await getSeasonFor(t.t.heldOn);

  return db.transaction(async (tx) => {
    const missions = await loadTournamentMissions(tx);
    await tx.insert(tournamentEntries).values(input.entries.map((e) => ({ tournamentId: input.tournamentId, ...e })));
    const settled = new Map<number, SettleResult>();
    for (const entry of input.entries) {
      await writeEntryLedger(tx, { tournamentId: t.t.id, type: t.type, heldOn: t.t.heldOn, seasonId: season.id, actorId: input.actorId, entry, missions });
      settled.set(
        entry.userId,
        await settleUser(tx, { userId: entry.userId, date: t.t.heldOn, seasonId: season.id, tournamentId: t.t.id, actorId: input.actorId }),
      );
    }
    return settled;
  });
}

/**
 * 移除一位參賽者：沖銷他這場的所有基本點數、刪除參賽列、重新結算門檻
 * （不再達標的獎勵會被自動撤銷）。
 */
export async function removeEntry(input: { entryId: number; actorId: number; reason: string }): Promise<SettleResult> {
  const reason = input.reason.trim();
  if (!reason) throw new LedgerError("請填寫移除理由");

  const row = await db
    .select({ entry: tournamentEntries, heldOn: tournaments.heldOn })
    .from(tournamentEntries)
    .innerJoin(tournaments, eq(tournamentEntries.tournamentId, tournaments.id))
    .where(eq(tournamentEntries.id, input.entryId))
    .get();
  if (!row) throw new LedgerError("找不到這筆參賽紀錄");
  const season = await getSeasonFor(row.heldOn);
  const today = todayTaipei();

  return db.transaction(async (tx) => {
    const originals = await tx
      .select()
      .from(ledgerEntries)
      .where(
        and(
          eq(ledgerEntries.tournamentId, row.entry.tournamentId),
          eq(ledgerEntries.userId, row.entry.userId),
          eq(ledgerEntries.source, "tournament"),
          sql`not exists (select 1 from ledger_entries r where r.reverses_id = ${ledgerEntries.id})`,
        ),
      );
    if (originals.length) {
      await tx.insert(ledgerEntries).values(
        originals.map((o) => ({
          userId: o.userId,
          seasonId: o.seasonId,
          delta: -o.delta,
          source: "reversal" as const,
          missionTypeId: o.missionTypeId,
          tournamentId: o.tournamentId,
          reversesId: o.id,
          periodKey: o.periodKey,
          note: reason,
          createdBy: input.actorId,
          occurredOn: today,
        })),
      );
    }
    await tx.delete(tournamentEntries).where(eq(tournamentEntries.id, input.entryId));
    return settleUser(tx, {
      userId: row.entry.userId,
      date: row.heldOn,
      seasonId: season.id,
      tournamentId: row.entry.tournamentId,
      actorId: input.actorId,
    });
  });
}

// ---------- 查詢 ----------

export async function listTournaments(limit = 50) {
  return db
    .select({
      id: tournaments.id,
      heldOn: tournaments.heldOn,
      name: tournaments.name,
      typeName: tournamentTypes.name,
      bonusHp: tournamentTypes.bonusHp,
      createdByName: users.displayName,
      createdAt: tournaments.createdAt,
      entryCount: sql<number>`(select count(*) from tournament_entries e where e.tournament_id = ${tournaments.id})`,
    })
    .from(tournaments)
    .innerJoin(tournamentTypes, eq(tournaments.typeId, tournamentTypes.id))
    .innerJoin(users, eq(tournaments.createdBy, users.id))
    .orderBy(desc(tournaments.heldOn), desc(tournaments.id))
    .limit(limit);
}

export async function getTournamentDetail(id: number) {
  const head = await db
    .select({
      id: tournaments.id,
      heldOn: tournaments.heldOn,
      name: tournaments.name,
      typeId: tournaments.typeId,
      typeName: tournamentTypes.name,
      bonusHp: tournamentTypes.bonusHp,
      createdByName: users.displayName,
      createdAt: tournaments.createdAt,
    })
    .from(tournaments)
    .innerJoin(tournamentTypes, eq(tournaments.typeId, tournamentTypes.id))
    .innerJoin(users, eq(tournaments.createdBy, users.id))
    .where(eq(tournaments.id, id))
    .get();
  if (!head) return null;

  const entries = await db
    .select({
      id: tournamentEntries.id,
      userId: tournamentEntries.userId,
      wins: tournamentEntries.wins,
      completed: tournamentEntries.completed,
      displayName: users.displayName,
      trainerNo: users.trainerNo,
      points: sql<number>`(
        select coalesce(sum(l.delta), 0) from ledger_entries l
        where l.tournament_id = ${tournamentEntries.tournamentId}
          and l.user_id = ${tournamentEntries.userId}
          and l.source = 'tournament'
          and not exists (select 1 from ledger_entries r where r.reverses_id = l.id)
      )`,
    })
    .from(tournamentEntries)
    .innerJoin(users, eq(tournamentEntries.userId, users.id))
    .where(eq(tournamentEntries.tournamentId, id))
    .orderBy(desc(tournamentEntries.wins), users.displayName);

  const awards = await db
    .select({
      id: ledgerEntries.id,
      delta: ledgerEntries.delta,
      note: ledgerEntries.note,
      displayName: users.displayName,
      missionName: missionTypes.name,
      reversedById: sql<number | null>`(select r.id from ledger_entries r where r.reverses_id = ${ledgerEntries.id} limit 1)`,
    })
    .from(ledgerEntries)
    .innerJoin(users, eq(ledgerEntries.userId, users.id))
    .innerJoin(missionTypes, eq(ledgerEntries.missionTypeId, missionTypes.id))
    .where(and(eq(ledgerEntries.tournamentId, id), eq(ledgerEntries.source, "system_rule")))
    .orderBy(ledgerEntries.id);

  return { ...head, entries, awards };
}

export type TournamentDetail = NonNullable<Awaited<ReturnType<typeof getTournamentDetail>>>;

export async function listActiveTournamentTypes() {
  return db.select().from(tournamentTypes).where(eq(tournamentTypes.active, true)).orderBy(tournamentTypes.sort);
}

/** 給名單選擇器用：所有已綁定的訓練家 */
export async function listBoundPlayers() {
  return db
    .select({ id: users.id, trainerNo: users.trainerNo, displayName: users.displayName })
    .from(users)
    .where(eq(users.isBound, true))
    .orderBy(users.displayName);
}
