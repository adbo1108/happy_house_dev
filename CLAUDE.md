# CLAUDE.md — 快樂小屋 HP 存摺

寶可夢卡牌店「快樂小屋」的集點系統：把實體 HP 存摺手冊（`reference/manuel.pdf`）數位化。
玩家看點數／進度／兌換目錄，店員櫃台掃 QR 記點與兌換、賽事批次記錄、審核申報，管理者維護規則與獎勵。
使用者是店家與玩家，介面與文件一律**繁體中文**。

## 先讀
- `docs/DESIGN.md` — 設計定稿（需求訪談結論、規則、資料模型、頁面地圖、§11 踩過的坑）
- `docs/DEMO.md` — 到店 demo 腳本
- `README.md` — 安裝、指令、搬遷、部署

## 技術棧
Next.js 15（App Router、Server Actions、TypeScript）・Drizzle ORM・SQLite via `@libsql/client`
（本機 `file:./data/happy.db`，上線 Turso 同一驅動）・Tailwind v4・自製 cookie session + argon2id・PWA。
不用 Docker、不用第三方 Auth。

## 常用指令
| 指令 | 用途 |
|---|---|
| `npm run dev` | 自簽 HTTPS 開發伺服器，`-H 0.0.0.0`，區網手機可連（掃 QR 需要 https） |
| `npm test [-- 關鍵字]` | 業務邏輯測試；**每個測試檔重灌一次** `data/test.db`，直接呼叫 `src/lib` |
| `npm run typecheck` | `tsc --noEmit`，改完程式必跑 |
| `npm run db:generate` / `db:migrate` | 改 `src/db/schema.ts` 後產生 migration（進版控）並套用；不要用 `db:push` |
| `npm run demo:reset` | 清空並重灌 demo 資料 |
| `npm run pack` / `pack:dev` | 打包搬到別台電腦（demo 用 / 開發用含 git 歷史） |

## 程式結構
- `src/lib/*` — 所有業務邏輯，全部 `import "server-only"`。核心：`ledger-write`（記點、沖銷、綁定）、`settlement`（門檻自動結算）、`tournaments`、`claims`、`rewards`、`admin`
- `src/app/(auth)` 登入註冊；`(app)` 玩家頁；`(app)/(staff)` 櫃台／賽事／審核（店員以上）；`(app)/admin` 後台（管理者）
- 角色守衛在各 route group 的 `layout.tsx`（`requireRole`），Server Action 內再 `requireRole` 一次
- 頁面都做兩種版面：手機（<1024px 頂欄＋底部導覽）、桌機（側欄）

## 不可破壞的規則
- **帳本 `ledger_entries` 只 INSERT**，錯誤用沖銷（反向異動指向原筆）；任何功能都不得 UPDATE/DELETE 帳本列
- 未綁定（`users.is_bound = false`）的帳號不能累點、不能兌換、不能申報
- 週期上限由 `recordMission` 把關，超限需 `overrideReason`；核准申報也走 `recordMission`
- 門檻任務由 `settleUser` 雙向冪等結算（達標發、不達標撤銷、再達標再發）；每人每規則每週期只有一筆有效獎勵由程式保證，**不設唯一索引**
- 門檻任務在後台只能改名稱／HP／門檻數字／啟用，週期與規則鎖定

## 踩過的坑（別再踩）
- libsql **交易內**用 select 子查詢欄位判斷「是否已被沖銷」會得到 null → 一律用 `WHERE NOT EXISTS`
- `src/lib` 有 `server-only`，在 Next 之外執行（seed、測試、腳本）要 `node --conditions=react-server --import tsx`
- dev 模式不註冊 service worker（會餵舊 chunk 造成崩潰）；正式 SW 為網路優先
- git/zip 不含空目錄：`data/.gitkeep` + setup 與 `db/index.ts` 都會 `mkdir`
- `drizzle-kit push` 需要互動終端機；用 generate + migrate
- 跑 `next build` 前先停 dev server（共用 `.next`）
- 搜尋 HTML 輸出時注意 React SSR 會在文字與變數間插 `<!-- -->`，連續字串比對會假陰性

## 工作慣例
- 每個里程碑／功能一個 commit，訊息用繁體中文、條列做了什麼與為什麼；commit 訊息不加任何署名或 attribution
- 改完先 `npm run typecheck` 與 `npm test`，再用 curl 對 dev server 做頁面冒煙，最後 commit
- 新功能的業務邏輯放 `src/lib`，並在 `tests/` 加案例
- 文件與實作要同步：改規則時更新 `docs/DESIGN.md`
- 不使用寶可夢官方圖像；店家 logo 在 `public/images/`（來自手冊 PDF，以 SMask 抽出的透明背景版）

## 帳號（demo 資料）
管理者 `admin@happyhouse.local` / `admin1234`；店員 `staff@happyhouse.local` / `demo1234`；
訓練家 `tw48375877`（小智）等，密碼 `demo1234`。訓練家編號格式：2 碼地區碼 + 8 碼數字，存小寫。
