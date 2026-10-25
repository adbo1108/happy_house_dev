"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, requireUser, verifyPassword } from "@/lib/auth";

export type PasswordState = { ok?: boolean; error?: string } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function changePassword(_prev: PasswordState, fd: FormData): Promise<PasswordState> {
  const user = await requireUser();
  const current = str(fd, "current");
  const next = str(fd, "next");
  const confirm = str(fd, "confirm");

  if (!(await verifyPassword(user.passwordHash, current))) return { error: "目前密碼不正確" };
  if (next.length < 8) return { error: "新密碼至少 8 碼" };
  if (next !== confirm) return { error: "兩次新密碼不一致" };
  if (next === current) return { error: "新密碼不能與目前密碼相同" };

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(next), mustChangePassword: false })
    .where(eq(users.id, user.id));
  return { ok: true };
}
