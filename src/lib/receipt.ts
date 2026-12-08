import db, { type BookingRow } from "@/lib/db";

export type ReceiptData = {
  transactionId: string;
  ticketId: string;
  organizer: string;
  event: string;
  eventDate: string;
  eventTime: string;
  location: string;
  buyer: string;
  ticketType: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  fee: number;
  discount: number;
  total: number;
  paymentMethod: string;
  status: string;
  paidAt: string;
  transactionAt: string;
  token: string;
  ticketUrl: string;
};

export function getReceipt(bookingId: number, userId: number, isStaff: boolean): ReceiptData | null {
  const booking = db.prepare(`
    SELECT b.*, c.name AS court_name, u.name AS buyer_name
    FROM bookings b
    LEFT JOIN courts c ON c.id = b.court_id
    LEFT JOIN users u ON u.id = b.user_id
    WHERE b.id = ?
  `).get(bookingId) as (BookingRow & { court_name: string | null; buyer_name: string | null }) | undefined;
  if (!booking) return null;
  if (!isStaff && booking.user_id !== userId) return null;
  if (!["paid", "checked_in", "completed"].includes(booking.status)) return null;
  if (!booking.ticket_token) return null;

  const subtotal = Number(booking.subtotal || 0);
  const discount = Number(booking.discount || 0);
  const quantity = Number(booking.duration || 1);
  return {
    transactionId: booking.code,
    ticketId: `EVT-${booking.ticket_token.slice(0, 8).toUpperCase()}`,
    organizer: "PadelBase",
    event: `Padel · ${booking.court_name || "Court"}`,
    eventDate: booking.booking_date,
    eventTime: `${booking.start_time} – ${booking.end_time}`,
    location: `PadelBase, ${booking.court_name || "Court"}`,
    buyer: booking.customer_name || booking.buyer_name || "Pemain",
    ticketType: booking.channel === "offline" ? "Tiket Offline" : "Tiket Online",
    quantity,
    unitPrice: Math.round(subtotal / quantity),
    subtotal,
    fee: 0,
    discount,
    total: Number(booking.total || subtotal - discount),
    paymentMethod: String(booking.payment_method || "QRIS").toUpperCase(),
    status: booking.status === "checked_in" ? "PAID · CHECKED IN" : "PAID",
    paidAt: String(booking.created_at),
    transactionAt: String(booking.created_at),
    token: booking.ticket_token,
    ticketUrl: `/ticket/${booking.ticket_token}`,
  };
}
