// 測試執行器：每個測試檔都用「全新 demo 資料庫」跑，彼此完全隔離
// （例如賽季結算測試會改變「目前賽季」，不能影響其他檔）
import { execSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...process.env, DATABASE_URL: "file:./data/test.db", DATABASE_AUTH_TOKEN: "" };
const run = (cmd, quiet = false) => execSync(cmd, { cwd: root, stdio: quiet ? "ignore" : "inherit", env });

const only = process.argv[2]; // npm test -- admin  → 只跑 admin.test.mts
const files = readdirSync(join(root, "tests"))
  .filter((f) => f.endsWith(".test.mts") && (!only || f.includes(only)))
  .sort();

console.log("━━ 建立測試資料表 data/test.db");
run("npx drizzle-kit migrate", true);

let failed = 0;
for (const f of files) {
  console.log(`\n━━ ${f}`);
  run("node --conditions=react-server --import tsx src/db/seed.ts --demo --reset", true);
  try {
    run(`node --conditions=react-server --import tsx tests/${f}`);
  } catch {
    failed++;
  }
}
console.log(failed ? `\n✗ ${failed} 個測試檔失敗` : `\n✓ 全部通過（${files.length} 個測試檔）`);
process.exit(failed ? 1 : 0);
