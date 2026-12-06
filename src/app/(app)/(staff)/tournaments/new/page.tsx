import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { todayTaipei } from "@/lib/period";
import { getCurrentSeason } from "@/lib/seasons";
import { listActiveTournamentTypes, listBoundPlayers } from "@/lib/tournaments";
import { TournamentForm } from "./TournamentForm";

export const metadata: Metadata = { title: "新增賽事" };

export default async function NewTournamentPage() {
  const [types, players, season] = await Promise.all([listActiveTournamentTypes(), listBoundPlayers(), getCurrentSeason()]);

  return (
    <>
      <Link href="/tournaments" className="text-muted mb-3 inline-block text-sm hover:text-brand-600">
        ← 賽事列表
      </Link>
      <PageHeader title="新增賽事" description="建立後開放玩家自助報名；也可當場直接記好名單立即入帳" />
      <TournamentForm
        types={types.map((t) => ({ id: t.id, name: t.name, bonusHp: t.bonusHp }))}
        players={players}
        today={todayTaipei()}
        seasonStart={season.startsOn}
      />
    </>
  );
}
