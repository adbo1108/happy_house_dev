"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { reviewClaim } from "@/lib/claims";
import { LedgerError } from "@/lib/ledger-write";

export type ReviewState = { ok?: boolean; message?: string; error?: string; needsOverride?: boolean; seq?: number } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function reviewClaimAction(prev: ReviewState, fd: FormData): Promise<ReviewState> {
  const actor = await requireRole("staff");
  const decision = str(fd, "decision") === "reject" ? "reject" : "approve";
  try {
    const entry = await reviewClaim({
      claimId: Number(fd.get("claimId")),
      actorId: actor.id,
      decision,
      note: str(fd, "note"),
      overrideReason: str(fd, "overrideReason"),
    });
    revalidatePath("/reviews");
    return {
      ok: true,
      message: decision === "approve" ? `已核准，+${entry?.delta ?? 0} HP 入帳` : "已駁回",
      seq: (prev?.seq ?? 0) + 1,
    };
  } catch (e) {
    if (e instanceof LedgerError) return { error: e.message, needsOverride: e.needsOverride, seq: prev?.seq };
    throw e;
  }
}
