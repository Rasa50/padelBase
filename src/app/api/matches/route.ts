import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db, { makeCode, type BookingRow } from "@/lib/db";
import { scoreFromEvents } from "@/lib/padel";

export const runtime = "nodejs";

const attempts = new Map<string, { count: number; reset: number }>();

function liveScore(matchId: number) {
  const events = db.prepare("SELECT team, undone FROM match_events WHERE match_id = ? AND type = 'point'").all(matchId) as { team: string | null; undone: number }[];
  let a = 0;
  let b = 0;
  for (const event of events) {
    if (event.undone) continue;
    if (event.team === "a") a++;
    if (event.team === "b") b++;
  }
  return [a, b];
}

function livePadel(matchId: number) {
  const events = db.prepare("SELECT team, undone FROM match_events WHERE match_id = ? AND type = 'point'").all(matchId) as { team: string | null; undone: number }[];
  return scoreFromEvents(events);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const now = Date.now();
    const entry = attempts.get(ip);
    if (entry && entry.reset > now && entry.count >= 10) {
      return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi nanti." }, { status: 429 });
    }
    const party = db.prepare(`
      SELECT p.*, m.id AS match_id, m.party_code, m.status, m.score_a, m.score_b, m.team_a, m.team_b, m.format,
        b.booking_date, b.start_time, b.end_time, c.name AS court_name
      FROM parties p JOIN matches m ON m.id=p.match_id
      JOIN bookings b ON b.id=m.booking_id JOIN courts c ON c.id=b.court_id
      WHERE p.code = ?
    `).get(code.toUpperCase()) as any;
    if (!party) {
      attempts.set(ip, { count: (entry?.count ?? 0) + 1, reset: now + 60000 });
      return NextResponse.json({ error: "Kode party tidak ditemukan." }, { status: 404 });
    }
    if (!party.active || new Date(party.expires_at.replace(" ", "T") + "Z") < new Date()) {
      return NextResponse.json({ error: "Kode sudah kedaluwarsa. Minta kode baru dari host." }, { status: 410 });
    }
    return NextResponse.json({
      party: {
        code: party.code,
        status: party.status,
        teams: [party.team_a, party.team_b],
        score: liveScore(party.match_id),
        padel: livePadel(party.match_id),
        court: party.court_name,
        date: party.booking_date,
        start: party.start_time,
        end: party.end_time,
        format: party.format,
      },
    });
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const matches = db.prepare(`
    SELECT m.*, b.booking_date, b.start_time, c.name AS court_name FROM matches m
    JOIN bookings b ON b.id=m.booking_id JOIN courts c ON c.id=b.court_id
    WHERE m.host_id = ? OR m.booking_id IN (SELECT id FROM bookings WHERE user_id = ?)
    ORDER BY m.id DESC LIMIT 50
  `).all(user.id, user.id) as any[];
  return NextResponse.json({ matches: matches.map((match) => ({ ...match, score_a: liveScore(match.id)[0], score_b: liveScore(match.id)[1] })) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(Number(body.bookingId)) as BookingRow | undefined;
  if (!booking) return NextResponse.json({ error: "Booking tidak ditemukan." }, { status: 404 });
  if (booking.user_id !== user.id && !["owner", "manager", "cashier"].includes(user.role)) {
    return NextResponse.json({ error: "Hanya host booking yang dapat membuat match." }, { status: 403 });
  }
  const code = makeCode("P");
  const result = db.prepare(`
    INSERT INTO matches (booking_id, host_id, party_code, format, team_a, team_b) VALUES (?, ?, ?, ?, ?, ?)
  `).run(booking.id, user.id, code, body.format || "best_of_3", body.teamA || "Tim A", body.teamB || "Tim B");
  const policy = db.prepare("SELECT data FROM policies ORDER BY version DESC LIMIT 1").get() as { data: string };
  const valid = Number(JSON.parse(policy.data).party?.codeValidMinutes ?? 20);
  db.prepare("INSERT INTO parties (match_id, code, expires_at) VALUES (?, ?, datetime('now','+'||?||' minutes'))")
    .run(Number(result.lastInsertRowid), code, valid);
  return NextResponse.json({ ok: true, code, matchId: Number(result.lastInsertRowid) }, { status: 201 });
}
