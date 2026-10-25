"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cancelClaim, submitClaim } from "@/lib/claims";
import { LedgerError } from "@/lib/ledger-write";

export type ClaimFormState = { ok?: boolean; message?: string; error?: string; seq?: number } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function submitClaimAction(prev: ClaimFormState, fd: FormData): Promise<ClaimFormState> {
  const user = await requireUser();
  try {
    await submitClaim({ userId: user.id, missionTypeId: Number(fd.get("missionTypeId")), occurredOn: str(fd, "occurredOn"), note: str(fd, "note") });
    revalidatePath("/claims");
    revalidatePath("/");
    return { ok: true, message: "已送出，店員審核後會自動入帳", seq: (prev?.seq ?? 0) + 1 };
  } catch (e) {
    if (e instanceof LedgerError) return { error: e.message, seq: prev?.seq };
    throw e;
  }
}

export async function cancelClaimAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  try {
    await cancelClaim({ claimId: Number(fd.get("claimId")), userId: user.id });
  } catch (e) {
    if (!(e instanceof LedgerError)) throw e;
  }
  revalidatePath("/claims");
  revalidatePath("/");
}
