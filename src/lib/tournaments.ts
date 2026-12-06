import "server-only";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  ledgerEntries,
  missionTypes,
  tournamentEntries,
  tournamentTypes,
  tournaments,
  users,
  type EntryStatus,
  type MissionType,
  type TournamentStatus,
  type TournamentType,
} from "@/db/schema";
import { LedgerError } from "./ledger-write";
import { fmtShort, isValidDateStr, todayTaipei, type DateStr } from "./period";
import { getSeasonFor } from "./seasons";
import { settleUser, type Dbx, type SettleResult } from "./settlement";

export type EntryInput = { userId: number; wins: number; completed: boolean };

export const ENTRY_STATUS_LABEL: Record<EntryStatus, string> = {
  registered: "已報名",
  pending: "待審",
  approved: "已入帳",
  rejected: "已駁回",
};

// ---------- 報名碼 ----------

// 去掉易混淆的 0/O/1/I；玩家在櫃台口頭或掃碼都用得到
const JOIN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomJoinCode(len = 5): string {
  let s = "";
  for (let i = 0; i < len; i++) s += JOIN_ALPHABET[Math.floor(Math.random() * JOIN_ALPHABET.length)];
  return s;
}

async function uniqueJoinCode(dbx: Dbx): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const code = randomJoinCode();
    const hit = await dbx.select({ id: tournaments.id }).from(tournaments).where(eq(tournaments.joinCode, code)).get();
    if (!hit) return code;
  }
  throw new LedgerError("無法產生報名碼，請重試");
}

function validateWins(wins: number) {
  if (!Number.isInteger(wins) || wins < 0 || wins > 30) throw new LedgerError("勝場數須為 0–30 的整數");
}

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
    validateWins(e.wins);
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

export type CreateTournamentInput = {
  typeId: number;
  heldOn: string;
  name?: string | null;
  actorId: number;
  /** 店員當場記好的名單；留空則只建「賽事殼」開放玩家自助報名 */
  entries?: EntryInput[];
  /** 預設 open（開放報名） */
  status?: TournamentStatus;
};

/**
 * 建立賽事。可只建殼（status=open、產生報名碼，供玩家自助報名），
 * 或同時帶一份店員已記好的名單 → 這些參賽者直接 approved 並立即入帳與結算。
 */
export async function createTournament(
  input: CreateTournamentInput,
): Promise<{ id: number; joinCode: string; settled: Map<number, SettleResult> }> {
  const entries = input.entries ?? [];
  const type = await db.select().from(tournamentTypes).where(eq(tournamentTypes.id, input.typeId)).get();
  if (!type || !type.active) throw new LedgerError("賽事類型不存在或已停用");
  const season = await validateHeldOn(input.heldOn);
  if (entries.length) {
    validateEntries(entries);
    await assertAllBound(db, entries.map((e) => e.userId));
  }

  return db.transaction(async (tx) => {
    const missions = await loadTournamentMissions(tx);
    const joinCode = await uniqueJoinCode(tx);
    const [t] = await tx
      .insert(tournaments)
      .values({ typeId: type.id, heldOn: input.heldOn, name: input.name?.trim() || null, status: input.status ?? "open", joinCode, createdBy: input.actorId })
      .returning({ id: tournaments.id });

    const settled = new Map<number, SettleResult>();
    if (entries.length) {
      // 店員當場記的名單直接核准入帳
      await tx.insert(tournamentEntries).values(entries.map((e) => ({ tournamentId: t.id, status: "approved" as const, ...e })));
      for (const entry of entries) {
        await writeEntryLedger(tx, { tournamentId: t.id, type, heldOn: input.heldOn, seasonId: season.id, actorId: input.actorId, entry, missions });
        settled.set(
          entry.userId,
          await settleUser(tx, { userId: entry.userId, date: input.heldOn, seasonId: season.id, tournamentId: t.id, actorId: input.actorId }),
        );
      }
    }
    return { id: t.id, joinCode, settled };
  });
}

