import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";

// ---------- 共用型別 ----------

export type Role = "player" | "staff" | "admin";
export const ROLES: Role[] = ["player", "staff", "admin"];

export type MissionCategory = "daily" | "weekly" | "monthly" | "adversity" | "special" | "other";
export type Period = "none" | "day" | "week" | "month" | "season";

export type LedgerSource =
  | "staff_direct"
  | "tournament"
  | "system_rule"
  | "claim_approved"
  | "redemption"
  | "reversal";

export type ClaimStatus = "pending" | "approved" | "rejected" | "cancelled";

/** 賽事生命週期：招募中可自助報名；截止後只進審核與結算 */
export type TournamentStatus = "open" | "closed";

/** 參賽者狀態機：報名→回報成績待審→核准入帳 / 駁回 */
export type EntryStatus = "registered" | "pending" | "approved" | "rejected";

/** 門檻任務的自動結算規則（存成 JSON） */
export type AutoRule =
  | { kind: "tournament_count"; scope: "week" | "month"; threshold: number }
  | { kind: "win_count"; scope: "week" | "month"; threshold: number }
  | { kind: "distinct_tournament_types"; scope: "week" | "month"; threshold: number };

const createdAt = () =>
  integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`);

// ---------- 帳號 ----------

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** 官方訓練家編號 — 系統唯一鍵 */
    trainerNo: text("trainer_no").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    displayName: text("display_name").notNull(),
    role: text("role").$type<Role>().notNull().default("player"),
    /** 店員已當面核對編號 */
    isBound: integer("is_bound", { mode: "boolean" }).notNull().default(false),
    mustChangePassword: integer("must_change_password", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_trainer_no_uq").on(t.trainerNo), uniqueIndex("users_email_uq").on(t.email)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

// ---------- 賽季 ----------

export const seasons = sqliteTable("seasons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  startsOn: text("starts_on").notNull(), // YYYY-MM-DD
  endsOn: text("ends_on").notNull(),
  closedAt: integer("closed_at", { mode: "timestamp" }),
  createdAt: createdAt(),
});

// ---------- 目錄：任務 / 賽事類型 / 獎勵 ----------

export const missionTypes = sqliteTable(
  "mission_types",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category").$type<MissionCategory>().notNull(),
    hp: integer("hp").notNull(),
    /** 「帶新玩家」這類雙方得點：對方得多少 */
    relatedHp: integer("related_hp"),
    period: text("period").$type<Period>().notNull().default("none"),
    maxPerPeriod: integer("max_per_period"),
    autoRule: text("auto_rule", { mode: "json" }).$type<AutoRule | null>(),
    playerClaimable: integer("player_claimable", { mode: "boolean" }).notNull().default(false),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [uniqueIndex("mission_types_code_uq").on(t.code)],
);

export const tournamentTypes = sqliteTable("tournament_types", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  bonusHp: integer("bonus_hp").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const rewardTiers = sqliteTable("reward_tiers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  sort: integer("sort").notNull().default(0),
});

export const rewards = sqliteTable("rewards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tierId: integer("tier_id")
    .notNull()
    .references(() => rewardTiers.id),
  name: text("name").notNull(),
  costHp: integer("cost_hp").notNull(),
  /** null = 不管庫存 */
  stock: integer("stock"),
  note: text("note"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

// ---------- 賽事 ----------

export const tournaments = sqliteTable(
  "tournaments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    typeId: integer("type_id")
      .notNull()
      .references(() => tournamentTypes.id),
    heldOn: text("held_on").notNull(), // YYYY-MM-DD
    name: text("name"),
    status: text("status").$type<TournamentStatus>().notNull().default("open"),
    /** 玩家自助報名用的短碼 */
    joinCode: text("join_code"),
    createdBy: integer("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [index("tournaments_held_on_idx").on(t.heldOn), uniqueIndex("tournaments_join_code_uq").on(t.joinCode)],
);

export const tournamentEntries = sqliteTable(
  "tournament_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tournamentId: integer("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    wins: integer("wins").notNull().default(0),
    completed: integer("completed", { mode: "boolean" }).notNull().default(true),
    status: text("status").$type<EntryStatus>().notNull().default("approved"),
    /** 玩家送出成績回報的時間 */
    reportedAt: integer("reported_at", { mode: "timestamp" }),
    reviewedBy: integer("reviewed_by").references(() => users.id),
    reviewedAt: integer("reviewed_at", { mode: "timestamp" }),
    reviewNote: text("review_note"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("tournament_entries_uq").on(t.tournamentId, t.userId),
    index("tournament_entries_user_idx").on(t.userId),
    index("tournament_entries_status_idx").on(t.status),
  ],
);

// ---------- 申報 ----------

export const claims = sqliteTable(
  "claims",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    missionTypeId: integer("mission_type_id")
      .notNull()
      .references(() => missionTypes.id),
    occurredOn: text("occurred_on").notNull(),
    note: text("note"),
    status: text("status").$type<ClaimStatus>().notNull().default("pending"),
    reviewedBy: integer("reviewed_by").references(() => users.id),
    reviewedAt: integer("reviewed_at", { mode: "timestamp" }),
    reviewNote: text("review_note"),
    createdAt: createdAt(),
  },
  (t) => [index("claims_status_idx").on(t.status), index("claims_user_idx").on(t.userId)],
);

// ---------- 帳本（只 INSERT，永不 UPDATE / DELETE） ----------

export const ledgerEntries = sqliteTable(
  "ledger_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id),
    delta: integer("delta").notNull(),
    source: text("source").$type<LedgerSource>().notNull(),
    missionTypeId: integer("mission_type_id").references(() => missionTypes.id),
    rewardId: integer("reward_id").references(() => rewards.id),
    tournamentId: integer("tournament_id").references(() => tournaments.id),
    claimId: integer("claim_id").references(() => claims.id),
    /** 沖銷：指向被沖銷的那筆 */
    reversesId: integer("reverses_id").references((): AnySQLiteColumn => ledgerEntries.id),
    /** 雙方得點任務的另一方 */
    relatedUserId: integer("related_user_id").references(() => users.id),
    /** 2026-10-26 / 2026-W44 / 2026-10 / 2026，依任務週期 */
    periodKey: text("period_key"),
    note: text("note"),
    overrideReason: text("override_reason"),
    /** null = 系統自動產生 */
    createdBy: integer("created_by").references(() => users.id),
    occurredOn: text("occurred_on").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("ledger_user_season_idx").on(t.userId, t.seasonId),
    index("ledger_user_mission_period_idx").on(t.userId, t.missionTypeId, t.periodKey),
    index("ledger_tournament_idx").on(t.tournamentId),
    // 系統結算「每人每規則每週期只有一筆有效獎勵」由 lib/settlement 保證：
    // 撤銷（沖銷）後重新達標需要能再發一筆，所以不能用唯一索引
  ],
);

export const redemptions = sqliteTable(
  "redemptions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    rewardId: integer("reward_id")
      .notNull()
      .references(() => rewards.id),
    ledgerEntryId: integer("ledger_entry_id")
      .notNull()
      .references(() => ledgerEntries.id),
    createdBy: integer("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [index("redemptions_user_idx").on(t.userId)],
);

// ---------- 設定 / 稽核 ----------

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const SETTING_KEYS = {
  playerClaimsEnabled: "player_claims_enabled",
  attributeOfMonth: "attribute_of_month",
} as const;

export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    actorId: integer("actor_id").references(() => users.id),
    action: text("action").notNull(),
    target: text("target"),
    detail: text("detail"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

// ---------- 推導型別 ----------

export type User = typeof users.$inferSelect;
export type MissionType = typeof missionTypes.$inferSelect;
export type TournamentType = typeof tournamentTypes.$inferSelect;
export type Tournament = typeof tournaments.$inferSelect;
export type TournamentEntry = typeof tournamentEntries.$inferSelect;
export type Reward = typeof rewards.$inferSelect;
export type RewardTier = typeof rewardTiers.$inferSelect;
export type LedgerEntry = typeof ledgerEntries.$inferSelect;
export type Claim = typeof claims.$inferSelect;
export type Season = typeof seasons.$inferSelect;
