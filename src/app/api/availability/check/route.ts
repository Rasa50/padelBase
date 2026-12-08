import { NextResponse } from "next/server";
import { checkSlotAvailability, dateOptions, durationOptions } from "@/lib/booking";
import db from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const dates = dateOptions();
  const date = dates.includes(searchParams.get("date") || "") ? searchParams.get("date")! : dates[0];
  const durations = durationOptions();
  const requestedDuration = Number(searchParams.get("duration"));
  const duration = durations.includes(requestedDuration) ? requestedDuration : durations[0];
  const courts = db.prepare("SELECT id FROM courts WHERE active = 1 ORDER BY id").all() as { id: number }[];
  const requestedCourt = Number(searchParams.get("courtId"));
  const courtId = courts.some((court) => court.id === requestedCourt) ? requestedCourt : courts[0]?.id ?? 0;
  const time = String(searchParams.get("time") || "");

  if (!time) return NextResponse.json({ error: "Jam belum dipilih." }, { status: 400 });
  return NextResponse.json({ date, courtId, duration, ...checkSlotAvailability(date, courtId, time, duration) });
}
