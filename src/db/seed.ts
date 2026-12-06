/**
 * 種子資料
 *
 *   npm run db:seed       匯入手冊目錄 + 初始管理者（已存在的不覆蓋，保留管理者後台的修改）
 *   npm run demo:reset    清空所有資料 → 重灌目錄 → 加入 demo 訓練家與紀錄
 */
import "./env";
import { eq } from "drizzle-orm";
import { hash } from "@node-rs/argon2";
import { db, client } from "./index";
import {
  auditLog,
  claims,
  ledgerEntries,
  missionTypes,
  redemptions,
  rewardTiers,
  rewards,
  seasons,
  sessions,
  settings,
  SETTING_KEYS,
  tournamentEntries,
  tournamentTypes,
  tournaments,
  users,
  type AutoRule,
  type MissionCategory,
  type Period,
} from "./schema";
import { addDays, todayTaipei, periodKeyFor } from "@/lib/period";
import { createTournament, joinTournament, submitResult } from "@/lib/tournaments";
import { reviewClaim, submitClaim } from "@/lib/claims";
import { redeemReward } from "@/lib/rewards";
import { setSetting } from "@/lib/settings";
import { getBalance } from "@/lib/ledger";

const args = new Set(process.argv.slice(2));
const RESET = args.has("--reset");
const DEMO = args.has("--demo");

const hashPassword = (p: string) => hash(p, { memoryCost: 19456, timeCost: 2, parallelism: 1 });

// ---------- 手冊目錄 ----------

type MissionSeed = {
  code: string;
  name: string;
  category: MissionCategory;
  hp: number;
  period?: Period;
  maxPerPeriod?: number;
  relatedHp?: number;
  autoRule?: AutoRule;
  playerClaimable?: boolean;
  description?: string;
};

const MISSIONS: MissionSeed[] = [
  // 賽事批次記錄產生的基本事件（M3）
  { code: "tournament_join", name: "參加比賽", category: "daily", hp: 1, description: "每場 +1" },
  { code: "tournament_win", name: "勝利一場", category: "daily", hp: 1, description: "每 BO1 勝利 +1" },
  { code: "tournament_complete", name: "完成所有輪次", category: "daily", hp: 1 },
  { code: "tournament_bonus", name: "賽事類型加分", category: "special", hp: 0, description: "依賽事類型設定" },

  // 門檻任務：系統自動結算（M3）
  { code: "week_2_tournaments", name: "本週參加 2 場比賽", category: "weekly", hp: 2, period: "week", maxPerPeriod: 1, autoRule: { kind: "tournament_count", scope: "week", threshold: 2 } },
  { code: "week_3_wins", name: "本週累積 3 勝", category: "weekly", hp: 3, period: "week", maxPerPeriod: 1, autoRule: { kind: "win_count", scope: "week", threshold: 3 } },
  { code: "month_6_tournaments", name: "本月參賽 6 場", category: "monthly", hp: 5, period: "month", maxPerPeriod: 1, autoRule: { kind: "tournament_count", scope: "month", threshold: 6 } },
  { code: "month_10_wins", name: "本月總勝場 10", category: "monthly", hp: 5, period: "month", maxPerPeriod: 1, autoRule: { kind: "win_count", scope: "month", threshold: 10 } },
  { code: "month_3_types", name: "本月參加三種不同賽事", category: "monthly", hp: 5, period: "month", maxPerPeriod: 1, autoRule: { kind: "distinct_tournament_types", scope: "month", threshold: 3 } },

  // 手動任務：店員直記 / 玩家申報
  { code: "spend_100", name: "現場消費滿 100 元", category: "daily", hp: 1, description: "每滿 100 元 +1，櫃台結帳時由店員記錄" },
  { code: "share_deck", name: "分享卡組心得", category: "weekly", hp: 2, period: "week", maxPerPeriod: 1, playerClaimable: true, description: "需公開並 TAG 小屋，每週一次" },
  { code: "teach_newbie", name: "教新手一場對戰", category: "weekly", hp: 3, playerClaimable: true, description: "需店員認可" },
  { code: "bring_newbie", name: "帶新玩家首次參賽", category: "weekly", hp: 3, relatedHp: 1, description: "舊玩家 +3、新玩家 +1" },
  { code: "attribute_month", name: "屬性月：使用當月屬性牌組拿到至少一勝", category: "monthly", hp: 3, period: "month", maxPerPeriod: 1, playerClaimable: true },
  { code: "rent_boardgame", name: "租借一款桌遊回家玩", category: "monthly", hp: 3, playerClaimable: true },
  { code: "adversity_3_losses", name: "一場比賽累積三敗", category: "adversity", hp: 1, period: "week", maxPerPeriod: 1, playerClaimable: true, description: "不需連敗" },
  { code: "adversity_otk", name: "一場比賽中被 OTK 一次", category: "adversity", hp: 1, period: "week", maxPerPeriod: 1, playerClaimable: true },
  { code: "adversity_deckout", name: "因牌庫抽乾 Deck-out 落敗", category: "adversity", hp: 1, period: "week", maxPerPeriod: 1, playerClaimable: true },
];

