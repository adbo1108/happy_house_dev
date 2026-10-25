// 玩家申報 → 店員審核；櫃台兌換 → 庫存 → 沖銷補回
const { db } = await import("@/db");
const { users, missionTypes, rewards, claims, SETTING_KEYS } = await import("@/db/schema");
const { eq } = await import("drizzle-orm");
const { hash } = await import("@node-rs/argon2");
const { submitClaim, reviewClaim, cancelClaim, listPendingClaims } = await import("@/lib/claims");
const { redeemReward } = await import("@/lib/rewards");
const { recordMission, reverseEntry, LedgerError } = await import("@/lib/ledger-write");
const { getBalance } = await import("@/lib/ledger");
const { setSetting } = await import("@/lib/settings");
const { getCurrentSeason } = await import("@/lib/seasons");
const { todayTaipei, addDays } = await import("@/lib/period");

let pass = 0, fail = 0;
const check = (name: string, cond: boolean) => { cond ? pass++ : fail++; console.log(`${cond ? "✓" : "✗"} ${name}`); };
const expectErr = async (name: string, fn: () => Promise<unknown>, pred?: (e: any) => boolean) => {
  try { await fn(); check(`${name} — 應該要被擋`, false); }
  catch (e: any) { check(`${name} → ${e.message}`, e instanceof LedgerError && (!pred || pred(e))); }
};

const season = await getCurrentSeason();
const today = todayTaipei();
const pw = await hash("test1234", { memoryCost: 19456, timeCost: 2, parallelism: 1 });
const mk = async (no: string, name: string, bound = true) =>
  (await db.insert(users).values({ trainerNo: no, email: `${no}@test.local`, displayName: name, passwordHash: pw, role: "player", isBound: bound }).returning())[0];
const P = await mk("tw99910001", "申報者"), U = await mk("tw99910002", "未綁定", false);
const staff = (await db.select().from(users).where(eq(users.trainerNo, "tw40000002")).get())!;
const mission = async (code: string) => (await db.select().from(missionTypes).where(eq(missionTypes.code, code)).get())!;
const share = await mission("share_deck"), otk = await mission("adversity_otk"), spend = await mission("spend_100"), weekAuto = await mission("week_2_tournaments");
const bal = () => getBalance(P.id, season.id);

// ── 開關
await setSetting(SETTING_KEYS.playerClaimsEnabled, "false");
await expectErr("開關關閉時申報", () => submitClaim({ userId: P.id, missionTypeId: share.id, occurredOn: today }));
await setSetting(SETTING_KEYS.playerClaimsEnabled, "true");

// ── 申報驗證
await expectErr("未綁定者申報", () => submitClaim({ userId: U.id, missionTypeId: share.id, occurredOn: today }));
await expectErr("申報不可申報的任務（消費滿百）", () => submitClaim({ userId: P.id, missionTypeId: spend.id, occurredOn: today }));
await expectErr("申報門檻任務", () => submitClaim({ userId: P.id, missionTypeId: weekAuto.id, occurredOn: today }));
await expectErr("未來日期", () => submitClaim({ userId: P.id, missionTypeId: share.id, occurredOn: "2099-01-01" }));

const c1 = await submitClaim({ userId: P.id, missionTypeId: share.id, occurredOn: today, note: "貼文連結" });
check("申報成功，狀態待審", c1.status === "pending");
await expectErr("同任務同日重複待審", () => submitClaim({ userId: P.id, missionTypeId: share.id, occurredOn: today }));
check("待審佇列含此筆", (await listPendingClaims()).some((c) => c.id === c1.id));

// ── 取消
const c2 = await submitClaim({ userId: P.id, missionTypeId: otk.id, occurredOn: today });
await cancelClaim({ claimId: c2.id, userId: P.id });
check("玩家取消待審 → cancelled", (await db.select().from(claims).where(eq(claims.id, c2.id)).get())!.status === "cancelled");
await expectErr("取消別人的申報", () => cancelClaim({ claimId: c1.id, userId: U.id }));
await expectErr("審核已取消的申報", () => reviewClaim({ claimId: c2.id, actorId: staff.id, decision: "approve" }));

