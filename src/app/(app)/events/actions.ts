"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { LedgerError } from "@/lib/ledger-write";
import { cancelRegistration, joinTournament, submitResult } from "@/lib/tournaments";

export type EventActionState = { ok?: boolean; message?: string; error?: string; seq?: number } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function revalidate() {
  revalidatePath("/events");
  revalidatePath("/");
}

function fail(e: unknown, prev: EventActionState): EventActionState {
  if (e instanceof LedgerError) return { error: e.message, seq: prev?.seq };
  throw e;
}

/** 用賽事 id 直接報名（清單上的「我要參加」） */
export async function joinAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  try {
    await joinTournament({ tournamentId: Number(fd.get("tournamentId")), userId: user.id });
  } catch (e) {
    if (!(e instanceof LedgerError)) throw e;
  }
  revalidate();
}

/** 用報名碼加入 */
export async function joinByCodeAction(prev: EventActionState, fd: FormData): Promise<EventActionState> {
  const user = await requireUser();
  try {
    const { tournament } = await joinTournament({ joinCode: str(fd, "joinCode"), userId: user.id });
    revalidate();
    return { ok: true, message: `已報名「${tournament.name ?? "賽事"}」，賽後記得回報成績`, seq: (prev?.seq ?? 0) + 1 };
  } catch (e) {
    return fail(e, prev);
  }
}

/** 回報自己的成績 → 送審 */
export async function submitResultAction(prev: EventActionState, fd: FormData): Promise<EventActionState> {
  const user = await requireUser();
  try {
    await submitResult({
      entryId: Number(fd.get("entryId")),
      userId: user.id,
      wins: Number(fd.get("wins")),
      completed: fd.get("completed") === "on",
    });
    revalidate();
    return { ok: true, message: "已送出成績，店員審核後入帳", seq: (prev?.seq ?? 0) + 1 };
  } catch (e) {
    return fail(e, prev);
  }
}

/** 取消尚未入帳的報名 */
export async function cancelRegistrationAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  try {
    await cancelRegistration({ entryId: Number(fd.get("entryId")), userId: user.id });
  } catch (e) {
    if (!(e instanceof LedgerError)) throw e;
  }
  revalidate();
}
