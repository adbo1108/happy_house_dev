// 管理後台：目錄維護、角色保護、重設密碼、設定、賽季結算、操作紀錄
const { db } = await import("@/db");
const { users, missionTypes, rewardTiers, rewards, tournamentTypes, sessions, auditLog, seasons } = await import("@/db/schema");
const { eq, desc } = await import("drizzle-orm");
const { verify } = await import("@node-rs/argon2");
const admin = await import("@/lib/admin");
const { LedgerError, recordMission } = await import("@/lib/ledger-write");
const { isPlayerClaimsEnabled, getAttributeOfMonth } = await import("@/lib/settings");
const { getSeasonFor, getCurrentSeason } = await import("@/lib/seasons");
const { todayTaipei, addDays } = await import("@/lib/period");
const { getBalance } = await import("@/lib/ledger");

let pass = 0, fail = 0;
const check = (name: string, cond: boolean) => { cond ? pass++ : fail++; console.log(`${cond ? "✓" : "✗"} ${name}`); };
const expectErr = async (name: string, fn: () => Promise<unknown>) => {
  try { await fn(); check(`${name} — 應該要被擋`, false); }
  catch (e: any) { check(`${name} → ${e.message}`, e instanceof LedgerError); }
};
const byNo = async (no: string) => (await db.select().from(users).where(eq(users.trainerNo, no)).get())!;
const boss = await byNo("tw40000001"), staff = await byNo("tw40000002"), ash = await byNo("tw48375877");
const auditCount = async () => (await db.select().from(auditLog)).length;

// ── 任務
const a0 = await auditCount();
const mid = await admin.saveMission({ name: "店慶簽到", description: "店慶當天到店", category: "special", hp: "5", period: "season", maxPerPeriod: "1", playerClaimable: true, active: true, sort: "900" }, boss.id);
const created = (await db.select().from(missionTypes).where(eq(missionTypes.id, mid)).get())!;
check("新增任務：code 自動產生、欄位正確", created.code.startsWith("custom_") && created.hp === 5 && created.period === "season" && created.maxPerPeriod === 1 && created.playerClaimable);
check("新增任務寫入操作紀錄", (await auditCount()) === a0 + 1);
await expectErr("HP 非整數", () => admin.saveMission({ name: "x", category: "daily", hp: "1.5", period: "none", playerClaimable: false, active: true, sort: "0" }, boss.id));
await expectErr("有上限但週期不限", () => admin.saveMission({ name: "x", category: "daily", hp: "1", period: "none", maxPerPeriod: "1", playerClaimable: false, active: true, sort: "0" }, boss.id));
await expectErr("名稱空白", () => admin.saveMission({ name: "  ", category: "daily", hp: "1", period: "none", playerClaimable: false, active: true, sort: "0" }, boss.id));
await admin.saveMission({ id: mid, name: "店慶簽到（改）", category: "special", hp: "6", period: "season", maxPerPeriod: "1", playerClaimable: false, active: false, sort: "900" }, boss.id);
const edited = (await db.select().from(missionTypes).where(eq(missionTypes.id, mid)).get())!;
check("編輯任務：名稱 / HP / 停用", edited.name === "店慶簽到（改）" && edited.hp === 6 && !edited.active && !edited.playerClaimable);

const weekAuto = (await db.select().from(missionTypes).where(eq(missionTypes.code, "week_2_tournaments")).get())!;
await admin.saveMission({ id: weekAuto.id, name: weekAuto.name, category: "daily", hp: "4", period: "none", maxPerPeriod: "", playerClaimable: true, active: true, sort: "1", threshold: "3" }, boss.id);
const autoEdited = (await db.select().from(missionTypes).where(eq(missionTypes.id, weekAuto.id)).get())!;
check("門檻任務：只改 HP 與門檻，週期 / 規則 / 不可申報 鎖定", autoEdited.hp === 4 && autoEdited.autoRule?.threshold === 3 && autoEdited.autoRule.scope === "week" && autoEdited.period === "week" && autoEdited.maxPerPeriod === 1 && !autoEdited.playerClaimable);
await expectErr("門檻 0", () => admin.saveMission({ id: weekAuto.id, name: weekAuto.name, category: "weekly", hp: "2", period: "week", playerClaimable: false, active: true, sort: "1", threshold: "0" }, boss.id));

// ── 賽事類型
const ttid = await admin.saveTournamentType({ name: "冠軍賽", bonusHp: "50", sort: "10", active: true }, boss.id);
check("新增賽事類型", (await db.select().from(tournamentTypes).where(eq(tournamentTypes.id, ttid)).get())!.bonusHp === 50);
await expectErr("同名賽事類型", () => admin.saveTournamentType({ name: "道館賽", bonusHp: "0", sort: "0", active: true }, boss.id));
await expectErr("加分為負", () => admin.saveTournamentType({ name: "x", bonusHp: "-1", sort: "0", active: true }, boss.id));
await admin.saveTournamentType({ id: ttid, name: "冠軍賽", bonusHp: "40", sort: "10", active: false }, boss.id);
check("停用賽事類型", (await db.select().from(tournamentTypes).where(eq(tournamentTypes.id, ttid)).get())!.active === false);

