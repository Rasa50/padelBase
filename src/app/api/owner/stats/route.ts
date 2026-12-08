import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "owner") return NextResponse.json({ error: "Hanya Owner." }, { status: 403 });

  const revenue = (db.prepare("SELECT COALESCE(SUM(total),0) AS v FROM bookings WHERE status IN ('paid','completed')").get() as { v: number }).v;
  const expenses = (db.prepare("SELECT COALESCE(SUM(amount),0) AS v FROM expenses").get() as { v: number }).v;
  const totalBookings = (db.prepare("SELECT COUNT(*) AS n FROM bookings").get() as { n: number }).n;
  const customers = (db.prepare("SELECT COUNT(DISTINCT COALESCE(user_id, customer_phone)) AS n FROM bookings").get() as { n: number }).n;
  const repeat = (db.prepare("SELECT COUNT(*) AS n FROM (SELECT user_id FROM bookings WHERE user_id IS NOT NULL GROUP BY user_id HAVING COUNT(*) > 1)").get() as { n: number }).n;
  const points = (db.prepare("SELECT COALESCE(SUM(points),0) AS v FROM users WHERE role='user'").get() as { v: number }).v;
  const parties = (db.prepare("SELECT COUNT(*) AS n FROM parties").get() as { n: number }).n;
  const photobooths = (db.prepare("SELECT COUNT(*) AS n FROM photobooth_sessions").get() as { n: number }).n;

  const byHour = db.prepare(`
    SELECT CAST(substr(start_time,1,2) AS INTEGER) AS hour, COUNT(*) AS bookings, SUM(total) AS revenue
    FROM bookings WHERE status IN ('paid','completed') GROUP BY hour ORDER BY hour
  `).all();
  const byDay = db.prepare(`
    SELECT CAST(strftime('%w', booking_date) AS INTEGER) AS day, COUNT(*) AS bookings, SUM(total) AS revenue
    FROM bookings WHERE status IN ('paid','completed') GROUP BY day ORDER BY day
  `).all();
  const byCourt = db.prepare(`
    SELECT c.name, COUNT(*) AS bookings, SUM(b.total) AS revenue FROM bookings b
    JOIN courts c ON c.id=b.court_id WHERE b.status IN ('paid','completed') GROUP BY c.id ORDER BY revenue DESC
  `).all();

  const quiet = (byHour as { hour: number; bookings: number }[]).slice().sort((a, b) => a.bookings - b.bookings)[0];
  const insights: string[] = [];
  if (quiet) insights.push(`Jam ${String(quiet.hour).padStart(2, "0")}.00–${String(quiet.hour + 1).padStart(2, "0")}.00 memiliki ${quiet.bookings} booking. Pertimbangkan promo paket di jam tersebut.`);
  insights.push(`Laba kotor saat ini ${revenue - expenses >= 0 ? "positif" : "negatif"} (omzet dikurangi biaya operasional yang diinput).`);
  if (parties > 0) insights.push(`${parties} party dibuat dari booking; Activity berpotensi menambah promosi organik.`);
  insights.push("Perbarui harga jam sibuk jika okupansi melebihi 80% secara konsisten.");

  return NextResponse.json({
    revenue,
    expenses,
    profit: revenue - expenses,
    totalBookings,
    customers,
    repeatRate: customers ? Math.round((repeat / customers) * 100) : 0,
    arpu: customers ? Math.round(revenue / customers) : 0,
    points,
    parties,
    photobooths,
    byHour,
    byDay,
    byCourt,
    insights,
  });
}
