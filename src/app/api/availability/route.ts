import { NextResponse } from "next/server";
import { buildSlots, dateOptions, durationOptions, getDayInfo } from "@/lib/booking";
import db from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const dates = dateOptions();
  const date = dates.includes(searchParams.get("date") || "") ? searchParams.get("date")! : dates[0];
  const durations = durationOptions();
  const duration = durations.includes(Number(searchParams.get("duration")))
    ? Number(searchParams.get("duration"))
    : durations[0];
  const courts = db.prepare("SELECT id, name, description FROM courts WHERE active = 1 ORDER BY id").all() as { id: number; name: string; description: string | null }[];
  const requestedCourt = Number(searchParams.get("courtId"));
  const courtId = courts.some((court) => court.id === requestedCourt) ? requestedCourt : courts[0]?.id;
  const day = getDayInfo(date);

  return NextResponse.json({
    date,
    dates,
    duration,
    durations,
    courts,
    day: { name: day.dayName, weekend: day.weekend, schedule: day.schedule, closure: day.closure ?? null },
    slots: buildSlots(date, duration, courtId),
  });
}
