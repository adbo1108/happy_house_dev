# 快樂小屋 HP 存摺

寶可夢卡牌店「快樂小屋」的集點系統：把實體 HP 存摺手冊數位化。
玩家用手機看點數與進度、店員在櫃台掃 QR 記點與兌換、賽事一次記完全場、門檻任務自動結算、管理者自己維護規則與獎勵。

- 設計文件：[docs/DESIGN.md](docs/DESIGN.md)
- 到店 demo 腳本：[docs/DEMO.md](docs/DEMO.md)

## 需求

Node.js 20 以上（開發機為 24）。不需要 Docker、不需要任何雲端帳號即可在本機跑。

## 第一次啟動（任何電腦）

```bash
npm run setup            # 安裝套件、建立 .env.local、產生 icon、建表、匯入手冊目錄與管理者
npm run setup -- --demo  # 同上，再加 demo 訓練家、賽事、申報、兌換（到店 demo 用這個）
npm run dev              # 啟動；終端機會印出 https://localhost:3000 與手機要連的區網網址
```

> 第一次 `npm run dev` 會下載 mkcert 並安裝本機憑證（需要網路一次，Windows 可能跳出權限視窗按「是」）。
> Windows 防火牆若跳出「允許 Node.js 存取網路」請按**允許**，否則區網手機連不進來。之後離線也能跑。

### 帳號

| 身分 | 帳號 | 密碼 |
|---|---|---|
| 管理者 | `admin@happyhouse.local` | `admin1234`（可在 `.env.local` 改後再 seed） |
| 店員（demo） | `staff@happyhouse.local` | `demo1234` |
| 訓練家（demo） | `tw48375877`（小智）等 12 位 | `demo1234` |

登入可用 Email 或訓練家編號。訓練家編號為寶可夢卡牌官方玩家編號，格式 2 碼地區碼 + 8 碼數字（例如 `tw48375877`），系統統一存小寫。

## 搬到另一台電腦（例如 demo 筆電）

不需要 GitHub 帳號：

```bash
# 開發機
npm run pack                    # 產生 ../happy_house-YYYYMMDD.zip（只含原始碼，不含 node_modules / 資料庫）

# 筆電：解壓後進入資料夾
npm run setup -- --demo
npm run dev
```

- 筆電需先裝 [Node.js LTS](https://nodejs.org)
- 想帶著目前資料走：另外複製 `data/happy.db` 到筆電同一位置（setup 之後、dev 之前）
- 若之後有 GitHub 私有 repo，`git clone` 後一樣 `npm run setup`

### 搬去另一台電腦繼續開發（要帶 git 歷史）

```bash
npm run pack:dev                # 產生 ../happy_house-dev-YYYYMMDD/（含 git bundle、目前資料庫、.env.local、README.txt）
```

新電腦照資料夾內 `README.txt`：`git clone happy_house.bundle happy_house` → 放回資料庫與 `.env.local` → `npm install` → `npm run db:migrate` → `npm run dev`。

## 功能

| 角色 | 功能 |
|---|---|
| 訓練家 | 首頁（餘額、QR、週／月門檻進度條、待審申報、本月屬性）、明細（賽季切換）、獎勵目錄（可兌換／還差）、任務申報、修改密碼 |
| 店員 | 櫃台（掃 QR／搜尋 → 玩家卡 → 綁定、快捷記點、週期上限覆寫、沖銷、兌換）、賽事（批次記錄、補登、移除）、申報審核 |
| 管理者 | 任務／賽事類型／獎勵與分級目錄、使用者（角色、修正編號、重設密碼）、申報開關、當月屬性、賽季結算、操作紀錄 |

點數帳本只新增不修改；錯誤以沖銷修正。門檻任務（本週 2 場／3 勝、本月 6 場／10 勝／3 種賽事）由系統在賽事記錄後自動結算，不再達標時自動撤銷。

## 介面

同一個網址依螢幕寬度自動切換：手機（<1024px）頂欄 + 底部導覽單欄；電腦（≥1024px）左側導覽欄 + 寬內容區。可「加到主畫面」當 PWA 使用。

## 指令

| 指令 | 說明 |
|---|---|
| `npm run setup [-- --demo]` | 新電腦一鍵安裝 |
| `npm run pack` | 打包成 zip 搬到另一台電腦 |
| `npm run dev` | 自簽 HTTPS 開發伺服器（區網可連，啟動前印出網址） |
| `npm run dev:http` | 純 HTTP，只給本機瀏覽器（手機相機不可用） |
| `npm run build` / `npm start` | 正式建置與啟動 |
| `npm run db:migrate` | 套用 `drizzle/` 內的 migration（建表 / 更新表） |
| `npm run db:generate` | 改了 `src/db/schema.ts` 後產生新的 migration 檔 |
| `npm run db:seed` | 匯入目錄與管理者（不覆蓋既有資料） |
| `npm run demo:reset` | 重置為 demo 狀態 |
| `npm run db:studio` | 開啟 Drizzle Studio 看資料 |
| `npm run typecheck` | TypeScript 檢查 |
| `npm test [-- 關鍵字]` | 業務邏輯測試，每個測試檔用全新資料庫（`data/test.db`） |

## 上線（Vercel + Turso 免費層）

程式碼不需要改動，只有連線字串不同。

1. 建立 Turso 資料庫
   ```bash
   npm i -g @tursodatabase/cli   # 或見 https://docs.turso.tech
   turso auth login
   turso db create happy-house --location nrt    # 東京，離台灣最近
   turso db show happy-house --url               # libsql://happy-house-xxx.turso.io
   turso db tokens create happy-house            # DATABASE_AUTH_TOKEN
   ```
2. 在本機用這組連線建表並匯入目錄（**不要** `--demo`）
   ```bash
   DATABASE_URL=libsql://... DATABASE_AUTH_TOKEN=... npm run db:migrate
   DATABASE_URL=libsql://... DATABASE_AUTH_TOKEN=... SEED_ADMIN_EMAIL=店長信箱 SEED_ADMIN_PASSWORD=強密碼 SEED_ADMIN_TRAINER_NO=tw00000000 npm run db:seed
   ```
   PowerShell 寫法：`$env:DATABASE_URL="libsql://..."; $env:DATABASE_AUTH_TOKEN="..."; npm run db:migrate`
3. 部署到 Vercel：把專案推到 GitHub 後在 Vercel 匯入，或 `npx vercel`。環境變數設 `DATABASE_URL`、`DATABASE_AUTH_TOKEN`。
4. 上線後管理者登入 → 管理 → 使用者，把店員帳號角色設為「店員」；總覽與設定決定是否開放申報。

之後若改了 schema：本機 `npm run db:generate` → commit → 對 Turso 執行 `npm run db:migrate` → 部署。

## 專案結構

```
src/app/(auth)        登入 / 註冊
src/app/(app)         登入後的所有頁面（玩家）
src/app/(app)/(staff) 櫃台 / 賽事 / 審核（店員以上）
src/app/(app)/admin   管理後台（管理者）
src/lib               業務邏輯：ledger-write（記點 / 沖銷）、settlement（門檻結算）、tournaments、claims、rewards、admin
src/db                schema、連線、seed
drizzle/              migration
tests/                業務邏輯測試（直接呼叫 src/lib）
scripts/              setup / pack / test / icon
docs/                 DESIGN（設計）、DEMO（展示腳本）
```