// ---------- 玩家自助報名 / 回報成績 ----------

/** 玩家自助報名：用賽事 id 或報名碼加入，建立一筆 registered（尚無點數） */
export async function joinTournament(input: { tournamentId?: number; joinCode?: string; userId: number }) {
  const code = input.joinCode?.trim().toUpperCase();
  const t = code
    ? await db.select().from(tournaments).where(eq(tournaments.joinCode, code)).get()
    : input.tournamentId
      ? await db.select().from(tournaments).where(eq(tournaments.id, input.tournamentId)).get()
      : undefined;
  if (!t) throw new LedgerError(code ? "報名碼不正確" : "賽事不存在");
  if (t.status !== "open") throw new LedgerError("這場賽事已截止報名");

  const user = await db.select({ isBound: users.isBound }).from(users).where(eq(users.id, input.userId)).get();
  if (!user) throw new LedgerError("帳號不存在");
  if (!user.isBound) throw new LedgerError("請先到櫃台完成編號核對，綁定後才能報名");

  const existing = await db
    .select({ id: tournamentEntries.id })
    .from(tournamentEntries)
    .where(and(eq(tournamentEntries.tournamentId, t.id), eq(tournamentEntries.userId, input.userId)))
    .get();
  if (existing) throw new LedgerError("你已經報名這場賽事了");

  const [entry] = await db
    .insert(tournamentEntries)
    .values({ tournamentId: t.id, userId: input.userId, wins: 0, completed: false, status: "registered" })
    .returning();
  return { tournament: t, entry };
}

/** 玩家回報自己的成績 → 進入待審（approved 後只能由店員更正） */
export async function submitResult(input: { entryId: number; userId: number; wins: number; completed: boolean }) {
  validateWins(input.wins);
  const row = await db
    .select({ status: tournamentEntries.status, userId: tournamentEntries.userId })
    .from(tournamentEntries)
    .where(eq(tournamentEntries.id, input.entryId))
    .get();
  if (!row || row.userId !== input.userId) throw new LedgerError("找不到你的參賽紀錄");
  if (row.status === "approved") throw new LedgerError("成績已入帳，如需更正請洽店員");

  const [upd] = await db
    .update(tournamentEntries)
    .set({
      wins: input.wins,
      completed: input.completed,
      status: "pending",
      reportedAt: new Date(),
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
    })
    .where(and(eq(tournamentEntries.id, input.entryId), eq(tournamentEntries.userId, input.userId), ne(tournamentEntries.status, "approved")))
    .returning({ id: tournamentEntries.id });
  if (!upd) throw new LedgerError("成績已入帳，無法修改");
  return upd;
}

/** 玩家取消自己尚未入帳的報名 */
export async function cancelRegistration(input: { entryId: number; userId: number }): Promise<void> {
  const [del] = await db
    .delete(tournamentEntries)
    .where(and(eq(tournamentEntries.id, input.entryId), eq(tournamentEntries.userId, input.userId), ne(tournamentEntries.status, "approved")))
    .returning({ id: tournamentEntries.id });
  if (!del) throw new LedgerError("成績已入帳，無法取消");
}

// ---------- 店員審核 / 賽事狀態 ----------

/** 開放 / 截止報名 */
export async function setTournamentStatus(input: { tournamentId: number; status: TournamentStatus; actorId: number }): Promise<void> {
  const [upd] = await db
    .update(tournaments)
    .set({ status: input.status })
    .where(eq(tournaments.id, input.tournamentId))
    .returning({ id: tournaments.id });
  if (!upd) throw new LedgerError("賽事不存在");
}

/**
 * 店員審核一筆成績。
 * - 核准：可一併更正勝場 / 完賽，寫入帳本並結算門檻（走與建立賽事相同的 writeEntryLedger + settleUser）。
 * - 駁回：標記 rejected，不入帳，理由必填。
 * 比照申報審核：先用條件更新佔住該筆，寫帳失敗則還原，避免雙擊重複入帳。
 */
