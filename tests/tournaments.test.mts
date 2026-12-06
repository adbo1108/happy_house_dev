// 賽事批次記錄 + 門檻任務自動結算 / 撤銷
const { db } = await import("@/db");
const { users, missionTypes, tournamentTypes, ledgerEntries } = await import("@/db/schema");
const { and, eq, sql } = await import("drizzle-orm");
const { hash } = await import("@node-rs/argon2");
const { createTournament, addEntries, removeEntry, getTournamentDetail, joinTournament, submitResult, reviewEntry, cancelRegistration, setTournamentStatus, countPendingEntries } = await import("@/lib/tournaments");
const { settleUser } = await import("@/lib/settlement");
const { getBalance } = await import("@/lib/ledger");
const { getCurrentSeason } = await import("@/lib/seasons");
const { todayTaipei, weekRange } = await import("@/lib/period");
const { LedgerError } = await import("@/lib/ledger-write");

let pass = 0, fail = 0;
const check = (name: string, cond: boolean) => { cond ? pass++ : fail++; console.log(`${cond ? "✓" : "✗"} ${name}`); };
const expectErr = async (name: string, fn: () => Promise<unknown>) => {
  try { await fn(); check(`${name} — 應該要被擋`, false); }
  catch (e: any) { check(`${name} → ${e.message}`, e instanceof LedgerError); }
};

const season = await getCurrentSeason();
const today = todayTaipei();
// 本週週一（若跨年落在賽季前則用賽季首日），三場都辦在同一天 → 同週、同月
const d = weekRange(today).start < season.startsOn ? season.startsOn : weekRange(today).start;

// 專屬測試帳號，不受 demo 賽事影響
const pw = await hash("test1234", { memoryCost: 19456, timeCost: 2, parallelism: 1 });
const mk = async (no: string, name: string, bound = true) =>
  (await db.insert(users).values({ trainerNo: no, email: `${no}@test.local`, displayName: name, passwordHash: pw, role: "player", isBound: bound }).returning())[0];
const A = await mk("tw99900001", "測試A"), B = await mk("tw99900002", "測試B"), C = await mk("tw99900003", "測試C"), U = await mk("tw99900004", "未綁定", false);
const staff = (await db.select().from(users).where(eq(users.trainerNo, "tw40000002")).get())!;
const type = async (n: string) => (await db.select().from(tournamentTypes).where(eq(tournamentTypes.name, n)).get())!;
const gym = await type("道館賽"), superBall = await type("超級球"), pday = await type("寶可夢日");
const bal = (u: { id: number }) => getBalance(u.id, season.id);
const activeAwards = async (u: { id: number }, code: string) => {
  const m = (await db.select().from(missionTypes).where(eq(missionTypes.code, code)).get())!;
  const rows = await db.select({ id: ledgerEntries.id }).from(ledgerEntries).where(and(
    eq(ledgerEntries.userId, u.id), eq(ledgerEntries.missionTypeId, m.id), eq(ledgerEntries.source, "system_rule"),
    sql`not exists (select 1 from ledger_entries r where r.reverses_id = ${ledgerEntries.id})`,
  )).all();
  return rows.length;
};

// ── T1 道館賽：A 2勝完賽、B 0勝未完賽、C 3勝完賽
const t1 = await createTournament({ typeId: gym.id, heldOn: d, actorId: staff.id, entries: [
  { userId: A.id, wins: 2, completed: true }, { userId: B.id, wins: 0, completed: false }, { userId: C.id, wins: 3, completed: true },
] });
check("A：參賽 1 + 2 勝 + 完賽 1 = 4", (await bal(A)) === 4);
check("B：參賽 1（0 勝、未完賽）= 1", (await bal(B)) === 1);
check("C：1 + 3 + 1 = 5，本週 3 勝自動 +3 = 8", (await bal(C)) === 8);
check("C 本週 3 勝獎勵 1 筆", (await activeAwards(C, "week_3_wins")) === 1);
check("A 尚無任何門檻獎勵", (await activeAwards(A, "week_3_wins")) === 0 && (await activeAwards(A, "week_2_tournaments")) === 0);
const det1 = (await getTournamentDetail(t1.id))!;
check("賽事明細：C 本場 +5", det1.entries.find((e) => e.userId === C.id)?.points === 5);
check("賽事明細：本場觸發 1 筆門檻獎勵", det1.awards.filter((a) => a.reversedById == null).length === 1);