const TOURNAMENT_TYPES = [
  { name: "道館賽", bonusHp: 0 },
  { name: "寶可夢日", bonusHp: 0 },
  { name: "超級球", bonusHp: 5 },
  { name: "高級球", bonusHp: 10 },
  { name: "紀念球", bonusHp: 20 },
  { name: "大師球", bonusHp: 30 },
  { name: "其他", bonusHp: 0 },
];

const REWARDS: { tier: string; items: { name: string; costHp: number; note?: string }[] }[] = [
  { tier: "小獎", items: [{ name: "特典卡", costHp: 10 }, { name: "森下第一層卡套", costHp: 20 }, { name: "100 元傷害指示物", costHp: 30 }] },
  {
    tier: "中階獎",
    items: [
      { name: "官方造型卡盒", costHp: 40 },
      { name: "官方紙質收納盒", costHp: 45 },
      { name: "森下第三層卡套", costHp: 45 },
      { name: "官方 / 森下第二層卡套", costHp: 55 },
      { name: "50 元擴充包 ×1", costHp: 60 },
      { name: "官方造型卡冊", costHp: 70 },
      { name: "50 元擴充包 ×3", costHp: 150 },
    ],
  },
  { tier: "高階獎", items: [{ name: "森下皮質卡盒", costHp: 100 }, { name: "官方特製展示框", costHp: 100 }, { name: "森下四格卡冊", costHp: 150 }] },
  { tier: "頂級獎", items: [{ name: "森下九格卡冊", costHp: 170 }, { name: "官方造型桌墊", costHp: 180 }, { name: "擴充包整盒（30 包）", costHp: 500 }] },
  { tier: "彈性獎勵", items: [{ name: "店內折抵金 50 元", costHp: 100, note: "不可用於預購與比賽報名費" }] },
];

// ---------- 工具 ----------

async function resetAll() {
  console.log("⟲ 清空所有資料…");
  // 依外鍵相依順序刪除
  for (const t of [redemptions, ledgerEntries, claims, tournamentEntries, tournaments, sessions, auditLog, users, rewards, rewardTiers, missionTypes, tournamentTypes, seasons, settings]) {
    await db.delete(t);
  }
  await client.execute("DELETE FROM sqlite_sequence");
}

async function seedCatalog() {
  console.log("▸ 任務目錄");
  for (const [i, m] of MISSIONS.entries()) {
    await db
      .insert(missionTypes)
      .values({
        code: m.code,
        name: m.name,
        description: m.description,
        category: m.category,
        hp: m.hp,
        relatedHp: m.relatedHp,
        period: m.period ?? "none",
        maxPerPeriod: m.maxPerPeriod,
        autoRule: m.autoRule ?? null,
        playerClaimable: m.playerClaimable ?? false,
        sort: i * 10,
      })
      .onConflictDoNothing({ target: missionTypes.code });
  }

  console.log("▸ 賽事類型");
  const existingTypes = new Set((await db.select({ name: tournamentTypes.name }).from(tournamentTypes)).map((r) => r.name));
  for (const [i, t] of TOURNAMENT_TYPES.entries()) {
    if (!existingTypes.has(t.name)) await db.insert(tournamentTypes).values({ ...t, sort: i * 10 });
  }

  console.log("▸ 獎勵分級與品項");
  const existingTiers = new Map((await db.select().from(rewardTiers)).map((r) => [r.name, r.id]));
  const existingRewards = new Set((await db.select({ name: rewards.name }).from(rewards)).map((r) => r.name));
  for (const [ti, group] of REWARDS.entries()) {
    let tierId = existingTiers.get(group.tier);
    if (!tierId) {
      const [row] = await db.insert(rewardTiers).values({ name: group.tier, sort: ti * 10 }).returning({ id: rewardTiers.id });
      tierId = row.id;
    }
    for (const [ri, item] of group.items.entries()) {
      if (!existingRewards.has(item.name)) {
        await db.insert(rewards).values({ tierId, name: item.name, costHp: item.costHp, note: item.note, sort: ri * 10 });
      }
    }
  }

  console.log("▸ 設定與賽季");
  await db.insert(settings).values({ key: SETTING_KEYS.playerClaimsEnabled, value: "false" }).onConflictDoNothing();
  await db.insert(settings).values({ key: SETTING_KEYS.attributeOfMonth, value: "" }).onConflictDoNothing();

  const year = todayTaipei().slice(0, 4);
  const hasSeason = await db.select({ id: seasons.id }).from(seasons).where(eq(seasons.startsOn, `${year}-01-01`)).get();
  if (!hasSeason) await db.insert(seasons).values({ name: `${year} 賽季`, startsOn: `${year}-01-01`, endsOn: `${year}-12-31` });
}

