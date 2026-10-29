// 打包搬到另一台電腦。兩種模式：
//
//   npm run pack          demo 用：zip，只含 git 追蹤的原始碼（無歷史、無資料庫）
//                         → ../happy_house-YYYYMMDD.zip
//                         新電腦：解壓 → npm run setup -- --demo → npm run dev
//
//   npm run pack:dev      繼續開發用：資料夾，含 git bundle（完整歷史）、目前資料庫、.env.local、步驟說明
//                         → ../happy_house-dev-YYYYMMDD/（Windows 另附同名 .zip）
//                         新電腦：照資料夾內 README.txt
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sh = (cmd) => execSync(cmd, { cwd: root, encoding: "utf8" });
const dev = process.argv.includes("--dev");

const d = new Date();
const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

const dirty = sh("git status --porcelain").trim();
if (dirty) {
  console.warn("⚠ 有尚未 commit 的變更，不會被包進去：\n" + dirty + "\n  先 commit 再 pack，或確認這些不需要帶走。\n");
}

if (!dev) {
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
  process.exit(0);
}

// ---------- 開發用 ----------
const out = resolve(root, "..", `happy_house-dev-${stamp}`);
mkdirSync(out, { recursive: true });

sh(`git bundle create "${join(out, "happy_house.bundle")}" --all`);
const head = sh("git log --oneline -1").trim();
const count = sh("git rev-list --count HEAD").trim();
const branch = sh("git branch --show-current").trim() || "master";

const extras = [];
for (const f of ["data/happy.db", ".env.local"]) {
  if (existsSync(join(root, f))) {
    copyFileSync(join(root, f), join(out, f.replace("/", "__")));
    extras.push(f);
  }
}

writeFileSync(
  join(out, "README.txt"),
  `快樂小屋 HP 存摺 — 開發環境搬遷（${stamp}）
================================================

內容
  happy_house.bundle   git 完整歷史（${count} 個 commit，最新：${head}）
${extras.map((f) => `  ${f.replace("/", "__").padEnd(20)} 原路徑 ${f}`).join("\n")}

新電腦需要
  - Node.js 20 以上（https://nodejs.org，選 LTS）
  - Git（https://git-scm.com）

步驟（在你想放專案的資料夾開終端機）
  1. git clone happy_house.bundle happy_house
  2. cd happy_house
  3. 把本資料夾的 data__happy.db 複製成  data/happy.db
     把本資料夾的 .env.local     複製成  .env.local
     （沒有這兩個也能跑：改執行 npm run setup -- --demo 會重建）
  4. npm install
  5. npm run db:migrate
  6. npm run dev
     第一次會下載 mkcert 並安裝憑證（需要網路一次）；Windows 防火牆跳出時按「允許」

之後就跟原本一樣：
  npm run dev / npm test / npm run demo:reset / git commit …

把開發成果搬回來
  在新電腦：git bundle create back.bundle --all
  在舊電腦：git pull back.bundle ${branch}
`,
  "utf8",
);

console.log(`✓ 已打包：${out}`);
console.log(`  happy_house.bundle（${count} 個 commit）${extras.length ? "、" + extras.join("、") : ""}、README.txt`);

// Windows 順手壓成 zip（PowerShell 內建）；失敗就只留資料夾
if (process.platform === "win32") {
  try {
    execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${out}\\*' -DestinationPath '${out}.zip' -Force"`, { stdio: "ignore" });
    console.log(`  以及 ${out}.zip`);
  } catch {
    /* 沒壓成功就用資料夾 */
  }
}
console.log("\n新電腦上的步驟見資料夾內 README.txt");
