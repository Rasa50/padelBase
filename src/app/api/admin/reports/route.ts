import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const bookings = db.prepare(`
    SELECT b.code, b.booking_date, b.start_time, b.customer_name, b.channel, b.status,
      b.total, b.payment_method, c.name AS court
    FROM bookings b JOIN courts c ON c.id = b.court_id ORDER BY b.booking_date DESC, b.id DESC
  `).all();
  const expenses = db.prepare("SELECT category, amount, note, expense_date FROM expenses ORDER BY expense_date DESC").all();
  const revenue = (db.prepare("SELECT COALESCE(SUM(total),0) AS v FROM bookings WHERE status IN ('paid','completed')").get() as { v: number }).v;
  const cost = (db.prepare("SELECT COALESCE(SUM(amount),0) AS v FROM expenses").get() as { v: number }).v;
  return NextResponse.json({ bookings, expenses, revenue, cost, profit: revenue - cost });
}
