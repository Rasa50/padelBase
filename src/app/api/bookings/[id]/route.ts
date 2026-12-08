import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { releaseExpiredHolds } from "@/lib/booking";
import db, { getLatestPolicies, makeCode, simulateNotification, writeAudit, type BookingRow } from "@/lib/db";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id) as BookingRow | undefined;
  if (!booking) return NextResponse.json({ error: "Booking tidak ditemukan." }, { status: 404 });

  const isAdmin = ["owner", "manager", "cashier", "super_admin"].includes(user.role);
  if (!isAdmin && booking.user_id !== user.id) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const action = String(body.action || "pay");

    if (action === "cancel") {
      db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(booking.id);
      simulateNotification(booking.user_id, booking.id, "email", `Booking ${booking.code} dibatalkan.`);
      writeAudit(user.id, "BOOKING_CANCELLED", "booking", booking.code, String(body.reason || "Dibatalkan pengguna"));
      return NextResponse.json({ ok: true, message: "Booking dibatalkan, slot kembali tersedia." });
    }

    if (action === "pay") {
      if (booking.status !== "pending_payment") {
        return NextResponse.json({ error: "Booking ini sudah tidak menunggu pembayaran." }, { status: 400 });
      }
      const result = String(body.result || "success");
      if (result === "expired") {
        db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(booking.id);
        return NextResponse.json({ ok: false, error: "Pembayaran kedaluwarsa. Slot telah dilepas." }, { status: 410 });
      }
      if (result === "failed") {
        return NextResponse.json({ ok: false, error: "Pembayaran gagal. Silakan coba lagi." }, { status: 402 });
      }

      releaseExpiredHolds();
      const stillThere = db.prepare("SELECT status FROM bookings WHERE id = ?").get(booking.id) as { status: string } | undefined;
      if (!stillThere || stillThere.status === "cancelled") {
        return NextResponse.json({ error: "Slot sudah dilepas karena timeout." }, { status: 410 });
      }

      const method = String(body.method || booking.payment_method || "qris");
      const reference = `MOCK-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      db.prepare(
        "INSERT INTO payments (booking_id, method, amount, status, reference) VALUES (?, ?, ?, 'success', ?)"
      ).run(booking.id, method, booking.total, reference);
      db.prepare("UPDATE bookings SET status = 'paid', payment_method = ? WHERE id = ?").run(method, booking.id);

      if (booking.promo_code) {
        db.prepare("UPDATE promos SET used = used + 1 WHERE code = ?").run(booking.promo_code);
      }
      if (booking.user_id) {
        db.prepare("UPDATE users SET points = points + ? WHERE id = ?").run(
          Math.floor(booking.total / 1000),
          booking.user_id
        );
      }

      const partyCode = makeCode("P");
      const matchResult = db
        .prepare(
          `INSERT INTO matches (booking_id, host_id, party_code, team_a, team_b) VALUES (?, ?, ?, ?, ?)`
        )
        .run(booking.id, booking.user_id, partyCode, "Tim A", "Tim B");
      const policy = getLatestPolicies();
      const validMinutes = Number(policy.data.party?.codeValidMinutes ?? 20);
      db.prepare(
        "INSERT INTO parties (match_id, code, expires_at) VALUES (?, ?, datetime('now', '+' || ? || ' minutes'))"
      ).run(Number(matchResult.lastInsertRowid), partyCode, validMinutes);

      simulateNotification(booking.user_id, booking.id, "email", `Pembayaran ${booking.code} berhasil. E-voucher siap di app.`);
      if (user.wa_enabled) {
        simulateNotification(booking.user_id, booking.id, "whatsapp", `Booking ${booking.code} dikonfirmasi. Sampai jumpa di lapangan!`);
      }
      writeAudit(user.id, "PAYMENT_SUCCEEDED", "booking", booking.code, `Metode ${method}, ref ${reference}`);

      return NextResponse.json({ ok: true, code: booking.code, partyCode, matchId: Number(matchResult.lastInsertRowid), reference });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Gagal memproses permintaan." }, { status: 500 });
  }
}
