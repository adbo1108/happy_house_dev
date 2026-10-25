import "server-only";
import { asc, eq, like, or } from "drizzle-orm";
import { db } from "@/db";
import { users, type User } from "@/db/schema";
import { normalizeTrainerNo } from "./trainer-no";

export type PublicUser = Pick<User, "id" | "trainerNo" | "displayName" | "role" | "isBound" | "createdAt">;

const publicCols = {
  id: users.id,
  trainerNo: users.trainerNo,
  displayName: users.displayName,
  role: users.role,
  isBound: users.isBound,
  createdAt: users.createdAt,
};

export async function findUserByTrainerNo(raw: string): Promise<PublicUser | null> {
  const trainerNo = normalizeTrainerNo(raw);
  if (!trainerNo) return null;
  return (await db.select(publicCols).from(users).where(eq(users.trainerNo, trainerNo)).get()) ?? null;
}

/** 櫃台搜尋：編號或暱稱包含關鍵字 */
export async function searchUsers(q: string, limit = 20): Promise<PublicUser[]> {
  const kw = q.trim();
  if (!kw) return [];
  const pat = `%${kw.toLowerCase()}%`;
  return db
    .select(publicCols)
    .from(users)
    .where(or(like(users.trainerNo, pat), like(users.displayName, `%${kw}%`)))
    .orderBy(asc(users.displayName))
    .limit(limit);
}
