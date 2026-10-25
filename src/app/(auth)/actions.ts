"use server";

import { eq, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { normalizeTrainerNo, validateTrainerNo } from "@/lib/trainer-no";

export type FormState = { error?: string; fields?: Record<string, string> } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const identifier = str(fd, "identifier");
  const password = str(fd, "password");
  const fields = { identifier };

  if (!identifier || !password) return { error: "請輸入帳號與密碼", fields };

  const isEmail = identifier.includes("@");
  const user = await db
    .select()
    .from(users)
    .where(
      isEmail
        ? eq(users.email, identifier.toLowerCase())
        : or(eq(users.trainerNo, normalizeTrainerNo(identifier)), eq(users.email, identifier.toLowerCase())),
    )
    .get();

  if (!user || !(await verifyPassword(user.passwordHash, password))) {
    return { error: "帳號或密碼錯誤", fields };
  }

  await createSession(user.id);
  redirect(user.mustChangePassword ? "/me?change=1" : "/");
}

export async function register(_prev: FormState, fd: FormData): Promise<FormState> {
  const trainerNoRaw = str(fd, "trainerNo");
  const email = str(fd, "email").toLowerCase();
  const displayName = str(fd, "displayName");
  const password = str(fd, "password");
  const confirm = str(fd, "confirm");
  const fields = { trainerNo: trainerNoRaw, email, displayName };

  const tn = validateTrainerNo(trainerNoRaw);
  if (!tn.ok) return { error: tn.error, fields };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Email 格式不正確", fields };
  if (displayName.length < 1 || displayName.length > 30) return { error: "請輸入 1–30 字的名稱", fields };
  if (password.length < 8) return { error: "密碼至少 8 碼", fields };
  if (password !== confirm) return { error: "兩次密碼不一致", fields };

  const dup = await db
    .select({ trainerNo: users.trainerNo, email: users.email })
    .from(users)
    .where(or(eq(users.trainerNo, tn.value), eq(users.email, email)))
    .get();
  if (dup) {
    return {
      error: dup.trainerNo === tn.value ? "這個訓練家編號已經註冊過了" : "這個 Email 已經註冊過了",
      fields,
    };
  }

  const [user] = await db
    .insert(users)
    .values({
      trainerNo: tn.value,
      email,
      displayName,
      passwordHash: await hashPassword(password),
      role: "player",
    })
    .returning({ id: users.id });

  await createSession(user.id);
  redirect("/");
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/login");
}
