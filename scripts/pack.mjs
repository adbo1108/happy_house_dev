// 打包搬到另一台電腦。兩種模式：
//
//   npm run pack          demo 用：zip，只含 git 追蹤的原始碼（無歷史、無資料庫）
//                         → ../happy_house-YYYYMMDD.zip
//                         新電腦：解壓 → npm run setup -- --demo → npm run dev
//
//   npm run pack:dev      繼續開發用：資料夾（Windows 另附同名 .zip），內含
//                           - git bundle（完整歷史）
//                           - 目前資料庫 data/happy.db、.env.local
//                           - Claude Code 的對話紀錄（~/.claude/projects/<本專案>）、技能（~/.claude/skills）、專案權限設定
//                           - README.txt 還原步驟
//                         → ../happy_house-dev-YYYYMMDD/
import { execSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sh = (cmd) => execSync(cmd, { cwd: root, encoding: "utf8" });
const dev = process.argv.includes("--dev");

const d = new Date();
const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

const dirty = sh("git status --porcelain").trim();
if (dirty) {
  console.warn("⚠ 有尚未 commit 的變更，不會被包進 git bundle / zip：\n" + dirty + "\n  先 commit 再 pack，或確認這些不需要帶走。\n");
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

// 1. git 歷史
sh(`git bundle create "${join(out, "happy_house.bundle")}" --all`);
const head = sh("git log --oneline -1").trim();
const count = sh("git rev-list --count HEAD").trim();
const branch = sh("git branch --show-current").trim() || "master";

// 2. 資料庫與環境設定
const extras = [];
for (const f of ["data/happy.db", ".env.local"]) {
  if (existsSync(join(root, f))) {
    copyFileSync(join(root, f), join(out, f.replace("/", "__")));
    extras.push(f);
  }
}

// 3. Claude Code：對話紀錄、技能、專案權限
//    ~/.claude/projects/ 下的資料夾名稱由專案路徑轉成（非英數字一律變 -），例如
//    C:\Users\User\Desktop\happy_house → c--Users-User-Desktop-happy-house
const claudeHome = join(homedir(), ".claude");
const claudeOut = join(out, "claude");
const claude = { session: null, sessions: 0, skills: [], projectSettings: false };
const projectsDir = join(claudeHome, "projects");
if (existsSync(projectsDir)) {
  const slug = root.replace(/[^A-Za-z0-9]/g, "-").toLowerCase();
  const hit = readdirSync(projectsDir).find((n) => n.toLowerCase() === slug);
  if (hit) {
    const src = join(projectsDir, hit);
    cpSync(src, join(claudeOut, "projects", hit), { recursive: true });
    claude.session = hit;
    claude.sessions = readdirSync(src).filter((n) => n.endsWith(".jsonl")).length;
  }
}
// 技能：只帶真正的技能資料夾（含 SKILL.md），略過 .trash、synced 等機器專屬目錄
const skillsDir = join(claudeHome, "skills");
if (existsSync(skillsDir)) {
  for (const name of readdirSync(skillsDir)) {
    if (existsSync(join(skillsDir, name, "SKILL.md"))) {
      cpSync(join(skillsDir, name), join(claudeOut, "skills", name), { recursive: true });
      claude.skills.push(name);
    }
  }
}
if (existsSync(join(root, ".claude", "settings.local.json"))) {
  mkdirSync(claudeOut, { recursive: true });
  copyFileSync(join(root, ".claude", "settings.local.json"), join(claudeOut, "project-settings.local.json"));
  claude.projectSettings = true;
}

// 4. 步驟說明
writeFileSync(
  join(out, "README.txt"),
  `快樂小屋 HP 存摺 — 開發環境搬遷（${stamp}）
================================================

內容
  happy_house.bundle          git 完整歷史（${count} 個 commit，最新：${head}）
${extras.map((f) => `  ${f.replace("/", "__").padEnd(27)} 原路徑 ${f}`).join("\n")}
  claude/projects/${claude.session ?? "（無）"}
                              Claude Code 對話紀錄（${claude.sessions} 個 session）
  claude/skills/              Claude Code 技能（${claude.skills.join("、") || "無"}）
  claude/project-settings.local.json
                              專案的 Claude Code 權限設定${claude.projectSettings ? "" : "（無）"}
  README.txt                  本說明

新電腦需要
  - Node.js 20 以上（https://nodejs.org，選 LTS）
  - Git（https://git-scm.com）
  - Claude Code：npm install -g @anthropic-ai/claude-code，然後執行 claude 登入一次

A. 專案（在你想放專案的資料夾開終端機）
  1. git clone happy_house.bundle happy_house
  2. cd happy_house
  3. 把本資料夾的 data__happy.db 複製成  data/happy.db
     把本資料夾的 .env.local     複製成  .env.local
     （沒有這兩個也能跑：改執行 npm run setup -- --demo 會重建）
  4. npm install
  5. npm run db:migrate
  6. npm run dev
     第一次會下載 mkcert 並安裝憑證（需要網路一次）；Windows 防火牆跳出時按「允許」

B. Claude Code 接續同一段對話
  1. 在專案目錄執行一次 claude，隨便說一句後離開
     → 這會在 ~/.claude/projects/ 建立對應這個專案路徑的資料夾（Windows 的 ~ 是 C:\\Users\\<帳號>）
  2. 把本資料夾 claude/projects/${claude.session ?? "<名稱>"}/ 裡的「所有內容」
     複製到 新電腦 ~/.claude/projects/<步驟 1 建立的資料夾>/ 裡
     （專案放在相同路徑、相同 Windows 帳號時，資料夾名稱會一模一樣，整個覆蓋即可）
  3. 把 claude/skills/ 裡的資料夾複製到 ~/.claude/skills/（grill-me 等技能）
  4. 選用：把 claude/project-settings.local.json 複製成 專案/.claude/settings.local.json
  5. 在專案目錄執行 claude --resume，選最近的 session，就能接著聊

  注意：對話紀錄是打包當下的快照，之後在舊電腦的對話不會自動同步。
  沒有對話紀錄也沒關係：專案根目錄的 CLAUDE.md 會讓新 session 立刻了解專案脈絡與慣例。

之後就跟原本一樣：
  npm run dev / npm test / npm run demo:reset / git commit …

把開發成果搬回來
  在新電腦：git bundle create back.bundle --all
  在舊電腦：git pull back.bundle ${branch}
`,
  "utf8",
);

console.log(`✓ 已打包：${out}`);
console.log(`  happy_house.bundle（${count} 個 commit）${extras.length ? "、" + extras.join("、") : ""}`);
console.log(
  `  Claude Code：${claude.session ? `${claude.sessions} 個 session 紀錄` : "找不到本專案的對話紀錄"}；技能 ${claude.skills.length} 個；專案權限設定${claude.projectSettings ? "有" : "無"}`,
);

// Windows 順手壓成 zip（PowerShell 內建）；失敗就只留資料夾
if (process.platform === "win32") {
  try {
    execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${out}\\*' -DestinationPath '${out}.zip' -Force"`, { stdio: "ignore" });
    console.log(`  以及 ${basename(out)}.zip`);
  } catch {
    /* 沒壓成功就用資料夾 */
  }
}
console.log("\n新電腦上的步驟見資料夾內 README.txt");
