import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { scoreFromEvents } from "@/lib/padel";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

type EventRow = { id: number; type: string; team: string | null; value: string | null; undone: number };

function scores(events: EventRow[]) {
  let a = 0;
  let b = 0;
  for (const event of events) {
    if (event.type !== "point" || event.undone) continue;
    if (event.team === "a") a++;
    if (event.team === "b") b++;
  }
  return { a, b };
}

async function getMatch(id: string) {
  return db.prepare(`
    SELECT m.*, b.booking_date, b.start_time, b.end_time, c.name AS court_name, b.user_id AS booking_user_id
    FROM matches m JOIN bookings b ON b.id = m.booking_id
    JOIN courts c ON c.id = b.court_id WHERE m.id = ?
  `).get(id) as any;
}

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const match = await getMatch(id);
  if (!match) return NextResponse.json({ error: "Match tidak ditemukan." }, { status: 404 });
  const user = await getCurrentUser();
  const events = db.prepare("SELECT * FROM match_events WHERE match_id = ? ORDER BY id").all(id) as EventRow[];
  const names = { a: match.team_a || "Tim A", b: match.team_b || "Tim B" };
  for (const event of events) {
    if (event.type === "rename" && event.team && event.value) names[event.team as "a" | "b"] = event.value;
    if (event.type === "swap") { const temp = names.a; names.a = names.b; names.b = temp; }
  }
  const point = scores(events);
  const canEdit = !!user && (
    user.id === match.host_id ||
    user.id === match.booking_user_id ||
    ["owner", "manager", "cashier"].includes(user.role)
  );
  return NextResponse.json({
    match: {
      id: match.id,
      partyCode: match.party_code,
      status: match.status,
      format: match.format,
      court: match.court_name,
      date: match.booking_date,
      start: match.start_time,
      end: match.end_time,
      teams: [names.a, names.b],
      score: [point.a, point.b],
      padel: scoreFromEvents(events.map((event) => ({ team: event.team, undone: event.undone }))),
      events: events.map((e) => ({ id: e.id, type: e.type, team: e.team, value: e.value, undone: !!e.undone })),
    },
    canEdit,
  });
}

export async function POST(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const match = await getMatch(id);
  if (!match) return NextResponse.json({ error: "Match tidak ditemukan." }, { status: 404 });
  const canEdit = user.id === match.host_id || ["owner", "manager", "cashier"].includes(user.role);
  if (!canEdit) return NextResponse.json({ error: "Hanya host yang dapat mengubah skor." }, { status: 403 });

  const body = await request.json();
  const action = String(body.action || "");
  const insert = db.prepare("INSERT INTO match_events (match_id, type, team, value) VALUES (?, ?, ?, ?)");

  if (action === "point" && ["a", "b"].includes(body.team)) {
    if (match.status === "selesai") return NextResponse.json({ error: "Match sudah dikunci." }, { status: 400 });
    if (match.status === "belum_mulai") db.prepare("UPDATE matches SET status='berlangsung' WHERE id=?").run(id);
    insert.run(id, "point", body.team, null);
  } else if (action === "undo") {
    db.prepare("UPDATE match_events SET undone=1 WHERE id=(SELECT MAX(id) FROM match_events WHERE match_id=? AND type='point' AND undone=0)").run(id);
  } else if (action === "redo") {
    db.prepare("UPDATE match_events SET undone=0 WHERE id=(SELECT MIN(id) FROM match_events WHERE match_id=? AND type='point' AND undone=1)").run(id);
  } else if (action === "swap") {
    insert.run(id, "swap", null, null);
  } else if (action === "rename" && ["a", "b"].includes(body.team) && String(body.value || "").trim()) {
    insert.run(id, "rename", body.team, String(body.value).trim().slice(0, 60));
  } else if (action === "pause" || action === "resume") {
    db.prepare("UPDATE matches SET status = ? WHERE id = ?").run(action === "pause" ? "jeda" : "berlangsung", id);
  } else if (action === "finish") {
    const events = db.prepare("SELECT * FROM match_events WHERE match_id = ?").all(id) as EventRow[];
    const point = scores(events);
    db.prepare("UPDATE matches SET status='selesai', score_a=?, score_b=?, finished_at=datetime('now') WHERE id=?").run(point.a, point.b, id);
  } else {
    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  }
  db.prepare("INSERT INTO audit_logs (actor_id, action, entity, entity_id, detail) VALUES (?, 'SCORE_UPDATED', 'match', ?, ?)")
    .run(user.id, String(id), action);
  return NextResponse.json({ ok: true });
}
