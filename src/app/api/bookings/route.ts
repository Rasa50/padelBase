import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { applyPromo, buildSlots, dateOptions, durationOptions, hasBookingOverlap, priceForBooking, releaseExpiredHolds } from "@/lib/booking";
import db, { getLatestPolicies, makeCode, simulateNotification, writeAudit } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  try {
    releaseExpiredHolds();
    const body = await request.json();
    const date = String(body.date || "");
    const time = String(body.time || "");
    const courtId = Number(body.courtId);
    const duration = Number(body.duration);
    const promoCode = body.promoCode ? String(body.promoCode).toUpperCase() : undefined;

    if (!dateOptions().includes(date)) return NextResponse.json({ error: "Tanggal tidak tersedia." }, { status: 400 });
    if (!durationOptions().includes(duration)) return NextResponse.json({ error: "Durasi tidak tersedia." }, { status: 400 });
    const [h, m] = time.split(":").map(Number);
    const endMinutes = h * 60 + m + Math.round(duration * 60);
    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
    if (hasBookingOverlap(date, courtId, time, endTime)) {
      return NextResponse.json({ error: `Jam ${time}–${endTime} bertabrakan dengan booking lain di lapangan ini.` }, { status: 409 });
    }
    const slot = buildSlots(date, duration, courtId).find((s) => s.time === time);
    if (!slot || slot.status !== "tersedia") {
      return NextResponse.json({ error: "Slot ini sudah tidak tersedia." }, { status: 409 });
    }

    const subtotal = priceForBooking(date, time, duration);
    const { discount } = applyPromo(promoCode, subtotal, date);
    const total = subtotal - discount;
    const policy = getLatestPolicies();

    const code = makeCode("PD");
    const result = db
      .prepare(`
        INSERT INTO bookings (code, user_id, court_id, booking_date, start_time, end_time, duration,
          customer_name, customer_phone, channel, status, subtotal, discount, total, payment_method,
          promo_code, policy_version, created_by, ticket_token)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'online', 'pending_payment', ?, ?, ?, 'qris', ?, ?, ?, LOWER(HEX(RANDOMBLOB(16))))
      `)
      .run(
        code,
        user.id,
        courtId,
        date,
        time,
        endTime,
        duration,
        user.name,
        user.phone,
        subtotal,
        discount,
        total,
        promoCode || null,
        policy.version,
        user.id
      );

    const bookingId = Number(result.lastInsertRowid);
    simulateNotification(user.id, bookingId, "email", `Booking ${code} dibuat. Selesaikan pembayaran dalam ${policy.data.payment?.slotLockMinutes ?? 15} menit.`);
    writeAudit(user.id, "BOOKING_CREATED", "booking", code, `Slot ${date} ${time}, total ${total}`);

    return NextResponse.json({ id: bookingId, code, total, subtotal, discount, expiresInMinutes: policy.data.payment?.slotLockMinutes ?? 15 }, { status: 201 });
  } catch (error: any) {
    if (String(error?.message).includes("UNIQUE")) {
      return NextResponse.json({ error: "Slot ini baru saja diambil orang lain." }, { status: 409 });
    }
    return NextResponse.json({ error: "Gagal membuat booking." }, { status: 500 });
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  releaseExpiredHolds();
  const rows = db
    .prepare(
      `SELECT b.*, c.name AS court_name FROM bookings b JOIN courts c ON c.id = b.court_id
       WHERE b.user_id = ? ORDER BY b.booking_date DESC, b.start_time DESC LIMIT 50`
    )
    .all(user.id);
  return NextResponse.json({ bookings: rows });
}
