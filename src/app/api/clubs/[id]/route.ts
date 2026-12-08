import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db, { makeCode } from "@/lib/db";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const club = db.prepare("SELECT id, invite_code FROM clubs WHERE id = ? AND active = 1").get(id) as any;
  if (!club) return NextResponse.json({ error: "Club tidak ditemukan." }, { status: 404 });
  const membership = db.prepare("SELECT role FROM club_members WHERE club_id = ? AND user_id = ?").get(id, user.id) as { role: string } | undefined;
  if (membership?.role !== "admin_club" && !["owner", "manager"].includes(user.role)) {
    return NextResponse.json({ error: "Hanya pengurus club yang dapat mengatur undangan." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  if (body.is_open !== undefined) {
    db.prepare("UPDATE clubs SET is_open = ? WHERE id = ?").run(body.is_open ? 1 : 0, id);
  }
  if (body.regenerate_invite) {
    db.prepare("UPDATE clubs SET invite_code = ?, invite_expires_at = datetime('now', '+10 minutes') WHERE id = ?").run(makeCode("CLB"), id);
  }
  const updated = db.prepare("SELECT invite_code, invite_expires_at, is_open FROM clubs WHERE id = ?").get(id) as any;
  return NextResponse.json({ ok: true, invite_code: updated.invite_code, invite_expires_at: updated.invite_expires_at, is_open: Boolean(updated.is_open) });
}
