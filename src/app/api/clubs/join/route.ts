import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Masuk terlebih dahulu untuk bergabung ke club." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const code = String(body.code || "").trim().toUpperCase();
  const clubId = Number(body.clubId) || null;

  let club: any;
  if (code) {
    club = db.prepare("SELECT id, name, invite_expires_at FROM clubs WHERE active = 1 AND UPPER(invite_code) = ?").get(code);
    if (!club) return NextResponse.json({ error: "Kode undangan club tidak ditemukan." }, { status: 404 });
    const expiresAt = club.invite_expires_at ? new Date(String(club.invite_expires_at).replace(" ", "T") + "Z").getTime() : 0;
    if (!expiresAt || expiresAt < Date.now()) {
      return NextResponse.json({ error: "Kode undangan sudah kedaluwarsa. Minta kode baru dari pengurus club." }, { status: 410 });
    }
  } else if (clubId) {
    club = db.prepare("SELECT id, name, is_open FROM clubs WHERE active = 1 AND id = ?").get(clubId);
    if (!club) return NextResponse.json({ error: "Club tidak ditemukan." }, { status: 404 });
    if (!club.is_open) return NextResponse.json({ error: "Club ini tertutup. Minta kode undangan dari pengurus." }, { status: 403 });
  } else {
    return NextResponse.json({ error: "Masukkan kode undangan atau pilih club terbuka." }, { status: 400 });
  }

  db.prepare("INSERT OR IGNORE INTO club_members (club_id, user_id, role) VALUES (?, ?, 'member')").run(club.id, user.id);
  return NextResponse.json({ ok: true, club: { id: club.id, name: club.name } }, { status: 201 });
}