// ── 核准 → 入帳
const before = await bal();
const e1 = await reviewClaim({ claimId: c1.id, actorId: staff.id, decision: "approve" });
check("核准後 +2，來源 claim_approved，帶 claimId", e1?.delta === 2 && e1.source === "claim_approved" && e1.claimId === c1.id && (await bal()) === before + 2);
check("申報狀態 approved", (await db.select().from(claims).where(eq(claims.id, c1.id)).get())!.status === "approved");
await expectErr("重複核准", () => reviewClaim({ claimId: c1.id, actorId: staff.id, decision: "approve" }));

// ── 週期上限：本週已有一筆分享卡組 → 再核准需覆寫
// 同日那筆已核准（非待審），所以可再申報；核准時會撞週上限
const c3 = await submitClaim({ userId: P.id, missionTypeId: share.id, occurredOn: today, note: "第二篇" });
await expectErr("核准撞週上限 → needsOverride，且申報退回待審", () => reviewClaim({ claimId: c3.id, actorId: staff.id, decision: "approve" }), (e) => e.needsOverride === true);
check("寫帳失敗後申報仍為待審", (await db.select().from(claims).where(eq(claims.id, c3.id)).get())!.status === "pending");
const e3 = await reviewClaim({ claimId: c3.id, actorId: staff.id, decision: "approve", overrideReason: "店長同意加碼" });
check("帶覆寫理由核准成功", e3?.overrideReason === "店長同意加碼" && (await bal()) === before + 4);

// ── 駁回
const c4 = await submitClaim({ userId: P.id, missionTypeId: otk.id, occurredOn: today, note: "被 OTK" });
await expectErr("駁回未填理由", () => reviewClaim({ claimId: c4.id, actorId: staff.id, decision: "reject" }));
await reviewClaim({ claimId: c4.id, actorId: staff.id, decision: "reject", note: "無法確認" });
const c4row = (await db.select().from(claims).where(eq(claims.id, c4.id)).get())!;
check("駁回：狀態 rejected、理由保存、餘額不變", c4row.status === "rejected" && c4row.reviewNote === "無法確認" && (await bal()) === before + 4);

// ── 兌換
const card = (await db.select().from(rewards).where(eq(rewards.name, "特典卡")).get())!; // 10 HP
const mat = (await db.select().from(rewards).where(eq(rewards.name, "官方造型桌墊")).get())!; // 180 HP
await expectErr("HP 不足", () => redeemReward({ userId: P.id, rewardId: mat.id, actorId: staff.id }));
await expectErr("未綁定者兌換", () => redeemReward({ userId: U.id, rewardId: card.id, actorId: staff.id }));

// 補到 10 以上
for (let i = (await bal()); i < 10; i++) await recordMission({ userId: P.id, missionTypeId: spend.id, occurredOn: today, actorId: staff.id });
const b0 = await bal();
const r1 = await redeemReward({ userId: P.id, rewardId: card.id, actorId: staff.id, note: "現場領取" });
check("兌換特典卡：-10，來源 redemption", r1.entry.delta === -10 && r1.entry.source === "redemption" && (await bal()) === b0 - 10 && r1.balanceAfter === b0 - 10);

// 庫存
await db.update(rewards).set({ stock: 1 }).where(eq(rewards.id, card.id));
for (let i = (await bal()); i < 20; i++) await recordMission({ userId: P.id, missionTypeId: spend.id, occurredOn: today, actorId: staff.id });
const r2 = await redeemReward({ userId: P.id, rewardId: card.id, actorId: staff.id });
check("有庫存 1 → 兌換後庫存 0", (await db.select().from(rewards).where(eq(rewards.id, card.id)).get())!.stock === 0);
await expectErr("庫存 0 再兌換 → 已兌完", () => redeemReward({ userId: P.id, rewardId: card.id, actorId: staff.id }));
const b1 = await bal();
await reverseEntry({ entryId: r2.entry.id, actorId: staff.id, reason: "拿錯品項" });
check("沖銷兌換：+10 回來、庫存補回 1", (await bal()) === b1 + 10 && (await db.select().from(rewards).where(eq(rewards.id, card.id)).get())!.stock === 1);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
