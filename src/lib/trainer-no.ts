/**
 * 官方訓練家編號 — 系統唯一鍵。
 * 格式刻意寬鬆：只去空白、轉大寫、限英數與連字號、5–20 碼。
 * 官方若有固定格式，日後在這裡收緊即可。
 */

export const TRAINER_NO_PATTERN = /^[A-Z0-9-]{5,20}$/;

export function normalizeTrainerNo(input: string): string {
  return input.replace(/\s+/g, "").toUpperCase();
}

export function validateTrainerNo(input: string): { ok: true; value: string } | { ok: false; error: string } {
  const value = normalizeTrainerNo(input);
  if (!value) return { ok: false, error: "請輸入訓練家編號" };
  if (!TRAINER_NO_PATTERN.test(value)) {
    return { ok: false, error: "訓練家編號須為 5–20 碼英數字" };
  }
  return { ok: true, value };
}
