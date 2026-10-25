import "server-only";
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import { hash, verify } from "@node-rs/argon2";
import { db } from "@/db";
import { sessions, users, type Role, type User } from "@/db/schema";

const COOKIE = "hh_session";
const SESSION_DAYS = 30;

// ---------- 密碼 ----------

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, { memoryCost: 19456, timeCost: 2, parallelism: 1 }); // argon2id 預設
}

export async function verifyPassword(hashed: string, plain: string): Promise<boolean> {
  try {
    return await verify(hashed, plain);
  } catch {
    return false;
  }
}

// ---------- Session ----------

export async function createSession(userId: number): Promise<void> {
  const id = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await db.insert(sessions).values({ id, userId, expiresAt });

  const jar = await cookies();
  jar.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const id = jar.get(COOKIE)?.value;
  if (id) await db.delete(sessions).where(eq(sessions.id, id));
  jar.delete(COOKIE);
}

/** 同一個 request 內多次呼叫只查一次 DB */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const id = jar.get(COOKIE)?.value;
  if (!id) return null;

  const row = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())))
    .get();

  return row?.user ?? null;
});

// ---------- 角色 ----------

const ROLE_RANK: Record<Role, number> = { player: 0, staff: 1, admin: 2 };

export function hasRole(user: Pick<User, "role">, min: Role): boolean {
  return ROLE_RANK[user.role] >= ROLE_RANK[min];
}

export const ROLE_LABEL: Record<Role, string> = {
  player: "訓練家",
  staff: "店員",
  admin: "管理者",
};

/** 未登入 → /login */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** 權限不足 → 首頁 */
export async function requireRole(min: Role): Promise<User> {
  const user = await requireUser();
  if (!hasRole(user, min)) redirect("/");
  return user;
}
