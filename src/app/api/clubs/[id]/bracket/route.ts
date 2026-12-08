import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function parseList(value: unknown) {
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function listBrackets(clubId: string) {
  const rows = db.prepare("SELECT * FROM club_brackets WHERE club_id = ? ORDER BY id DESC").all(clubId) as any[];
  return rows.map((row) => ({ ...row, teams: parseList(row.teams), rounds: parseList(row.rounds) }));
}

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  return NextResponse.json({ brackets: listBrackets(id) });
}

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const club = db.prepare("SELECT id FROM clubs WHERE id = ? AND active = 1").get(id);
  if (!club) return NextResponse.json({ error: "Club tidak ditemukan." }, { status: 404 });
  const membership = db.prepare("SELECT role FROM club_members WHERE club_id = ? AND user_id = ?").get(id, user.id) as { role: string } | undefined;
  if (membership?.role !== "admin_club" && !["owner", "manager"].includes(user.role)) {
    return NextResponse.json({ error: "Hanya pengurus club yang dapat membuat bagan." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const format = body.format === "double" ? "double" : "single";
  const perTeam = format === "double" ? 2 : 1;
  const ids: number[] = Array.isArray(body.members) ? body.members.map((value: any) => Number(value)) : [];
  if (ids.length < 2 * perTeam || ids.length % perTeam !== 0) {
    return NextResponse.json({ error: `Pilih kelipatan ${perTeam * 2} pemain untuk bagan ${format}.` }, { status: 400 });
  }
  const teamCount = ids.length / perTeam;
  if (!Number.isInteger(Math.log2(teamCount)) || teamCount > 16) {
    return NextResponse.json({ error: "Jumlah tim harus 2, 4, 8, atau 16 untuk sistem knockout." }, { status: 400 });
  }
  const players = db.prepare(`
    SELECT u.id, u.name FROM users u JOIN club_members cm ON cm.user_id = u.id
    WHERE cm.club_id = ? AND u.id IN (${ids.map(() => "?").join(",")})
  `).all(id, ...ids) as { id: number; name: string }[];
  if (players.length !== ids.length) return NextResponse.json({ error: "Sebagian pemain bukan anggota club." }, { status: 400 });
  const byId = new Map(players.map((p) => [p.id, p.name]));

  const teams = Array.from({ length: teamCount }, (_, index) => {
    const group = ids.slice(index * perTeam, (index + 1) * perTeam);
    return { id: index + 1, players: group.map((memberId) => ({ id: memberId, name: byId.get(memberId) || `Pemain ${memberId}` })) };
  });
  const rounds: { a: number; b: number; winner: number | null }[][] = [];
  let current = teams.map((team) => team.id);
  while (current.length > 1) {
    const matches = [];
    for (let i = 0; i < current.length; i += 2) matches.push({ a: current[i], b: current[i + 1], winner: null });
    rounds.push(matches);
    current = matches.map(() => 0);
  }
  const name = String(body.name || "").trim() || `Bagan ${format === "double" ? "Double" : "Single"}`;
  const result = db.prepare("INSERT INTO club_brackets (club_id, name, format, teams, rounds, created_by) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, name, format, JSON.stringify(teams), JSON.stringify(rounds), user.id);
  return NextResponse.json({ ok: true, bracket: { id: Number(result.lastInsertRowid), name, format, teams, rounds } }, { status: 201 });
}
