import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db, { writeAudit } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  return NextResponse.json({
    schedule: db.prepare("SELECT * FROM venue_schedules ORDER BY CASE WHEN day=0 THEN 7 ELSE day END").all(),
    closures: db.prepare("SELECT * FROM venue_closures ORDER BY start_date DESC").all(),
  });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "owner") return NextResponse.json({ error: "Hanya Owner." }, { status: 403 });
  try {
    const body = await request.json();
    const schedule = body.schedule as { day: number; open_time: string; close_time: string; active: boolean }[];
    if (!Array.isArray(schedule) || schedule.length !== 7) {
      return NextResponse.json({ error: "Jadwal 7 hari wajib diisi." }, { status: 400 });
    }
    const stmt = db.prepare("UPDATE venue_schedules SET open_time = ?, close_time = ?, active = ? WHERE day = ?");
    const transaction = db.transaction(() => {
      for (const day of schedule) stmt.run(day.open_time, day.close_time, day.active ? 1 : 0, day.day);
      if (body.closure?.startDate && body.closure?.endDate && body.closure?.reason) {
        db.prepare("INSERT INTO venue_closures (start_date, end_date, reason) VALUES (?, ?, ?)")
          .run(body.closure.startDate, body.closure.endDate, body.closure.reason);
      }
      writeAudit(user.id, "SCHEDULE_UPDATED", "venue_schedule", "1", "Jadwal operasional diperbarui");
    });
    transaction();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan jadwal." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "owner") return NextResponse.json({ error: "Hanya Owner." }, { status: 403 });
  const body = await request.json();
  db.prepare("DELETE FROM venue_closures WHERE id = ?").run(Number(body.id));
  writeAudit(user.id, "CLOSURE_REMOVED", "venue_closure", String(body.id), "Jadwal tutup dihapus");
  return NextResponse.json({ ok: true });
}
