"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { LedgerError, bindUser, recordMission, reverseEntry } from "@/lib/ledger-write";
import { redeemReward } from "@/lib/rewards";
import { findUserByTrainerNo } from "@/lib/users";

export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  /** 週期上限已到，表單應顯示覆寫理由欄 */
  needsOverride?: boolean;
  /** 遞增用，讓表單在成功後重置 */
  seq?: number;
} | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(fd.get(k));

function fail(e: unknown, prev: ActionState): ActionState {
  if (e instanceof LedgerError) return { error: e.message, needsOverride: e.needsOverride, seq: prev?.seq };
  throw e;
}

export async function recordMissionAction(prev: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireRole("staff");
  const userId = num(fd, "userId");
  const trainerNo = str(fd, "trainerNo");
  const missionTypeId = num(fd, "missionTypeId");
  if (!userId || !missionTypeId) return { error: "請選擇任務" };

  let relatedUserId: number | null = null;
  const relatedNo = str(fd, "relatedTrainerNo");
  if (relatedNo) {
    const related = await findUserByTrainerNo(relatedNo);
    if (!related) return { error: `找不到訓練家 ${relatedNo}` };
    relatedUserId = related.id;
  }

  try {
    const entry = await recordMission({
      userId,
      missionTypeId,
      occurredOn: str(fd, "occurredOn"),
      note: str(fd, "note"),
      overrideReason: str(fd, "overrideReason"),
      relatedUserId,
      actorId: actor.id,
    });
    revalidatePath(`/counter/${trainerNo}`);
    return { ok: true, message: `已記錄 ${entry.delta > 0 ? "+" : ""}${entry.delta} HP`, seq: (prev?.seq ?? 0) + 1 };
  } catch (e) {
    return fail(e, prev);
  }
}

export async function reverseEntryAction(prev: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireRole("staff");
  try {
    await reverseEntry({ entryId: num(fd, "entryId"), reason: str(fd, "reason"), actorId: actor.id });
    revalidatePath(`/counter/${str(fd, "trainerNo")}`);
    return { ok: true, message: "已沖銷", seq: (prev?.seq ?? 0) + 1 };
  } catch (e) {
    return fail(e, prev);
  }
}

export async function redeemRewardAction(prev: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireRole("staff");
  try {
    const r = await redeemReward({ userId: num(fd, "userId"), rewardId: num(fd, "rewardId"), note: str(fd, "note"), actorId: actor.id });
    revalidatePath(`/counter/${str(fd, "trainerNo")}`);
    return { ok: true, message: `已兌換「${r.reward.name}」，剩餘 ${r.balanceAfter} HP`, seq: (prev?.seq ?? 0) + 1 };
  } catch (e) {
    return fail(e, prev);
  }
}

export async function bindUserAction(fd: FormData): Promise<void> {
  const actor = await requireRole("staff");
  await bindUser({ userId: num(fd, "userId"), actorId: actor.id });
  revalidatePath(`/counter/${str(fd, "trainerNo")}`);
}
