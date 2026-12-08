import { NextResponse } from "next/server";
import db from "@/lib/db";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const club = db.prepare("SELECT id, name FROM clubs WHERE id = ? AND active = 1").get(id) as any;
  if (!club) return NextResponse.json({ error: "Club tidak ditemukan." }, { status: 404 });
  const members = db.prepare(`
    SELECT u.id, u.name, cm.role, cm.wins, cm.matches,
      CASE WHEN cm.matches > 0 THEN ROUND(cm.wins * 100.0 / cm.matches) ELSE 0 END AS win_rate
    FROM club_members cm JOIN users u ON u.id = cm.user_id
    WHERE cm.club_id = ? ORDER BY cm.wins DESC, win_rate DESC, cm.matches DESC
  `).all(id);
  return NextResponse.json({ club, members });
}
