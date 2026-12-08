import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Masuk terlebih dahulu." }, { status: 401 });

  const sessions = db.prepare(`
    SELECT s.id, s.layout, s.ratio, s.typography, s.shots, s.file, s.created_at,
      f.name AS frame_name, m.team_a, m.team_b, m.score_a, m.score_b
    FROM photobooth_sessions s
    LEFT JOIN frames f ON f.id = s.frame_id
    LEFT JOIN matches m ON m.id = s.match_id
    WHERE s.user_id = ?
    ORDER BY s.id DESC LIMIT 12
  `).all(user.id);

  return NextResponse.json({ sessions });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Masuk terlebih dahulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body.file !== "string" || !body.file.startsWith("data:image/") || body.file.length > 8_000_000) {
    return NextResponse.json({ error: "Gambar tidak valid." }, { status: 400 });
  }

  const matchId = Number(body.matchId) || null;
  if (matchId) {
    const match = db.prepare(`
      SELECT m.id FROM matches m
      WHERE m.id = ? AND (m.host_id = ? OR m.booking_id IN (SELECT id FROM bookings WHERE user_id = ?))
    `).get(matchId, user.id, user.id);
    if (!match) return NextResponse.json({ error: "Match tidak ditemukan." }, { status: 403 });
  }

  const frameId = Number(body.frameId) || null;
  if (frameId && !db.prepare("SELECT id FROM frames WHERE id = ? AND active = 1").get(frameId)) {
    return NextResponse.json({ error: "Frame tidak tersedia." }, { status: 400 });
  }

  const layout = ["strip", "collage", "single"].includes(body.layout) ? body.layout : "strip";
  const ratio = body.ratio === "story" ? "story" : "feed";
  const shots = Math.min(3, Math.max(1, Number(body.shots) || 1));
  const typography = body.typography === false ? 0 : 1;

  const result = db.prepare(`
    INSERT INTO photobooth_sessions (match_id, user_id, frame_id, layout, ratio, typography, shots, file)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(matchId, user.id, frameId, layout, ratio, typography, shots, body.file);

  return NextResponse.json({ ok: true, id: Number(result.lastInsertRowid) }, { status: 201 });
}
