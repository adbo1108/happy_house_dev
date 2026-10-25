// 測試執行器：獨立資料庫 → 建表 → demo 資料 → 跑 tests/*.test.mts
import { execSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...process.env, DATABASE_URL: "file:./data/test.db", DATABASE_AUTH_TOKEN: "" };
const run = (cmd) => execSync(cmd, { cwd: root, stdio: "inherit", env });

console.log("━━ 準備測試資料庫 data/test.db");
run("npx drizzle-kit migrate");
run("node --conditions=react-server --import tsx src/db/seed.ts --demo --reset");

const files = readdirSync(join(root, "tests")).filter((f) => f.endsWith(".test.mts")).sort();
let failed = 0;
for (const f of files) {
  console.log(`\n━━ ${f}`);
  try {
    run(`node --conditions=react-server --import tsx tests/${f}`);
  } catch {
    failed++;
  }
}
console.log(failed ? `\n✗ ${failed} 個測試檔失敗` : `\n✓ 全部通過（${files.length} 個測試檔）`);
process.exit(failed ? 1 : 0);
