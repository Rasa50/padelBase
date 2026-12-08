import { NextResponse } from "next/server";
import db, { getLatestPolicies } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const courts = db.prepare("SELECT name, description, surface FROM courts WHERE active = 1 ORDER BY id").all();
  const schedule = db.prepare("SELECT day, open_time, close_time, active FROM venue_schedules ORDER BY CASE WHEN day=0 THEN 7 ELSE day END").all();
  const promos = db.prepare("SELECT code, label, type, value FROM promos WHERE active = 1 ORDER BY id LIMIT 4").all();
  const policies = getLatestPolicies();
  return NextResponse.json({
    courts,
    schedule,
    promos,
    policies: {
      reschedule: policies.data.reschedule,
      cancellation: policies.data.cancellation,
      payment: policies.data.payment,
      booking: policies.data.booking,
    },
  });
}
