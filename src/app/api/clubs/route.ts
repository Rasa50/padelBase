import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db, { makeCode } from "@/lib/db";

export const runtime = "nodejs";

function listClubs(userId: number | null, role?: string) {
  const rows = db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM club_members cm WHERE cm.club_id=c.id) AS members,
      (SELECT cm.role FROM club_members cm WHERE cm.club_id=c.id AND cm.user_id=?) AS my_role
    FROM clubs c WHERE c.active=1 ORDER BY c.id
  `).all(userId ?? 0) as any[];
  return rows.map((row) => {
    const canManage = !!userId && (row.my_role === "admin_club" || ["owner", "manager"].includes(role || ""));
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      schedule: row.schedule,
      members: row.members,
      is_open: Boolean(row.is_open),
      my_role: row.my_role ?? null,
      can_manage: canManage,
      invite_code: canManage ? row.invite_code : null,
      invite_expires_at: canManage ? row.invite_expires_at : null,
    };
  });
}

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ clubs: listClubs(user?.id ?? null, user?.role) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const name = String(body.name || "").trim();
  if (name.length < 3) return NextResponse.json({ error: "Nama club minimal 3 karakter." }, { status: 400 });
  const inviteCode = makeCode("CLB");
  const result = db.prepare("INSERT INTO clubs (name, description, schedule, created_by, is_open, invite_code, invite_expires_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now', '+10 minutes'))")
    .run(name, body.description || null, body.schedule || null, user.id, body.is_open ? 1 : 0, inviteCode);
  const clubId = Number(result.lastInsertRowid);
  db.prepare("INSERT INTO club_members (club_id, user_id, role) VALUES (?, ?, 'admin_club')").run(clubId, user.id);
  return NextResponse.json({ ok: true, id: clubId, invite_code: inviteCode }, { status: 201 });
}