async function seedAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@happyhouse.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "admin1234";
  const trainerNo = (process.env.SEED_ADMIN_TRAINER_NO ?? "tw40000001").toLowerCase();

  const exists = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).get();
  if (exists) return console.log(`▸ 管理者已存在：${email}`);

  await db.insert(users).values({ email, trainerNo, displayName: "店長", role: "admin", isBound: true, passwordHash: await hashPassword(password) });
  console.log(`▸ 管理者：${email} / ${password}`);
}

// ---------- Demo 資料 ----------

// 官方編號格式：2 碼地區碼 + 8 碼數字
const DEMO_PLAYERS = [
  { trainerNo: "tw48375877", name: "小智" },
  { trainerNo: "tw48102934", name: "小霞" },
  { trainerNo: "tw47558201", name: "阿誠" },
  { trainerNo: "tw49013376", name: "雅婷" },
  { trainerNo: "tw46720158", name: "冠宇" },
  { trainerNo: "tw48891042", name: "怡君" },
  { trainerNo: "tw47236690", name: "家豪" },
  { trainerNo: "tw49450217", name: "佩珊" },
  { trainerNo: "tw46085533", name: "俊傑" },
  { trainerNo: "tw48617709", name: "欣怡" },
  { trainerNo: "tw49902184", name: "新手小明", bound: false },
  { trainerNo: "tw49975361", name: "新手小美", bound: false },
];

