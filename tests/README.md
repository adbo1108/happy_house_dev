# 測試

`npm test` 會：

1. 把 `DATABASE_URL` 指到 `data/test.db`（與開發資料庫分開）
2. 重建資料表、灌入 demo 資料
3. 依序執行 `tests/*.test.mts`

測試直接呼叫 `src/lib` 的業務邏輯（不經過 HTTP），所以很快，也不需要 dev server。
`src/lib` 內有 `import "server-only"`，因此以 `--conditions=react-server` 執行。
