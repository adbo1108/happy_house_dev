

const { db } = await import("@/db");
const { users, missionTypes } = await import("@/db/schema");
const { eq } = await import("drizzle-orm");
const { recordMission, reverseEntry, bindUser, LedgerError } = await import("@/lib/ledger-write");
const { getBalance } = await import("@/lib/ledger");
const { getCurrentSeason } = await import("@/lib/seasons");
const { todayTaipei } = await import("@/lib/period");

const byNo = async (no: string) => (await db.select().from(users).where(eq(users.trainerNo, no)).get())!;
const mission = async (code: string) => (await db.select().from(missionTypes).where(eq(missionTypes.code, code)).get())!;
const staff = await byNo("tw40000002"), ash = await byNo("tw48375877"), newbie = await byNo("tw49902184");
const share = await mission("share_deck"), spend = await mission("spend_100"), bring = await mission("bring_newbie"), weekAuto = await mission("week_2_tournaments");
const season = await getCurrentSeason(); const today = todayTaipei();

let pass = 0, fail = 0;
const check = (name: string, cond: boolean) => { cond ? pass++ : fail++; console.log(`${cond ? "✓" : "✗"} ${name}`); };
const expectErr = async (name: string, fn: () => Promise<unknown>, pred?: (e: any) => boolean) => {
  try { await fn(); check(`${name} — 應該要被擋`, false); }
  catch (e: any) { check(`${name} → ${e.message}`, e instanceof LedgerError && (!pred || pred(e))); }
};

const before = await getBalance(ash.id, season.id);
const e1 = await recordMission({ userId: ash.id, missionTypeId: spend.id, occurredOn: today, actorId: staff.id, note: "test" });
check("消費滿百 +1，餘額 +1", e1.delta === 1 && (await getBalance(ash.id, season.id)) === before + 1);

const e2 = await recordMission({ userId: ash.id, missionTypeId: share.id, occurredOn: today, actorId: staff.id });
check("分享卡組 第 1 次 +2", e2.delta === 2);
await expectErr("分享卡組 第 2 次（本週上限 1）", () => recordMission({ userId: ash.id, missionTypeId: share.id, occurredOn: today, actorId: staff.id }), (e) => e.needsOverride === true);
const e4 = await recordMission({ userId: ash.id, missionTypeId: share.id, occurredOn: today, actorId: staff.id, overrideReason: "店長同意" });
check("帶覆寫理由強制記錄", e4.overrideReason === "店長同意");

const r = await reverseEntry({ entryId: e4.id, actorId: staff.id, reason: "記錯" });
check("沖銷 → -2 並指向原筆", r.delta === -2 && r.reversesId === e4.id);
await expectErr("同一筆再沖銷", () => reverseEntry({ entryId: e4.id, actorId: staff.id, reason: "x" }));
await expectErr("沖銷「沖銷筆」", () => reverseEntry({ entryId: r.id, actorId: staff.id, reason: "x" }));
await reverseEntry({ entryId: e2.id, actorId: staff.id, reason: "test" });
const e8 = await recordMission({ userId: ash.id, missionTypeId: share.id, occurredOn: today, actorId: staff.id });
check("兩筆都沖銷後，本週可再記不需覆寫", e8.delta === 2 && !e8.overrideReason);

await expectErr("未綁定玩家記點", () => recordMission({ userId: newbie.id, missionTypeId: spend.id, occurredOn: today, actorId: staff.id }));
await expectErr("帶新玩家未指定對方", () => recordMission({ userId: ash.id, missionTypeId: bring.id, occurredOn: today, actorId: staff.id }));
await expectErr("帶新玩家但對方未綁定", () => recordMission({ userId: ash.id, missionTypeId: bring.id, occurredOn: today, actorId: staff.id, relatedUserId: newbie.id }));
await bindUser({ userId: newbie.id, actorId: staff.id });
const nb = await getBalance(newbie.id, season.id);
const e12 = await recordMission({ userId: ash.id, missionTypeId: bring.id, occurredOn: today, actorId: staff.id, relatedUserId: newbie.id });
check("帶新玩家：舊玩家 +3", e12.delta === 3 && e12.relatedUserId === newbie.id);
check("帶新玩家：新玩家 +1", (await getBalance(newbie.id, season.id)) === nb + 1);

await expectErr("手動記門檻任務", () => recordMission({ userId: ash.id, missionTypeId: weekAuto.id, occurredOn: today, actorId: staff.id }));
await expectErr("未來日期", () => recordMission({ userId: ash.id, missionTypeId: spend.id, occurredOn: "2099-01-01", actorId: staff.id }));
await expectErr("賽季之前的日期", () => recordMission({ userId: ash.id, missionTypeId: spend.id, occurredOn: "2020-01-01", actorId: staff.id }));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
