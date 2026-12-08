import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDayInfo, hasBookingOverlap, priceForBooking } from "@/lib/booking";
import db, { getLatestPolicies, makeCode, simulateNotification, writeAudit } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier", "super_admin"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");
  const status = searchParams.get("status");
  let sql = `SELECT b.*, c.name AS court_name, u.name AS user_name FROM bookings b
             JOIN courts c ON c.id = b.court_id LEFT JOIN users u ON u.id = b.user_id WHERE 1=1`;
  const args: any[] = [];
  if (date) { sql += " AND b.booking_date = ?"; args.push(date); }
  if (status) { sql += " AND b.status = ?"; args.push(status); }
  sql += " ORDER BY b.booking_date DESC, b.start_time DESC LIMIT 100";
  return NextResponse.json({ bookings: db.prepare(sql).all(...args) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier", "super_admin"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  try {
    const body = await request.json();
    const date = String(body.date || "");
    const time = String(body.time || "");
    const courtId = Number(body.courtId);
    const duration = Number(body.duration || 1);
    const name = String(body.customerName || "").trim();
    const phone = String(body.customerPhone || "").trim();
    const method = String(body.method || "cash");
    const paid = body.paid !== false;
    const checkIn = body.checkIn === true;

    if (!name || !date || !time || !courtId) {
      return NextResponse.json({ error: "Lengkapi tanggal, jam, lapangan, dan nama pelanggan." }, { status: 400 });
    }
    if (checkIn && !paid) {
      return NextResponse.json({ error: "Check-in hanya untuk transaksi yang sudah lunas." }, { status: 400 });
    }
    const day = getDayInfo(date);
    if (!day.schedule) {
      return NextResponse.json({ error: "Venue tutup pada tanggal ini." }, { status: 409 });
    }
    if (day.closure) {
      return NextResponse.json({ error: `Venue ditutup: ${day.closure.reason}.` }, { status: 409 });
    }
    const policy = getLatestPolicies();
    const [h, m] = time.split(":").map(Number);
    const endMinutes = h * 60 + m + Math.round(duration * 60);
    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
    if (hasBookingOverlap(date, courtId, time, endTime)) {
      return NextResponse.json({ error: `Jam ${time}–${endTime} bertabrakan dengan booking lain di lapangan ini.` }, { status: 409 });
    }
    const subtotal = priceForBooking(date, time, duration);
    const discount = Number(body.discount || 0);
    const total = subtotal - discount;
    const code = makeCode("OF");
    const status = checkIn ? "checked_in" : paid ? "paid" : "pending_payment";
    const checkedInAt = checkIn ? new Date().toISOString().slice(0, 19).replace("T", " ") : null;

    const result = db.prepare(`
      INSERT INTO bookings (code, court_id, booking_date, start_time, end_time, duration, customer_name,
        customer_phone, channel, status, subtotal, discount, total, payment_method, policy_version, notes, created_by, ticket_token, checked_in_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'offline', ?, ?, ?, ?, ?, ?, ?, ?, LOWER(HEX(RANDOMBLOB(16))), ?)
    `).run(
      code, courtId, date, time, endTime, duration, name, phone || null,
      status, subtotal, discount, total, method,
      policy.version, body.notes || null, user.id, checkedInAt
    );
    const bookingId = Number(result.lastInsertRowid);
    if (paid) {
      db.prepare("INSERT INTO payments (booking_id, method, amount, status, reference) VALUES (?, ?, ?, 'success', ?)")
        .run(bookingId, method, total, `OFF-${Date.now()}`);
    }
    simulateNotification(null, bookingId, "whatsapp", `Booking offline ${code} atas nama ${name} dibuat${checkIn ? " dan check-in" : ""}.`);
    writeAudit(user.id, "OFFLINE_BOOKING_CREATED", "booking", code, `${date} ${time}, ${method}${checkIn ? ", check-in" : ""}`);
    return NextResponse.json({ ok: true, id: bookingId, code, total, status }, { status: 201 });
  } catch (error: any) {
    if (String(error?.message).includes("UNIQUE")) {
      return NextResponse.json({ error: "Slot sudah terisi." }, { status: 409 });
    }
    return NextResponse.json({ error: "Gagal menyimpan transaksi." }, { status: 500 });
  }
}
