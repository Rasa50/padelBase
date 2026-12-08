import db from "@/lib/db";

export type TicketInfo = {
  id: number;
  code: string;
  token: string;
  name: string;
  type: string;
  event: string;
  status: "valid" | "used";
  checkedInAt: string | null;
};

type TicketRow = {
  id: number;
  code: string;
  ticket_token: string;
  customer_name: string;
  channel: string;
  booking_date: string;
  start_time: string;
  status: string;
  checked_in_at: string | null;
};

export function readTicket(token: string, expectedEvent?: string): { ticket: TicketInfo | null; message: string } {
  const clean = token.trim().toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(clean)) return { ticket: null, message: "Token tiket tidak valid." };
  const row = db.prepare("SELECT * FROM bookings WHERE ticket_token = ?").get(clean) as TicketRow | undefined;
  if (!row) return { ticket: null, message: "Tiket tidak ditemukan." };
  if (expectedEvent && expectedEvent.toUpperCase() !== row.code.toUpperCase()) {
    return { ticket: null, message: "Tiket tidak sesuai dengan event ini." };
  }
  if (row.status === "cancelled" || row.status === "pending_payment") {
    return { ticket: null, message: "Tiket sudah dibatalkan atau belum lunas." };
  }
  const ticket: TicketInfo = {
    id: row.id,
    code: row.code,
    token: row.ticket_token,
    name: row.customer_name,
    type: row.channel === "offline" ? "Tiket Offline" : "Tiket Online",
    event: `PadelBase · ${row.booking_date} ${row.start_time}`,
    status: row.status === "checked_in" ? "used" : "valid",
    checkedInAt: row.checked_in_at,
  };
  return { ticket, message: "" };
}

export function checkInTicket(token: string) {
  const clean = token.trim().toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(clean)) return { ok: false as const, message: "Token tiket tidak valid." };
  const result = db.prepare(`
    UPDATE bookings SET status = 'checked_in', checked_in_at = datetime('now')
    WHERE ticket_token = ? AND status IN ('paid', 'completed')
  `).run(clean);
  if (result.changes > 0) {
    const row = db.prepare("SELECT checked_in_at FROM bookings WHERE ticket_token = ?").get(clean) as { checked_in_at: string };
    return { ok: true as const, checkedInAt: row.checked_in_at };
  }
  const existing = db.prepare("SELECT status, checked_in_at FROM bookings WHERE ticket_token = ?").get(clean) as { status: string; checked_in_at: string | null } | undefined;
  if (!existing) return { ok: false as const, message: "Tiket tidak ditemukan." };
  if (existing.status === "checked_in") return { ok: false as const, message: "Tiket sudah pernah digunakan." };
  return { ok: false as const, message: "Tiket tidak valid untuk check-in." };
}