export async function reviewEntry(input: {
  entryId: number;
  actorId: number;
  decision: "approve" | "reject";
  wins?: number;
  completed?: boolean;
  note?: string | null;
}): Promise<SettleResult> {
  const empty: SettleResult = { awarded: [], revoked: [] };
  const row = await db
    .select({ entry: tournamentEntries, t: tournaments, type: tournamentTypes })
    .from(tournamentEntries)
    .innerJoin(tournaments, eq(tournamentEntries.tournamentId, tournaments.id))
    .innerJoin(tournamentTypes, eq(tournaments.typeId, tournamentTypes.id))
    .where(eq(tournamentEntries.id, input.entryId))
    .get();
  if (!row) throw new LedgerError("找不到這筆參賽紀錄");
  const { entry } = row;
  if (entry.status === "approved") throw new LedgerError("此成績已入帳");

  if (input.decision === "reject") {
    const note = input.note?.trim();
    if (!note) throw new LedgerError("駁回請填寫理由，玩家會看到");
    const [taken] = await db
      .update(tournamentEntries)
      .set({ status: "rejected", reviewedBy: input.actorId, reviewedAt: new Date(), reviewNote: note })
      .where(and(eq(tournamentEntries.id, entry.id), ne(tournamentEntries.status, "approved")))
      .returning({ id: tournamentEntries.id });
    if (!taken) throw new LedgerError("此成績剛被其他店員處理了");
    return empty;
  }

  const wins = input.wins ?? entry.wins;
  const completed = input.completed ?? entry.completed;
  validateWins(wins);
  await assertAllBound(db, [entry.userId]);
  const season = await getSeasonFor(row.t.heldOn);

  // 先佔住：設為 approved 並寫上更正後成績；條件確保不會被兩次核准
  const [taken] = await db
    .update(tournamentEntries)
    .set({ wins, completed, status: "approved", reviewedBy: input.actorId, reviewedAt: new Date(), reviewNote: input.note?.trim() || null })
    .where(and(eq(tournamentEntries.id, entry.id), ne(tournamentEntries.status, "approved")))
    .returning({ id: tournamentEntries.id });
  if (!taken) throw new LedgerError("此成績剛被其他店員處理了");

  try {
    return await db.transaction(async (tx) => {
      const missions = await loadTournamentMissions(tx);
      await writeEntryLedger(tx, {
        tournamentId: row.t.id,
        type: row.type,
        heldOn: row.t.heldOn,
        seasonId: season.id,
        actorId: input.actorId,
        entry: { userId: entry.userId, wins, completed },
        missions,
      });
      return settleUser(tx, { userId: entry.userId, date: row.t.heldOn, seasonId: season.id, tournamentId: row.t.id, actorId: input.actorId });
    });
  } catch (e) {
    // 寫帳失敗 → 還原這筆的狀態與成績
    await db
      .update(tournamentEntries)
      .set({
        wins: entry.wins,
        completed: entry.completed,
        status: entry.status,
        reviewedBy: entry.reviewedBy,
        reviewedAt: entry.reviewedAt,
        reviewNote: entry.reviewNote,
      })
      .where(eq(tournamentEntries.id, entry.id));
    throw e;
  }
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
      status: tournaments.status,
      joinCode: tournaments.joinCode,
      typeName: tournamentTypes.name,
      bonusHp: tournamentTypes.bonusHp,
      createdByName: users.displayName,
      createdAt: tournaments.createdAt,
      entryCount: sql<number>`(select count(*) from tournament_entries e where e.tournament_id = ${tournaments.id} and e.status = 'approved')`,
      pendingCount: sql<number>`(select count(*) from tournament_entries e where e.tournament_id = ${tournaments.id} and e.status = 'pending')`,
      registeredCount: sql<number>`(select count(*) from tournament_entries e where e.tournament_id = ${tournaments.id} and e.status = 'registered')`,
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
      status: tournaments.status,
      joinCode: tournaments.joinCode,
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
      status: tournamentEntries.status,
      reportedAt: tournamentEntries.reportedAt,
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

// ---------- 玩家端查詢 ----------

/** 招募中的賽事（玩家可報名），附上本人是否已報名與其狀態 */
export async function listOpenTournamentsForPlayer(userId: number) {
  return db
    .select({
      id: tournaments.id,
      heldOn: tournaments.heldOn,
      name: tournaments.name,
      typeName: tournamentTypes.name,
      bonusHp: tournamentTypes.bonusHp,
      participantCount: sql<number>`(select count(*) from tournament_entries e where e.tournament_id = ${tournaments.id})`,
      myEntryId: sql<number | null>`(select e.id from tournament_entries e where e.tournament_id = ${tournaments.id} and e.user_id = ${userId} limit 1)`,
      myStatus: sql<EntryStatus | null>`(select e.status from tournament_entries e where e.tournament_id = ${tournaments.id} and e.user_id = ${userId} limit 1)`,
    })
    .from(tournaments)
    .innerJoin(tournamentTypes, eq(tournaments.typeId, tournamentTypes.id))
    .where(eq(tournaments.status, "open"))
    .orderBy(desc(tournaments.heldOn), desc(tournaments.id));
}

/** 玩家自己的參賽紀錄（報名、待審、已入帳、已駁回），含本場實得點數 */
export async function listEntriesForPlayer(userId: number, limit = 50) {
  return db
    .select({
      id: tournamentEntries.id,
      wins: tournamentEntries.wins,
      completed: tournamentEntries.completed,
      status: tournamentEntries.status,
      reviewNote: tournamentEntries.reviewNote,
      heldOn: tournaments.heldOn,
      name: tournaments.name,
      tournamentStatus: tournaments.status,
      typeName: tournamentTypes.name,
      bonusHp: tournamentTypes.bonusHp,
      points: sql<number>`(
        select coalesce(sum(l.delta), 0) from ledger_entries l
        where l.tournament_id = ${tournamentEntries.tournamentId}
          and l.user_id = ${tournamentEntries.userId}
          and not exists (select 1 from ledger_entries r where r.reverses_id = l.id)
      )`,
    })
    .from(tournamentEntries)
    .innerJoin(tournaments, eq(tournamentEntries.tournamentId, tournaments.id))
    .innerJoin(tournamentTypes, eq(tournaments.typeId, tournamentTypes.id))
    .where(eq(tournamentEntries.userId, userId))
    .orderBy(desc(tournaments.heldOn), desc(tournamentEntries.id))
    .limit(limit);
}

export type PlayerEntryRow = Awaited<ReturnType<typeof listEntriesForPlayer>>[number];

// ---------- 店員審核佇列 ----------

const pendingCols = {
  id: tournamentEntries.id,
  wins: tournamentEntries.wins,
  completed: tournamentEntries.completed,
  reportedAt: tournamentEntries.reportedAt,
  displayName: users.displayName,
  trainerNo: users.trainerNo,
  heldOn: tournaments.heldOn,
  name: tournaments.name,
  typeName: tournamentTypes.name,
  bonusHp: tournamentTypes.bonusHp,
};

/** 待審的賽事成績（玩家已回報、等店員核准） */
export async function listPendingEntries() {
  return db
    .select(pendingCols)
    .from(tournamentEntries)
    .innerJoin(tournaments, eq(tournamentEntries.tournamentId, tournaments.id))
    .innerJoin(tournamentTypes, eq(tournaments.typeId, tournamentTypes.id))
    .innerJoin(users, eq(tournamentEntries.userId, users.id))
    .where(eq(tournamentEntries.status, "pending"))
    .orderBy(asc(tournamentEntries.reportedAt), asc(tournamentEntries.id));
}

export type PendingEntryRow = Awaited<ReturnType<typeof listPendingEntries>>[number];

export async function countPendingEntries(): Promise<number> {
  const rows = await db
    .select({ id: tournamentEntries.id })
    .from(tournamentEntries)
    .where(eq(tournamentEntries.status, "pending"));
  return rows.length;
}
