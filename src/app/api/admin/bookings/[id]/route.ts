import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db, { simulateNotification, writeAudit } from "@/lib/db";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier", "super_admin"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const { id } = await params;
  const body = await request.json();
  const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id) as any;
  if (!booking) return NextResponse.json({ error: "Tidak ditemukan." }, { status: 404 });
  if (body.action === "cancel") {
    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(id);
    simulateNotification(booking.user_id, booking.id, "email", `Booking ${booking.code} dibatalkan oleh admin.`);
    writeAudit(user.id, "BOOKING_CANCELLED_BY_ADMIN", "booking", booking.code, String(body.reason || "Dibatalkan admin"));
  }
  if (body.action === "status") {
    db.prepare("UPDATE bookings SET status = ? WHERE id = ?").run(body.status, id);
    writeAudit(user.id, "BOOKING_STATUS_CHANGED", "booking", booking.code, String(body.status));
  }
  return NextResponse.json({ ok: true });
}
