import type { Metadata } from "next";
import { listAudit } from "@/lib/admin";
import { fmtDateTime } from "@/lib/period";

export const metadata: Metadata = { title: "操作紀錄" };

const ACTION_LABEL: Record<string, string> = {
  "mission.create": "新增任務",
  "mission.update": "修改任務",
  "tournament_type.create": "新增賽事類型",
  "tournament_type.update": "修改賽事類型",
  "reward_tier.create": "新增分級",
  "reward_tier.update": "修改分級",
  "reward.create": "新增獎勵",
  "reward.update": "修改獎勵",
  "user.update": "修改使用者",
  "user.reset_password": "重設密碼",
  "user.bind": "綁定訓練家",
  "settings.update": "修改設定",
  "season.rename": "賽季改名",
  "season.close": "結算賽季",
};

export default async function AdminAuditPage() {
  const rows = await listAudit();
  return (
    <section className="surface overflow-hidden">
      <div className="px-5 py-4">
        <h2 className="font-bold">操作紀錄（最近 {rows.length} 筆）</h2>
        <p className="text-muted text-xs">管理與櫃台的設定變更。點數異動本身在各玩家的明細中，且不可修改。</p>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-stone-50 text-left text-xs dark:bg-stone-900">
          <tr>
            <th className="px-5 py-2 font-semibold">時間</th>
            <th className="px-2 py-2 font-semibold">操作者</th>
            <th className="px-2 py-2 font-semibold">動作</th>
            <th className="hidden px-2 py-2 font-semibold md:table-cell">內容</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-(--border)">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="text-muted px-5 py-2 text-xs tabular-nums whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
              <td className="px-2 py-2 text-xs">{r.actorName ?? "系統"}</td>
              <td className="px-2 py-2 text-xs">
                {ACTION_LABEL[r.action] ?? r.action}
                {r.target && <span className="text-muted ml-1 font-mono text-[11px]">{r.target}</span>}
              </td>
              <td className="text-muted hidden px-2 py-2 font-mono text-[11px] break-all md:table-cell">{r.detail}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="text-muted px-5 py-6 text-center text-sm">
                尚無紀錄
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
