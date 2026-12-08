import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db, { writeAudit } from "@/lib/db";

export const runtime = "nodejs";

const staffRoles = ["owner", "manager", "cashier", "super_admin"];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !staffRoles.includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const closures = db
    .prepare("SELECT * FROM venue_closures ORDER BY start_date ASC, id ASC")
    .all();
  return NextResponse.json({ closures });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !staffRoles.includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  try {
    const body = await request.json();
    const startDate = String(body.startDate || "").trim();
    const endDate = String(body.endDate || "").trim();
    const reason = String(body.reason || "").trim();

    if (!datePattern.test(startDate) || !datePattern.test(endDate)) {
      return NextResponse.json({ error: "Tanggal blok wajib diisi." }, { status: 400 });
    }
    if (endDate < startDate) {
      return NextResponse.json({ error: "Tanggal selesai tidak boleh sebelum tanggal mulai." }, { status: 400 });
    }
    if (!reason) {
      return NextResponse.json({ error: "Alasan blok jadwal wajib diisi." }, { status: 400 });
    }
    if (reason.length > 160) {
      return NextResponse.json({ error: "Alasan maksimal 160 karakter." }, { status: 400 });
    }

    const result = db
      .prepare("INSERT INTO venue_closures (start_date, end_date, reason) VALUES (?, ?, ?)")
      .run(startDate, endDate, reason);
    writeAudit(user.id, "CLOSURE_CREATED", "venue_closure", String(result.lastInsertRowid), `${startDate}–${endDate}: ${reason}`);
    return NextResponse.json({ ok: true, id: Number(result.lastInsertRowid) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan blok jadwal." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user || !staffRoles.includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "Blok jadwal tidak ditemukan." }, { status: 400 });
    db.prepare("DELETE FROM venue_closures WHERE id = ?").run(id);
    writeAudit(user.id, "CLOSURE_REMOVED", "venue_closure", String(id), "Blok jadwal dihapus");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus blok jadwal." }, { status: 500 });
  }
}