async function seedDemo() {
  console.log("▸ Demo 店員");
  const pw = await hashPassword("demo1234");
  const [staff] = await db
    .insert(users)
    .values({ email: "staff@happyhouse.local", trainerNo: "tw40000002", displayName: "阿和（店員）", role: "staff", isBound: true, passwordHash: pw })
    .returning({ id: users.id });

  console.log("▸ Demo 訓練家");
  const ids: number[] = [];
  for (const p of DEMO_PLAYERS) {
    const [row] = await db
      .insert(users)
      .values({ email: `${p.trainerNo}@demo.local`, trainerNo: p.trainerNo, displayName: p.name, role: "player", isBound: p.bound ?? true, passwordHash: pw })
      .returning({ id: users.id });
    ids.push(row.id);
  }

  console.log("▸ Demo 點數紀錄");
  const season = await db.select().from(seasons).get();
  if (!season) throw new Error("沒有賽季");
  const mission = async (code: string) => (await db.select().from(missionTypes).where(eq(missionTypes.code, code)).get())!;
  const spend = await mission("spend_100");
  const teach = await mission("teach_newbie");
  const share = await mission("share_deck");

  const today = todayTaipei();
  let seed = 42;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  for (const [i, userId] of ids.slice(0, 10).entries()) {
    // 每位已綁定玩家過去 6 週散佈幾筆手動記點
    const count = 3 + Math.floor(rnd() * 6);
    for (let k = 0; k < count; k++) {
      const occurredOn = addDays(today, -Math.floor(rnd() * 42));
      const pick = rnd();
      const m = pick < 0.5 ? spend : pick < 0.8 ? teach : share;
      await db.insert(ledgerEntries).values({
        userId,
        seasonId: season.id,
        delta: m.hp,
        source: "staff_direct",
        missionTypeId: m.id,
        periodKey: periodKeyFor(m.period, occurredOn),
        createdBy: staff.id,
        occurredOn,
        note: i === 0 && k === 0 ? "demo 資料" : null,
      });
    }
  }
  console.log("▸ Demo 賽事（過去四週，含今日一場）");
  const types = await db.select().from(tournamentTypes);
  const typeByName = (n: string) => types.find((t) => t.name === n)!;
  const plan: { daysAgo: number; type: string; name?: string }[] = [
    { daysAgo: 27, type: "道館賽" },
    { daysAgo: 24, type: "寶可夢日" },
    { daysAgo: 20, type: "道館賽" },
    { daysAgo: 17, type: "超級球", name: "月例超級球賽" },
    { daysAgo: 13, type: "道館賽" },
    { daysAgo: 10, type: "寶可夢日" },
    { daysAgo: 6, type: "其他", name: "店內友誼賽" },
    { daysAgo: 3, type: "道館賽" },
    { daysAgo: 0, type: "道館賽", name: "今日道館賽" },
  ];
  const bound = ids.slice(0, 10);
  let tournamentsCreated = 0;
  for (const p of plan) {
    const heldOn = addDays(today, -p.daysAgo);
    if (heldOn < season.startsOn) continue; // 年初時略過落在上一賽季的場次
    const n = 6 + Math.floor(rnd() * 4);
    const roster = [...bound].sort(() => rnd() - 0.5).slice(0, n);
    await createTournament({
      typeId: typeByName(p.type).id,
      heldOn,
      name: p.name,
      actorId: staff.id,
      status: "closed", // 過去的場次已結束、停止報名
      entries: roster.map((userId) => ({ userId, wins: Math.floor(rnd() * 4), completed: rnd() > 0.15 })),
    });
    tournamentsCreated++;
  }
  console.log(`  建立 ${tournamentsCreated} 場，門檻任務已自動結算`);

  console.log("▸ Demo 招募中賽事（玩家自助報名 / 回報待審）");
  // 只建殼、開放報名；玩家自己加入，部分已回報成績等待審核
  const openTour = await createTournament({ typeId: typeByName("超級球").id, heldOn: today, name: "今晚自助超級球賽", actorId: staff.id });
  const j0 = await joinTournament({ tournamentId: openTour.id, userId: ids[0] }); // 小智：報名並回報
  await submitResult({ entryId: j0.entry.id, userId: ids[0], wins: 2, completed: true });
  const j1 = await joinTournament({ tournamentId: openTour.id, userId: ids[1] }); // 小霞：報名並回報
  await submitResult({ entryId: j1.entry.id, userId: ids[1], wins: 1, completed: true });
  await joinTournament({ tournamentId: openTour.id, userId: ids[2] }); // 阿誠：只報名、還沒回報
  console.log(`  報名碼 ${openTour.joinCode}：3 人報名，2 筆成績待審`);

  console.log("▸ Demo 申報（開關打開、當月屬性：水）");
  await setSetting(SETTING_KEYS.playerClaimsEnabled, "true");
  await setSetting(SETTING_KEYS.attributeOfMonth, "水");
  const claimOf = async (userIdx: number, code: string, daysAgo: number, note: string) =>
    submitClaim({ userId: ids[userIdx], missionTypeId: (await mission(code)).id, occurredOn: addDays(today, -daysAgo), note });
  await claimOf(1, "share_deck", 0, "https://example.com/post/123 已 TAG 小屋");
  await claimOf(2, "adversity_otk", 1, "被雅婷第二回合 OTK");
  await claimOf(3, "rent_boardgame", 2, "租了卡坦島");
  const approved = await claimOf(4, "teach_newbie", 3, "教新手小明打了一場");
  await reviewClaim({ claimId: approved.id, actorId: staff.id, decision: "approve" });
  const rejected = await claimOf(5, "share_deck", 4, "貼在私人社團");
  await reviewClaim({ claimId: rejected.id, actorId: staff.id, decision: "reject", note: "需公開貼文並 TAG 小屋，私人社團不算" });
  console.log("  3 筆待審、1 筆核准、1 筆駁回");

  console.log("▸ Demo 兌換");
  const catalog = await db.select().from(rewards);
  const rewardByName = (n: string) => catalog.find((r) => r.name === n)!;
  let redeemed = 0;
  for (const [idx, name] of [
    [0, "特典卡"],
    [5, "森下第一層卡套"],
    [6, "特典卡"],
  ] as const) {
    const r = rewardByName(name);
    if ((await getBalance(ids[idx], season.id)) >= r.costHp) {
      await redeemReward({ userId: ids[idx], rewardId: r.id, actorId: staff.id });
      redeemed++;
    }
  }
  // 讓一個品項有庫存，demo 可看到「剩 N」
  await db.update(rewards).set({ stock: 3 }).where(eq(rewards.id, rewardByName("官方造型桌墊").id));
  console.log(`  ${redeemed} 筆兌換；「官方造型桌墊」設庫存 3`);
  console.log("  demo 帳號密碼一律 demo1234；店員 staff@happyhouse.local");
}

// ---------- main ----------

async function main() {
  if (RESET) await resetAll();
  await seedCatalog();
  await seedAdmin();
  if (DEMO) await seedDemo();
  console.log("✓ 完成");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => client.close());