// ── T2 超級球（加分 +5）：A 1 勝完賽 → 本週 2 場、3 勝
await createTournament({ typeId: superBall.id, heldOn: d, actorId: staff.id, entries: [{ userId: A.id, wins: 1, completed: true }] });
check("A：4 + (1+1+1+5) = 12，本週 2 場 +2、3 勝 +3 = 17", (await bal(A)) === 17);
check("A 本週 2 場、3 勝 各 1 筆", (await activeAwards(A, "week_2_tournaments")) === 1 && (await activeAwards(A, "week_3_wins")) === 1);
const again = await settleUser(db, { userId: A.id, date: d, seasonId: season.id });
check("重複結算：不重複入帳、不撤銷", again.awarded.length === 0 && again.revoked.length === 0 && (await bal(A)) === 17);

// ── T3 寶可夢日：A 第三種賽事 → 本月三種 +5
const t3 = await createTournament({ typeId: pday.id, heldOn: d, actorId: staff.id, entries: [{ userId: A.id, wins: 0, completed: true }] });
check("A：寶可夢日 +2，本月三種賽事 +5 = 24", (await bal(A)) === 24);
check("A 本月三種賽事獎勵 1 筆", (await activeAwards(A, "month_3_types")) === 1);

// ── 移除 A 於 T3 → 沖銷 -2，且不再三種 → 自動撤銷 -5
const entryA = (await getTournamentDetail(t3.id))!.entries.find((e) => e.userId === A.id)!;
const rm = await removeEntry({ entryId: entryA.id, actorId: staff.id, reason: "記錯人" });
check("移除後：沖銷 -2、自動撤銷三種賽事 -5 → 17", (await bal(A)) === 17);
check("撤銷結果回報 1 筆", rm.revoked.length === 1);
check("三種賽事獎勵不再有效", (await activeAwards(A, "month_3_types")) === 0);
check("T3 參賽者列已移除", (await getTournamentDetail(t3.id))!.entries.length === 0);
check("T3 明細顯示該獎勵已撤銷", (await getTournamentDetail(t3.id))!.awards.some((a) => a.reversedById != null));

// ── 補登回去 → 重新達標再發（需要沒有唯一索引擋住）
await addEntries({ tournamentId: t3.id, actorId: staff.id, entries: [{ userId: A.id, wins: 0, completed: true }] });
check("補登後：+2 並重新達標 +5 → 24", (await bal(A)) === 24);
check("三種賽事獎勵再次有效（恰 1 筆）", (await activeAwards(A, "month_3_types")) === 1);

// ── 驗證
await expectErr("未綁定參賽者", () => createTournament({ typeId: gym.id, heldOn: d, actorId: staff.id, entries: [{ userId: U.id, wins: 0, completed: true }] }));
await expectErr("重複參賽者", () => createTournament({ typeId: gym.id, heldOn: d, actorId: staff.id, entries: [{ userId: A.id, wins: 0, completed: true }, { userId: A.id, wins: 1, completed: true }] }));
await expectErr("未來日期", () => createTournament({ typeId: gym.id, heldOn: "2099-01-01", actorId: staff.id, entries: [{ userId: A.id, wins: 0, completed: true }] }));
await expectErr("勝場超出範圍", () => createTournament({ typeId: gym.id, heldOn: d, actorId: staff.id, entries: [{ userId: A.id, wins: 31, completed: true }] }));
await expectErr("補登已在名單中的人", () => addEntries({ tournamentId: t1.id, actorId: staff.id, entries: [{ userId: A.id, wins: 0, completed: true }] }));
await expectErr("移除未填理由", () => removeEntry({ entryId: entryA.id, actorId: staff.id, reason: "" }));

// ── 自助報名 → 回報成績 → 店員審核 ──
const D = await mk("tw99900005", "測試D"), E = await mk("tw99900006", "測試E"), F = await mk("tw99900007", "未綁F", false);

