import Link from "next/link";
import { redirect } from "next/navigation";
import { Radio, ArrowRight, Trophy } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { dateLong } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ScoreboardListPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const matches = db.prepare(`
    SELECT m.id, m.party_code, m.status, m.team_a, m.team_b,
      (SELECT COUNT(*) FROM match_events e WHERE e.match_id = m.id AND e.type = 'point' AND e.team = 'a' AND e.undone = 0) AS score_a,
      (SELECT COUNT(*) FROM match_events e WHERE e.match_id = m.id AND e.type = 'point' AND e.team = 'b' AND e.undone = 0) AS score_b,
      b.booking_date, b.start_time, c.name AS court_name
    FROM matches m JOIN bookings b ON b.id = m.booking_id
    JOIN courts c ON c.id = b.court_id
    WHERE m.host_id = ? OR m.booking_id IN (SELECT id FROM bookings WHERE user_id = ?)
    ORDER BY m.id DESC LIMIT 30
  `).all(user.id, user.id) as any[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-display text-2xl font-bold">Scoreboard</h2><p className="text-sm text-slate">Pemesan dan host match bisa menginput skor serta membagikan live score.</p></div>
        <Link href="/join" className="btn-outline !min-h-[44px] !text-sm"><Radio size={16} /> Join Party</Link>
      </div>
      {matches.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {matches.map((match) => (
            <div key={match.id} className="card flex flex-wrap items-center gap-4 p-6">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><Trophy size={22} /></div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold tabular">{match.score_a} – {match.score_b}</p>
                <p className="truncate text-sm text-slate">{match.team_a} vs {match.team_b}</p>
                <p className="text-xs text-slate">{dateLong(match.booking_date)} · {match.court_name} · {match.party_code}</p>
              </div>
              <Link href={`/app/scoreboard/${match.id}`} className="btn-primary !min-h-[48px] !text-sm">Buka <ArrowRight size={16} /></Link>
            </div>
          ))}
        </div>
      ) : (
        <div className="card p-12 text-center"><Trophy size={34} className="mx-auto text-slate" /><p className="mt-4 font-display text-lg font-bold">Belum ada match</p><p className="mt-1 text-sm text-slate">Match otomatis dibuat setelah booking lunas.</p></div>
      )}
    </div>
  );
}
