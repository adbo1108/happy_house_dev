import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings, SETTING_KEYS } from "@/db/schema";

export async function getSetting(key: string, fallback = ""): Promise<string> {
  const row = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).get();
  return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}

/** 玩家自行申報的總開關（v1 預設關閉，人多再開） */
export async function isPlayerClaimsEnabled(): Promise<boolean> {
  return (await getSetting(SETTING_KEYS.playerClaimsEnabled, "false")) === "true";
}

export async function getAttributeOfMonth(): Promise<string> {
  return getSetting(SETTING_KEYS.attributeOfMonth, "");
}
