# 快樂小屋 HP 存摺

寶可夢卡牌店「快樂小屋」的集點系統：把實體 HP 存摺手冊數位化。
設計文件見 [docs/DESIGN.md](docs/DESIGN.md)。

## 需求

- Node.js 20+（開發機為 24）
- 不需要 Docker、不需要任何雲端帳號即可在本機跑

## 第一次啟動

```bash
npm install
cp .env.example .env.local      # Windows: copy .env.example .env.local
npm run icons                   # 產生 PWA icon
npm run db:migrate              # 建立 SQLite 資料表（data/happy.db）
npm run db:seed                 # 匯入手冊任務 / 賽事類型 / 獎勵 + 初始管理者
npm run dev                     # https://localhost:3000
```

初始管理者：`admin@happyhouse.local` / `admin1234`（可在 `.env.local` 修改後再 seed）。

## Demo

```bash
npm run demo:reset   # 清空 → 重灌目錄 → 加入 12 位 demo 訓練家與店員
```

- 店員：`staff@happyhouse.local` / `demo1234`
- 訓練家：編號 `1023456`（小智）等，密碼一律 `demo1234`

### 讓店裡的手機連上

`npm run dev` 會以**自簽 HTTPS** 綁定 `0.0.0.0:3000`，同一個 Wi-Fi 下的手機開
`https://<你的電腦 IP>:3000`，第一次要在瀏覽器按「進階 → 仍要前往」。
手機掃 QR 需要相機，而相機只在 HTTPS 下可用，所以不要用 `dev:http` 給手機連。

查電腦 IP：PowerShell 執行 `ipconfig`，找 Wi-Fi 介面的 IPv4。

## 指令

| 指令 | 說明 |
|---|---|
| `npm run dev` | 自簽 HTTPS 開發伺服器（區網可連） |
| `npm run dev:http` | 純 HTTP，只給本機瀏覽器 |
| `npm run db:migrate` | 套用 `drizzle/` 內的 migration（建表 / 更新表） |
| `npm run db:generate` | 改了 `src/db/schema.ts` 後產生新的 migration 檔 |
| `npm run db:seed` | 匯入目錄與管理者（不覆蓋既有資料） |
| `npm run demo:reset` | 重置為 demo 狀態 |
| `npm run db:studio` | 開啟 Drizzle Studio 看資料 |
| `npm run typecheck` | TypeScript 檢查 |

## 上線（Vercel + Turso 免費層）

1. `turso db create happy-house`，取得 URL 與 token
2. Vercel 環境變數設 `DATABASE_URL=libsql://…`、`DATABASE_AUTH_TOKEN=…`
3. 本機以同樣的環境變數執行 `npm run db:migrate` 與 `npm run db:seed`
4. `vercel deploy`

程式碼不需要改動，只有連線字串不同。
