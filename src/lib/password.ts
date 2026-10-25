import { randomInt } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

/** argon2id，參數採 OWASP 建議的記憶體 19 MiB / 2 次 */
export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyPassword(hashed: string, plain: string): Promise<boolean> {
  try {
    return await verify(hashed, plain);
  } catch {
    return false;
  }
}

/** 店員口頭轉達用的臨時密碼：8 碼，排除易混淆字元（0/o、1/l/i） */
const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export function generateTempPassword(length = 8): string {
  let out = "";
  for (let i = 0; i < length; i++) out += TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)];
  return out;
}
