import db, { getLatestPolicies, type BookingRow } from "@/lib/db";
import { addDays, dayNames, isWeekend, minutesToTime, nowWIB, priceFor, todayWIB, timeToMinutes } from "@/lib/utils";

export interface Slot {
  time: string;
  status: "tersedia" | "terisi" | "ditahan" | "tutup" | "lewat";
  price: number;
}

export function releaseExpiredHolds() {
  const policy = getLatestPolicies();
  const lock = Number(policy.data.payment?.slotLockMinutes ?? 15);
  db.prepare(`
    DELETE FROM bookings
    WHERE status = 'pending_payment' AND channel = 'online'
      AND datetime(created_at, '+' || ? || ' minutes') < datetime('now')
  `).run(lock);
}

export function hasBookingOverlap(date: string, courtId: number, startTime: string, endTime: string) {
  releaseExpiredHolds();
  const row = db
    .prepare(
      `SELECT 1 FROM bookings
       WHERE booking_date = ? AND court_id = ? AND status != 'cancelled'
         AND start_time < ? AND end_time > ?
       LIMIT 1`
    )
    .get(date, courtId, endTime, startTime);
  return Boolean(row);
}

export function checkSlotAvailability(date: string, courtId: number, time: string, durationHours: number) {
  const slots = buildSlots(date, durationHours, courtId);
  const slot = slots.find((item) => item.time === time);
  const [hour, minute] = time.split(":").map(Number);
  const endMinutes = hour * 60 + minute + Math.round(durationHours * 60);
  const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
  const conflict = hasBookingOverlap(date, courtId, time, endTime);
  const status = slot?.status ?? "tutup";
  const available = status === "tersedia" && !conflict;
  return {
    available,
    status,
    startTime: time,
    endTime,
    reason: available
      ? null
      : status === "lewat"
        ? `Jam ${time} sudah lewat untuk hari ini.`
        : conflict
          ? `Jam ${time}–${endTime} bertabrakan dengan booking lain.`
          : `Slot ${time} tidak tersedia (${status}).`,
  };
}

export function getDayInfo(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  const schedule = db.prepare("SELECT * FROM venue_schedules WHERE day = ? AND active = 1").get(day) as
    | { open_time: string; close_time: string }
    | undefined;
  const closure = db
    .prepare("SELECT * FROM venue_closures WHERE start_date <= ? AND end_date >= ? LIMIT 1")
    .get(date, date) as { reason: string } | undefined;
  return { day, dayName: dayNames[day], weekend: isWeekend(date), schedule, closure };
}

export function buildSlots(date: string, durationHours: number, courtId?: number): Slot[] {
  releaseExpiredHolds();
  const { schedule, closure } = getDayInfo(date);
  if (!schedule || closure) return [];

  const rules = db.prepare("SELECT * FROM pricing_rules WHERE active = 1").all() as {
    day_type: string;
    start_time: string;
    end_time: string;
    price: number;
  }[];

  const courts = (courtId
    ? db.prepare("SELECT id FROM courts WHERE id = ? AND active = 1").all(courtId)
    : db.prepare("SELECT id FROM courts WHERE active = 1").all()) as { id: number }[];
  const courtIds = courts.map((c) => c.id);
  if (!courtIds.length) return [];

  const placeholders = courtIds.map(() => "?").join(",");
  const bookings = db
    .prepare(
      `SELECT court_id, start_time, end_time, status FROM bookings
       WHERE booking_date = ? AND court_id IN (${placeholders}) AND status NOT IN ('cancelled')`
    )
    .all(date, ...courtIds) as Pick<BookingRow, "court_id" | "start_time" | "end_time" | "status">[];

  const durationMinutes = Math.round(durationHours * 60);
  const open = timeToMinutes(schedule.open_time);
  const close = timeToMinutes(schedule.close_time);
  const isToday = date === todayWIB();
  const nowMinutes = timeToMinutes(nowWIB());
  const slots: Slot[] = [];

  for (let start = open; start + durationMinutes <= close; start += 30) {
    const time = minutesToTime(start);
    const end = start + durationMinutes;
    const overlapping = bookings.filter((b) => {
      const bStart = timeToMinutes(b.start_time);
      const bEnd = timeToMinutes(b.end_time);
      return start < bEnd && end > bStart;
    });
    let status: Slot["status"] = "tersedia";
    if (isToday && start <= nowMinutes) {
      status = "lewat";
    } else if (overlapping.length >= courtIds.length) {
      status = overlapping.some((b) => b.status === "pending_payment") ? "ditahan" : "terisi";
    } else if (overlapping.some((b) => b.status === "pending_payment")) {
      status = "ditahan";
    }
    slots.push({ time, status, price: priceFor(date, time, rules) });
  }
  return slots;
}

export function priceForBooking(date: string, time: string, durationHours: number) {
  const rules = db.prepare("SELECT * FROM pricing_rules WHERE active = 1").all() as {
    day_type: string;
    start_time: string;
    end_time: string;
    price: number;
  }[];
  const perHour = priceFor(date, time, rules);
  return Math.round(perHour * durationHours);
}

export function applyPromo(code: string | undefined, subtotal: number, date: string) {
  if (!code) return { discount: 0, promo: null as null | { code: string; label: string } };
  const promo = db
    .prepare(
      `SELECT * FROM promos WHERE code = ? AND active = 1 AND start_date <= ? AND end_date >= ? AND used < usage_limit`
    )
    .get(code.toUpperCase(), date, date) as
    | { code: string; label: string; type: string; value: number; min_amount: number }
    | undefined;
  if (!promo || subtotal < promo.min_amount) return { discount: 0, promo: null };
  const discount = promo.type === "percent" ? Math.round((subtotal * promo.value) / 100) : promo.value;
  return { discount: Math.min(discount, subtotal), promo: { code: promo.code, label: promo.label } };
}

export function dateOptions() {
  const policy = getLatestPolicies();
  const maxDays = Number(policy.data.booking?.maxDaysAhead ?? 30);
  const today = todayWIB();
  return Array.from({ length: maxDays + 1 }, (_, i) => addDays(today, i));
}

export function durationOptions() {
  const policy = getLatestPolicies();
  return (policy.data.booking?.durations ?? [1, 1.5, 2]) as number[];
}
