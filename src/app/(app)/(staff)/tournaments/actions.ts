"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { LedgerError } from "@/lib/ledger-write";
import { addEntries, createTournament, removeEntry, reviewEntry, setTournamentStatus, type EntryInput } from "@/lib/tournaments";
import type { TournamentStatus } from "@/db/schema";
import type { SettleResult } from "@/lib/settlement";

export type TournamentActionState = { ok?: boolean; message?: string; error?: string; seq?: number } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(fd.get(k));

function parseEntries(raw: string): EntryInput[] {
  try {
    const arr = JSON.parse(raw || "[]");
    if (!Array.isArray(arr)) throw new Error();
    return arr.map((e) => ({ userId: Number(e.userId), wins: Number(e.wins), completed: Boolean(e.completed) }));
  } catch {
    throw new LedgerError("參賽名單格式不正確");
  }
}

function summarize(settled: Map<number, SettleResult>): string {
  let awarded = 0;
  let hp = 0;
  for (const r of settled.values()) for (const a of r.awarded) (awarded++, (hp += a.delta));
  return awarded ? `，另有 ${awarded} 筆門檻獎勵自動入帳（+${hp} HP）` : "";
}

function fail(e: unknown, prev: TournamentActionState): TournamentActionState {
  if (e instanceof LedgerError) return { error: e.message, seq: prev?.seq };
  throw e;
}

export async function createTournamentAction(prev: TournamentActionState, fd: FormData): Promise<TournamentActionState> {
  const actor = await requireRole("staff");
  let id: number;
  try {
    const result = await createTournament({
      typeId: num(fd, "typeId"),
      heldOn: str(fd, "heldOn"),
      name: str(fd, "name"),
      entries: parseEntries(str(fd, "entries")),
      actorId: actor.id,
    });
    id = result.id;
  } catch (e) {
    return fail(e, prev);
  }
  revalidatePath("/tournaments");
  redirect(`/tournaments/${id}?created=1`);
}

export async function addEntriesAction(prev: TournamentActionState, fd: FormData): Promise<TournamentActionState> {
  const actor = await requireRole("staff");
  const tournamentId = num(fd, "tournamentId");
  try {
    const settled = await addEntries({ tournamentId, entries: parseEntries(str(fd, "entries")), actorId: actor.id });
    revalidatePath(`/tournaments/${tournamentId}`);
    return { ok: true, message: `已補登 ${settled.size} 位參賽者${summarize(settled)}`, seq: (prev?.seq ?? 0) + 1 };
  } catch (e) {
    return fail(e, prev);
  }
}

export async function setTournamentStatusAction(fd: FormData): Promise<void> {
  const actor = await requireRole("staff");
  const tournamentId = num(fd, "tournamentId");
  try {
    await setTournamentStatus({ tournamentId, status: str(fd, "status") as TournamentStatus, actorId: actor.id });
  } catch (e) {
    if (!(e instanceof LedgerError)) throw e;
  }
  revalidatePath(`/tournaments/${tournamentId}`);
  revalidatePath("/tournaments");
  revalidatePath("/events");
}

export async function reviewEntryAction(prev: TournamentActionState, fd: FormData): Promise<TournamentActionState> {
  const actor = await requireRole("staff");
  const decision = str(fd, "decision") === "reject" ? "reject" : "approve";
  const winsRaw = str(fd, "wins");
  try {
    const settled = await reviewEntry({
      entryId: num(fd, "entryId"),
      actorId: actor.id,
      decision,
      // 核准時以表單上（店員可更正）的成績為準；駁回不需要
      wins: decision === "approve" && winsRaw !== "" ? Number(winsRaw) : undefined,
      completed: decision === "approve" ? fd.get("completed") === "on" : undefined,
      note: str(fd, "note"),
    });
    revalidatePath("/reviews");
    revalidatePath("/tournaments");
    revalidatePath("/");
    const extra = settled.awarded.length ? `，另觸發 ${settled.awarded.length} 筆門檻獎勵` : "";
    return { ok: true, message: decision === "approve" ? `已核准並入帳${extra}` : "已駁回", seq: (prev?.seq ?? 0) + 1 };
  } catch (e) {
    return fail(e, prev);
  }
}

export async function removeEntryAction(prev: TournamentActionState, fd: FormData): Promise<TournamentActionState> {
  const actor = await requireRole("staff");
  const tournamentId = num(fd, "tournamentId");
  try {
    const r = await removeEntry({ entryId: num(fd, "entryId"), reason: str(fd, "reason"), actorId: actor.id });
    revalidatePath(`/tournaments/${tournamentId}`);
    const revoked = r.revoked.length ? `，並撤銷 ${r.revoked.length} 筆不再達標的門檻獎勵` : "";
    return { ok: true, message: `已移除並沖銷該參賽者點數${revoked}`, seq: (prev?.seq ?? 0) + 1 };
  } catch (e) {
    return fail(e, prev);
  }
}