// 建「賽事殼」：空名單 → open 狀態、產生報名碼
const shell = await createTournament({ typeId: gym.id, heldOn: d, actorId: staff.id });
check("建殼：產生報名碼", typeof shell.joinCode === "string" && shell.joinCode.length >= 4);
const shellDet = (await getTournamentDetail(shell.id))!;
check("建殼：狀態 open、無參賽者", shellDet.status === "open" && shellDet.entries.length === 0);

// D 用賽事 id 報名、E 用報名碼報名
const jD = await joinTournament({ tournamentId: shell.id, userId: D.id });
const jE = await joinTournament({ joinCode: shell.joinCode, userId: E.id });
check("報名後狀態 registered", jD.entry.status === "registered" && jE.entry.status === "registered");
check("報名尚未入帳", (await bal(D)) === 0 && (await bal(E)) === 0);

await expectErr("重複報名", () => joinTournament({ tournamentId: shell.id, userId: D.id }));
await expectErr("未綁定報名", () => joinTournament({ tournamentId: shell.id, userId: F.id }));
await expectErr("錯誤報名碼", () => joinTournament({ joinCode: "ZZZZZ", userId: D.id }));

// D 回報 3 勝完賽 → 待審；此時 registered/pending 不應觸發門檻任務
const pend0 = await countPendingEntries(); // demo 資料也有待審，取增量才穩健
await submitResult({ entryId: jD.entry.id, userId: D.id, wins: 3, completed: true });
check("回報後仍未入帳（待審不觸發門檻）", (await bal(D)) === 0);
check("待審佇列 +1", (await countPendingEntries()) === pend0 + 1);
await expectErr("回報非自己的參賽", () => submitResult({ entryId: jD.entry.id, userId: E.id, wins: 1, completed: true }));

// 店員核准 D → 參賽1+勝3+完賽1 = 5，本週 3 勝自動 +3 = 8
await reviewEntry({ entryId: jD.entry.id, actorId: staff.id, decision: "approve" });
check("核准後入帳：5 + 本週3勝 3 = 8", (await bal(D)) === 8);
check("核准後本週 3 勝獎勵 1 筆", (await activeAwards(D, "week_3_wins")) === 1);
await expectErr("重複核准", () => reviewEntry({ entryId: jD.entry.id, actorId: staff.id, decision: "approve" }));
await expectErr("已入帳不能再回報", () => submitResult({ entryId: jD.entry.id, userId: D.id, wins: 1, completed: true }));

// 核准時店員可更正成績：E 回報 5 勝，店員改成 1 勝核准
await submitResult({ entryId: jE.entry.id, userId: E.id, wins: 5, completed: true });
await reviewEntry({ entryId: jE.entry.id, actorId: staff.id, decision: "approve", wins: 1, completed: true });
check("核准時更正勝場：參賽1+勝1+完賽1 = 3", (await bal(E)) === 3);

// 駁回：另一場，E2 回報後被駁回 → 不入帳、理由必填
const shell2 = await createTournament({ typeId: pday.id, heldOn: d, actorId: staff.id });
const jE2 = await joinTournament({ tournamentId: shell2.id, userId: E.id });
await submitResult({ entryId: jE2.entry.id, userId: E.id, wins: 2, completed: true });
await expectErr("駁回未填理由", () => reviewEntry({ entryId: jE2.entry.id, actorId: staff.id, decision: "reject" }));
await reviewEntry({ entryId: jE2.entry.id, actorId: staff.id, decision: "reject", note: "沒看到你本人參賽" });
check("駁回不入帳（E 維持 3）", (await bal(E)) === 3);
const e2det = (await getTournamentDetail(shell2.id))!.entries.find((x) => x.userId === E.id)!;
check("駁回後狀態 rejected", e2det.status === "rejected");

// 取消報名：D 報名 shell2 後自行取消
const jD2 = await joinTournament({ tournamentId: shell2.id, userId: D.id });
await cancelRegistration({ entryId: jD2.entry.id, userId: D.id });
check("取消後參賽列消失", !(await getTournamentDetail(shell2.id))!.entries.some((x) => x.userId === D.id));

// 截止報名後不能再加入
await setTournamentStatus({ tournamentId: shell.id, status: "closed", actorId: staff.id });
await expectErr("已截止報名", () => joinTournament({ tournamentId: shell.id, userId: F.id }));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
