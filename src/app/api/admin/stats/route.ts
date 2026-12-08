import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { releaseExpiredHolds } from "@/lib/booking";
import db from "@/lib/db";
import { todayWIB } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  releaseExpiredHolds();
  const today = todayWIB();
  const revenue = db.prepare("SELECT COALESCE(SUM(total),0) AS v FROM bookings WHERE status IN ('paid','completed')").get() as { v: number };
  const todayRevenue = db.prepare("SELECT COALESCE(SUM(total),0) AS v FROM bookings WHERE booking_date = ? AND status IN ('paid','completed')").get(today) as { v: number };
  const totalBookings = (db.prepare("SELECT COUNT(*) AS n FROM bookings").get() as { n: number }).n;
  const todayBookings = (db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE booking_date = ?").get(today) as { n: number }).n;
  const cancelRate = db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE status = 'cancelled'").get() as { n: number };
  const courts = db.prepare("SELECT COUNT(*) AS n FROM courts WHERE active = 1").get() as { n: number };
  const courtStatus = db.prepare(`
    SELECT c.id, c.name, c.surface,
      b.code AS booking_code, b.customer_name, b.start_time, b.end_time, b.checked_in_at
    FROM courts c
    LEFT JOIN bookings b ON b.id = (
      SELECT b2.id FROM bookings b2
      WHERE b2.court_id = c.id AND b2.booking_date = ? AND b2.status = 'checked_in'
      ORDER BY b2.checked_in_at DESC LIMIT 1
    )
    WHERE c.active = 1
    ORDER BY c.id
  `).all(today);
  const monthly = db.prepare(`
    SELECT substr(booking_date,1,7) AS month, SUM(total) AS revenue, COUNT(*) AS bookings
    FROM bookings WHERE status IN ('paid','completed') GROUP BY month ORDER BY month DESC LIMIT 6
  `).all();
  const byCourt = db.prepare(`
    SELECT c.name, SUM(b.total) AS revenue, COUNT(*) AS bookings FROM bookings b
    JOIN courts c ON c.id=b.court_id WHERE b.status IN ('paid','completed') GROUP BY c.id ORDER BY revenue DESC
  `).all();
  const byChannel = db.prepare(`
    SELECT channel, SUM(total) AS revenue, COUNT(*) AS bookings FROM bookings
    WHERE status IN ('paid','completed') GROUP BY channel
  `).all();
  const recent = db.prepare(`
    SELECT b.code, b.customer_name, b.total, b.status, b.channel, b.booking_date, c.name AS court_name
    FROM bookings b JOIN courts c ON c.id=b.court_id ORDER BY b.id DESC LIMIT 6
  `).all();

  return NextResponse.json({
    revenue: revenue.v,
    todayRevenue: todayRevenue.v,
    totalBookings,
    todayBookings,
    cancellationRate: totalBookings ? Math.round((cancelRate.n / totalBookings) * 100) : 0,
    occupancy: Math.min(100, Math.round((todayBookings / (courts.n * 16)) * 100)),
    courtStatus,
    monthly,
    byCourt,
    byChannel,
    recent,
  });
}
