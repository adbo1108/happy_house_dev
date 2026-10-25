/**
 * 官方訓練家編號 — 系統唯一鍵。
 * 格式：2 碼小寫英文地區碼 + 8 碼數字，例如 tw48375877。
 * 統一存成小寫；輸入時去空白、轉小寫後再驗證。
 */

export const TRAINER_NO_PATTERN = /^[a-z]{2}\d{8}$/;
export const TRAINER_NO_EXAMPLE = "tw48375877";

export function normalizeTrainerNo(input: string): string {
  return input.replace(/\s+/g, "").toLowerCase();
}

export function validateTrainerNo(input: string): { ok: true; value: string } | { ok: false; error: string } {
  const value = normalizeTrainerNo(input);
  if (!value) return { ok: false, error: "請輸入訓練家編號" };
  if (!TRAINER_NO_PATTERN.test(value)) {
    return { ok: false, error: `訓練家編號格式應為 2 碼英文 + 8 碼數字，例如 ${TRAINER_NO_EXAMPLE}` };
  }
  return { ok: true, value };
}
