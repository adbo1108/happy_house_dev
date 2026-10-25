/** 後台表單結果提示：由 ?saved=1 / ?error=... 帶入 */
export function AdminFlash({ saved, error }: { saved?: string; error?: string }) {
  if (error) {
    return (
      <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
        {error}
      </p>
    );
  }
  if (saved) {
    return (
      <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
        ✓ 已儲存
      </p>
    );
  }
  return null;
}
