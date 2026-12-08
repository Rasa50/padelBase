export const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

export const dateLong = (value: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(`${value}T12:00:00+07:00`)
  );

export const dateShort = (value: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short" }).format(new Date(`${value}T12:00:00+07:00`));

export const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function todayWIB() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function nowWIB() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("hour")}:${get("minute")}`;
}

export function addDays(dateStr: string, days: number) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function dateTimeWIB(value?: string | null) {
  if (!value) return "-";
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const zoned = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(normalized) ? normalized : `${normalized}Z`;
  const date = new Date(zoned);
  if (Number.isNaN(date.getTime())) return value;
  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `${formatted} WIB`;
}

export function isWeekend(dateStr: string) {
  const day = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

export function timeToMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export const statusLabel: Record<string, string> = {
  pending_payment: "Menunggu Bayar",
  paid: "Lunas",
  confirmed: "Terkonfirmasi",
  completed: "Selesai",
  cancelled: "Dibatalkan",
  checked_in: "Check-in",
};

export const statusColor: Record<string, string> = {
  pending_payment: "bg-warning/15 text-[#8a5b00]",
  paid: "bg-success/15 text-[#0a7d5b]",
  confirmed: "bg-primary/10 text-primary",
  completed: "bg-slate/10 text-slate",
  cancelled: "bg-danger/10 text-danger",
  checked_in: "bg-primary/10 text-primary",
};

export const roleLabel: Record<string, string> = {
  user: "Pemain",
  cashier: "Kasir",
  manager: "Manager",
  super_admin: "Super Admin",
  owner: "Owner",
};

export function priceFor(date: string, time: string, rules: { day_type: string; start_time: string; end_time: string; price: number }[]) {
  const weekend = isWeekend(date);
  const minute = timeToMinutes(time);
  const match = rules.find(
    (r) =>
      (weekend ? r.day_type === "weekend" : r.day_type === "weekday") &&
      minute >= timeToMinutes(r.start_time) &&
      minute < timeToMinutes(r.end_time)
  );
  return match?.price ?? 150000;
}
