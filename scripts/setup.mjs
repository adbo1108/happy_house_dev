// 一鍵安裝：在新電腦（例如 demo 筆電）解壓後執行
//
//   npm run setup            安裝 + 建表 + 匯入目錄與管理者
//   npm run setup -- --demo  同上，再加入 demo 訓練家與紀錄
//
// 純 Node，跨 Windows / macOS，需要 Node 20+。
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const demo = process.argv.includes("--demo");
const run = (cmd) => {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { cwd: root, stdio: "inherit" });
};
const step = (msg) => console.log(`\n━━ ${msg}`);

// 1. Node 版本
const major = Number(process.versions.node.split(".")[0]);
if (major < 20) {
  console.error(`需要 Node.js 20 以上，目前是 ${process.versions.node}。請到 https://nodejs.org 安裝 LTS 版。`);
  process.exit(1);
}
step(`Node ${process.versions.node} ✓`);

// 2. 套件
step("安裝套件");
run("npm install --no-audit --no-fund");

// 3. 環境變數
step("環境變數");
const envLocal = join(root, ".env.local");
if (existsSync(envLocal)) {
  console.log(".env.local 已存在，保留");
} else {
  copyFileSync(join(root, ".env.example"), envLocal);
  console.log("已從 .env.example 建立 .env.local");
}

// 4. icon、資料庫
step("PWA icon");
run("node scripts/gen-icons.mjs");

step("建立資料表");
mkdirSync(join(root, "data"), { recursive: true }); // zip / clone 不會帶空目錄，SQLite 無法在不存在的目錄建檔
run("npx drizzle-kit migrate");

step(demo ? "匯入目錄 + demo 資料" : "匯入目錄與管理者");
run(demo ? "node --conditions=react-server --import tsx src/db/seed.ts --demo --reset" : "node --conditions=react-server --import tsx src/db/seed.ts");

// 5. 完成
console.log(`
━━ 完成！

啟動：  npm run dev
登入：  admin@happyhouse.local / admin1234（管理者）${demo ? "\n        staff@happyhouse.local / demo1234（店員）\n        tw48375877 / demo1234（訓練家 小智）" : ""}

第一次 npm run dev 會下載 mkcert 並安裝本機憑證（需要網路一次，Windows 可能跳出權限視窗，按「是」）。
之後就算沒網路也能在店裡跑。
`);
