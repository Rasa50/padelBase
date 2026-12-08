import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import Photobooth from "@/components/Photobooth";

export const dynamic = "force-dynamic";

export default async function PhotoboothPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const matches = db.prepare(`
    SELECT m.id, m.party_code, m.team_a, m.team_b,
      CASE WHEN m.status = 'selesai' AND (m.score_a > 0 OR m.score_b > 0) THEN m.score_a
        ELSE (SELECT COUNT(*) FROM match_events e WHERE e.match_id = m.id AND e.type = 'point' AND e.team = 'a' AND e.undone = 0) END AS score_a,
      CASE WHEN m.status = 'selesai' AND (m.score_a > 0 OR m.score_b > 0) THEN m.score_b
        ELSE (SELECT COUNT(*) FROM match_events e WHERE e.match_id = m.id AND e.type = 'point' AND e.team = 'b' AND e.undone = 0) END AS score_b,
      b.booking_date, c.name AS court_name
    FROM matches m JOIN bookings b ON b.id = m.booking_id
    JOIN courts c ON c.id = b.court_id
    WHERE m.host_id = ? OR m.booking_id IN (SELECT id FROM bookings WHERE user_id = ?)
    ORDER BY m.id DESC LIMIT 30
  `).all(user.id, user.id) as any[];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h2 className="font-display text-2xl font-bold">Photobooth</h2><p className="max-w-2xl text-sm text-slate">Ambil 1-3 foto berurutan dengan hitung mundur, lalu unduh atau bagikan strip hasilnya.</p></div>
      <Photobooth matches={matches} full />
    </div>
  );
}