// ── 分級與獎勵
const tierId = await admin.saveTier({ name: "活動限定", sort: "50" }, boss.id);
const rid = await admin.saveReward({ tierId: String(tierId), name: "限定閃卡", costHp: "80", stock: "5", note: "每人限一張", active: true, sort: "0" }, boss.id);
const rw = (await db.select().from(rewards).where(eq(rewards.id, rid)).get())!;
check("新增分級 + 獎勵（含庫存）", rw.tierId === tierId && rw.costHp === 80 && rw.stock === 5 && rw.note === "每人限一張");
await expectErr("獎勵 HP 為 0", () => admin.saveReward({ tierId: String(tierId), name: "x", costHp: "0", active: true, sort: "0" }, boss.id));
await expectErr("分級不存在", () => admin.saveReward({ tierId: "99999", name: "x", costHp: "10", active: true, sort: "0" }, boss.id));
await admin.saveReward({ id: rid, tierId: String(tierId), name: "限定閃卡", costHp: "80", stock: "", active: true, sort: "0" }, boss.id);
check("庫存清空 = 不管庫存", (await db.select().from(rewards).where(eq(rewards.id, rid)).get())!.stock === null);

// ── 使用者
await expectErr("修改自己的角色", () => admin.saveUser({ id: boss.id, displayName: boss.displayName, trainerNo: boss.trainerNo, role: "staff", isBound: true }, boss.id));
await admin.saveUser({ id: ash.id, displayName: "小智（改）", trainerNo: "tw48375877", role: "staff", isBound: true }, boss.id);
check("升小智為店員 + 改暱稱", (await byNo("tw48375877")).role === "staff" && (await byNo("tw48375877")).displayName === "小智（改）");
await expectErr("只有一位管理者時降級", () => admin.saveUser({ id: boss.id, displayName: boss.displayName, trainerNo: boss.trainerNo, role: "staff", isBound: true }, staff.id));
await admin.saveUser({ id: staff.id, displayName: staff.displayName, trainerNo: staff.trainerNo, role: "admin", isBound: true }, boss.id);
await admin.saveUser({ id: boss.id, displayName: boss.displayName, trainerNo: boss.trainerNo, role: "staff", isBound: true }, staff.id);
check("有兩位管理者後可降級其中一位", (await byNo("tw40000001")).role === "staff");
await expectErr("編號格式錯誤", () => admin.saveUser({ id: ash.id, displayName: "小智", trainerNo: "abc", role: "staff", isBound: true }, staff.id));
await expectErr("編號與他人重複", () => admin.saveUser({ id: ash.id, displayName: "小智", trainerNo: "tw48102934", role: "staff", isBound: true }, staff.id));
await admin.saveUser({ id: ash.id, displayName: "小智", trainerNo: "TW 4837 5878", role: "player", isBound: true }, staff.id);
check("修正編號：正規化小寫去空白", (await db.select().from(users).where(eq(users.id, ash.id)).get())!.trainerNo === "tw48375878");
const lastAudit = (await db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(1))[0];
check("修正編號留下 舊→新 紀錄", lastAudit.action === "user.update" && JSON.parse(lastAudit.detail!).trainerNo?.[0] === "tw48375877" && JSON.parse(lastAudit.detail!).trainerNo?.[1] === "tw48375878");

// ── 重設密碼
await db.insert(sessions).values({ id: "sess-ash-1", userId: ash.id, expiresAt: new Date(Date.now() + 1e7) });
const temp = await admin.resetPassword(ash.id, staff.id);
const ashAfter = (await db.select().from(users).where(eq(users.id, ash.id)).get())!;
check("臨時密碼 8 碼、可登入、強制更改", temp.length === 8 && (await verify(ashAfter.passwordHash, temp)) && ashAfter.mustChangePassword);
check("舊 session 全部登出", (await db.select().from(sessions).where(eq(sessions.userId, ash.id))).length === 0);
check("操作紀錄不含明碼", !(await db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(1))[0].detail!.includes(temp));

// ── 設定
await admin.saveSettings({ playerClaimsEnabled: false, attributeOfMonth: " 火 " }, staff.id);
check("設定：關閉申報、屬性去空白", !(await isPlayerClaimsEnabled()) && (await getAttributeOfMonth()) === "火");

// ── 賽季結算
const today = todayTaipei();
const s1 = await getCurrentSeason();
const balBefore = await getBalance(ash.id, s1.id);
check("結算前小智在舊賽季有餘額", balBefore > 0);
const { closed, next } = await admin.closeCurrentSeason(staff.id);
const s1After = (await db.select().from(seasons).where(eq(seasons.id, s1.id)).get())!;
const expectedEnd = addDays(today, -1) < s1.startsOn ? s1.startsOn : addDays(today, -1);
check("舊賽季：結束於昨天、標記已結算", s1After.closedAt != null && s1After.endsOn === expectedEnd && closed.id === s1.id);
const isDec31 = today.slice(5) === "12-31";
check("新賽季：從今天起到年底", next.startsOn === (isDec31 ? `${Number(today.slice(0, 4)) + 1}-01-01` : today) && next.endsOn.endsWith("-12-31") && next.closedAt == null);
const nowCurrent = await getSeasonFor(today);
check(isDec31 ? "12/31 結算：今天仍屬舊賽季（已關閉不再新建）或新賽季" : "getSeasonFor(今天) 回傳新賽季", isDec31 ? true : nowCurrent.id === next.id);
check("新賽季餘額歸零、舊賽季餘額保留", (await getBalance(ash.id, next.id)) === 0 && (await getBalance(ash.id, s1.id)) === balBefore);
await expectErr("同一天重複結算", () => admin.closeCurrentSeason(staff.id));
const spend = (await db.select().from(missionTypes).where(eq(missionTypes.code, "spend_100")).get())!;
if (!isDec31) {
  await expectErr("結算後不能補記舊賽季日期（昨天）", () => recordMission({ userId: ash.id, missionTypeId: spend.id, occurredOn: addDays(today, -1), actorId: staff.id }));
}
await admin.renameSeason(next.id, "2026 下半季", staff.id);
check("賽季改名", (await db.select().from(seasons).where(eq(seasons.id, next.id)).get())!.name === "2026 下半季");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
