"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  closeCurrentSeason,
  renameSeason,
  resetPassword,
  saveMission,
  saveReward,
  saveSettings,
  saveTier,
  saveTournamentType,
  saveUser,
} from "@/lib/admin";
import { requireRole } from "@/lib/auth";
import { LedgerError } from "@/lib/ledger-write";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
const optId = (fd: FormData, k = "id") => (str(fd, k) ? Number(fd.get(k)) : null);

/**
 * 後台表單一律：成功 → 導回列表 ?saved=1；業務錯誤 → 導回原表單 ?error=訊息。
 * redirect 會丟出特殊例外，必須放在 try 之外。
 */
async function run(fn: () => Promise<void>, okPath: string, errPath: string): Promise<never> {
  let error: string | undefined;
  try {
    await fn();
  } catch (e) {
    if (!(e instanceof LedgerError)) throw e;
    error = e.message;
  }
  if (error) redirect(`${errPath}${errPath.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`);
  revalidatePath("/", "layout");
  redirect(`${okPath}${okPath.includes("?") ? "&" : "?"}saved=1`);
}

export async function saveMissionAction(fd: FormData) {
  const actor = await requireRole("admin");
  const id = optId(fd);
  await run(
    () =>
      saveMission(
        {
          id,
          name: str(fd, "name"),
          description: str(fd, "description"),
          category: str(fd, "category"),
          hp: str(fd, "hp"),
          relatedHp: str(fd, "relatedHp"),
          period: str(fd, "period"),
          maxPerPeriod: str(fd, "maxPerPeriod"),
          playerClaimable: bool(fd, "playerClaimable"),
          active: bool(fd, "active"),
          sort: str(fd, "sort") || "0",
          threshold: str(fd, "threshold") || undefined,
        },
        actor.id,
      ).then(() => undefined),
    "/admin/missions",
    id ? `/admin/missions?edit=${id}` : "/admin/missions?new=1",
  );
}

export async function saveTournamentTypeAction(fd: FormData) {
  const actor = await requireRole("admin");
  const id = optId(fd);
  await run(
    () => saveTournamentType({ id, name: str(fd, "name"), bonusHp: str(fd, "bonusHp") || "0", sort: str(fd, "sort") || "0", active: bool(fd, "active") }, actor.id).then(() => undefined),
    "/admin/tournament-types",
    "/admin/tournament-types",
  );
}

export async function saveTierAction(fd: FormData) {
  const actor = await requireRole("admin");
  const id = optId(fd);
  await run(() => saveTier({ id, name: str(fd, "name"), sort: str(fd, "sort") || "0" }, actor.id).then(() => undefined), "/admin/rewards", "/admin/rewards");
}

export async function saveRewardAction(fd: FormData) {
  const actor = await requireRole("admin");
  const id = optId(fd);
  await run(
    () =>
      saveReward(
        { id, tierId: str(fd, "tierId"), name: str(fd, "name"), costHp: str(fd, "costHp"), stock: str(fd, "stock"), note: str(fd, "note"), active: bool(fd, "active"), sort: str(fd, "sort") || "0" },
        actor.id,
      ).then(() => undefined),
    "/admin/rewards",
    id ? `/admin/rewards?edit=${id}` : "/admin/rewards?new=1",
  );
}

export async function saveUserAction(fd: FormData) {
  const actor = await requireRole("admin");
  const id = Number(fd.get("id"));
  const q = str(fd, "q");
  const back = `/admin/users?edit=${id}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  await run(
    () => saveUser({ id, displayName: str(fd, "displayName"), trainerNo: str(fd, "trainerNo"), role: str(fd, "role"), isBound: bool(fd, "isBound") }, actor.id),
    back,
    back,
  );
}

export type ResetState = { tempPassword?: string; error?: string } | null;

export async function resetPasswordAction(_prev: ResetState, fd: FormData): Promise<ResetState> {
  const actor = await requireRole("admin");
  try {
    const tempPassword = await resetPassword(Number(fd.get("id")), actor.id);
    revalidatePath("/admin/users");
    return { tempPassword };
  } catch (e) {
    if (e instanceof LedgerError) return { error: e.message };
    throw e;
  }
}

export async function saveSettingsAction(fd: FormData) {
  const actor = await requireRole("admin");
  await run(() => saveSettings({ playerClaimsEnabled: bool(fd, "playerClaimsEnabled"), attributeOfMonth: str(fd, "attributeOfMonth") }, actor.id), "/admin", "/admin");
}

export async function renameSeasonAction(fd: FormData) {
  const actor = await requireRole("admin");
  await run(() => renameSeason(Number(fd.get("id")), str(fd, "name"), actor.id), "/admin/seasons", "/admin/seasons");
}

export async function closeSeasonAction() {
  const actor = await requireRole("admin");
  await run(() => closeCurrentSeason(actor.id).then(() => undefined), "/admin/seasons", "/admin/seasons");
}
