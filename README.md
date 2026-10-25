# 快樂小屋 HP 存摺

寶可夢卡牌店「快樂小屋」的集點系統：把實體 HP 存摺手冊數位化。
設計文件見 [docs/DESIGN.md](docs/DESIGN.md)。

## 需求

- Node.js 20+（開發機為 24）
- 不需要 Docker、不需要任何雲端帳號即可在本機跑

## 第一次啟動（任何電腦）

```bash
npm run setup            # 安裝套件、建立 .env.local、產生 icon、建表、匯入手冊目錄與管理者
npm run setup -- --demo  # 同上，再加 demo 訓練家與紀錄（到店 demo 用這個）
npm run dev              # 啟動，終端機會印出 https://localhost:3000 與手機要連的區網網址
```

初始管理者：`admin@happyhouse.local` / `admin1234`（可在 `.env.local` 修改後再 seed）。

> 第一次 `npm run dev` 會下載 mkcert 並安裝本機憑證（需要網路一次，Windows 可能跳出權限視窗按「是」）。之後離線也能跑。

<details>
<summary>手動逐步（setup 做的事）</summary>

```bash
npm install
cp .env.example .env.local      # Windows: copy .env.example .env.local
npm run icons
npm run db:migrate
npm run db:seed
```
</details>

## 搬到另一台電腦（例如 demo 筆電）

不需要 GitHub 帳號：

```bash
# 開發機
npm run pack                    # 產生 ../happy_house-YYYYMMDD.zip（只含原始碼，不含 node_modules / 資料庫）

# 筆電：解壓後進入資料夾
npm run setup -- --demo
npm run dev
```

- 筆電需先裝 [Node.js LTS](https://nodejs.org)（20 以上）
- 想帶著目前資料走：另外複製 `data/happy.db` 到筆電同一位置（setup 之後、dev 之前）
- 若之後有 GitHub 私有 repo，`git clone` 後一樣 `npm run setup` 即可

## 介面

同一個網址，依螢幕寬度自動切換：

| 裝置 | 版面 |
|---|---|
| 手機（<1024px） | 頂欄 + 店員捷徑列 + 底部導覽，單欄 |
| 電腦／平板橫向（≥1024px） | 左側導覽欄 + 寬內容區 |

店員與管理者的工作區項目依角色出現在側欄或捷徑列。

## Demo

```bash
npm run demo:reset   # 清空 → 重灌目錄 → 加入 12 位 demo 訓練家與店員
```

- 店員：`staff@happyhouse.local` / `demo1234`
- 訓練家：編號 `tw48375877`（小智）等，密碼一律 `demo1234`；`tw49902184`（新手小明）為未綁定帳號

訓練家編號為寶可夢卡牌官方玩家編號，格式 2 碼地區碼 + 8 碼數字（例如 `tw48375877`），系統統一存小寫。

### 讓店裡的手機連上

`npm run dev` 會以**自簽 HTTPS** 綁定 `0.0.0.0:3000`，同一個 Wi-Fi 下的手機開
`https://<你的電腦 IP>:3000`，第一次要在瀏覽器按「進階 → 仍要前往」。
手機掃 QR 需要相機，而相機只在 HTTPS 下可用，所以不要用 `dev:http` 給手機連。

查電腦 IP：PowerShell 執行 `ipconfig`，找 Wi-Fi 介面的 IPv4。

## 指令

| 指令 | 說明 |
|---|---|
| `npm run setup [-- --demo]` | 新電腦一鍵安裝 |
| `npm run pack` | 打包成 zip 搬到另一台電腦 |
| `npm run dev` | 自簽 HTTPS 開發伺服器（區網可連，啟動前印出網址） |
| `npm run dev:http` | 純 HTTP，只給本機瀏覽器 |
| `npm run db:migrate` | 套用 `drizzle/` 內的 migration（建表 / 更新表） |
| `npm run db:generate` | 改了 `src/db/schema.ts` 後產生新的 migration 檔 |
| `npm run db:seed` | 匯入目錄與管理者（不覆蓋既有資料） |
| `npm run demo:reset` | 重置為 demo 狀態 |
| `npm run db:studio` | 開啟 Drizzle Studio 看資料 |
| `npm run typecheck` | TypeScript 檢查 |
| `npm test` | 業務邏輯測試（獨立 `data/test.db`，見 `tests/README.md`） |

## 上線（Vercel + Turso 免費層）

1. `turso db create happy-house`，取得 URL 與 token
2. Vercel 環境變數設 `DATABASE_URL=libsql://…`、`DATABASE_AUTH_TOKEN=…`
3. 本機以同樣的環境變數執行 `npm run db:migrate` 與 `npm run db:seed`
4. `vercel deploy`

程式碼不需要改動，只有連線字串不同。
