// 打包成 zip 搬到另一台電腦：只含 git 追蹤的檔案（不含 node_modules、.env.local、資料庫、憑證）
//
//   npm run pack             → ../happy_house-YYYYMMDD.zip
//
// 到了新電腦：解壓 → npm run setup -- --demo → npm run dev
import { execSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sh = (cmd) => execSync(cmd, { cwd: root, encoding: "utf8" });

const dirty = sh("git status --porcelain").trim();
if (dirty) {
  console.warn("⚠ 有尚未 commit 的變更，不會被包進去：\n" + dirty + "\n  先 commit 再 pack，或確認這些不需要帶走。\n");
}

const d = new Date();
const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
const out = resolve(root, "..", `happy_house-${stamp}.zip`);

sh(`git archive --format=zip --prefix=happy_house/ -o "${out}" HEAD`);
console.log(`✓ 已打包：${out}`);
console.log(`
到新電腦後：
  1. 解壓縮，進入 happy_house 資料夾
  2. npm run setup -- --demo
  3. npm run dev

若要連同目前的資料一起帶走，另外複製 data/happy.db 到新電腦的同一位置（在 setup 之後、dev 之前）。
`);
