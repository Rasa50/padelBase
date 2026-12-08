import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db, { writeAudit } from "@/lib/db";
import { checkInTicket, readTicket } from "@/lib/ticket";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier", "super_admin"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const input = String(body.token || body.code || "").trim();
  let token = input.toLowerCase();

  if (!/^[0-9a-f]{32}$/.test(token)) {
    const booking = db
      .prepare("SELECT ticket_token FROM bookings WHERE UPPER(code) = UPPER(?)")
      .get(input) as { ticket_token: string | null } | undefined;
    if (!booking?.ticket_token) {
      return NextResponse.json({ ok: false, message: "Kode booking atau token tidak ditemukan." }, { status: 404 });
    }
    token = booking.ticket_token;
  }

  const result = checkInTicket(token);
  if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: 409 });
  const info = readTicket(token);
  const row = db.prepare("SELECT code FROM bookings WHERE ticket_token = ?").get(token) as { code: string } | undefined;
  writeAudit(user.id, "TICKET_CHECKED_IN", "booking", row?.code || "-", token);
  return NextResponse.json({ ok: true, ticket: info.ticket, checkedInAt: result.checkedInAt }, { status: 201 });
}
