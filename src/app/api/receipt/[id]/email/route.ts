import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db, { simulateNotification } from "@/lib/db";
import { getReceipt, type ReceiptData } from "@/lib/receipt";
import { buildReceiptPdf } from "@/lib/receipt-pdf";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

const money = (value: number) => `Rp ${Math.round(value).toLocaleString("id-ID")}`;

function emailBody(data: ReceiptData, origin: string) {
  return [
    "Pembayaran berhasil!",
    "",
    `Terima kasih telah melakukan transaksi di ${data.organizer}.`,
    "",
    `Nomor Transaksi : ${data.transactionId}`,
    `Nomor Tiket     : ${data.ticketId}`,
    `Nama Pembeli    : ${data.buyer}`,
    `Tanggal Transaksi: ${data.transactionAt}`,
    "",
    "Detail Pembelian:",
    `${data.ticketType} (${data.quantity} x ${money(data.unitPrice)}) = ${money(data.subtotal)}`,
    `Subtotal        : ${money(data.subtotal)}`,
    `Biaya tambahan  : ${money(data.fee)}`,
    `Diskon          : ${money(data.discount)}`,
    `Total           : ${money(data.total)}`,
    `Metode Pembayaran: ${data.paymentMethod}`,
    `Status Pembayaran: ${data.status}`,
    "",
    `Event     : ${data.event}`,
    `Tanggal   : ${data.eventDate}`,
    `Waktu     : ${data.eventTime}`,
    `Lokasi    : ${data.location}`,
    "",
    `Tunjukkan QR Code pada e-ticket saat check-in: ${origin}${data.ticketUrl}`,
    `Lihat e-ticket: ${origin}${data.ticketUrl}`,
    "",
    "Simpan email ini sebagai bukti pembayaran.",
    "Informasi kontak penyelenggara: info@padelbase.id",
  ].join("\n");
}

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Masuk terlebih dahulu." }, { status: 401 });
  const isStaff = ["owner", "manager", "cashier", "super_admin"].includes(user.role);
  if (!isStaff) return NextResponse.json({ error: "Kirim struk hanya untuk admin." }, { status: 403 });
  const receipt = getReceipt(Number(id), user.id, isStaff);
  if (!receipt) return NextResponse.json({ error: "Struk tidak tersedia untuk transaksi ini." }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });
  }
  const origin = new URL(request.url).origin;
  const subject = `E-Ticket & Payment Receipt - ${receipt.event} - ${receipt.transactionId}`;
  const text = emailBody(receipt, origin);
  const attachPdf = body.attachPdf !== false;
  const pdfName = `E-Ticket-${receipt.ticketId}.pdf`;
  const pdfData = attachPdf ? (await buildReceiptPdf(receipt, origin)).toString("base64") : null;

  const result = db.prepare(`
    INSERT INTO receipt_emails (booking_id, email, subject, body, pdf_data, pdf_name)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(Number(id), email, subject, text, pdfData, attachPdf ? pdfName : null);
  simulateNotification(user.id, Number(id), "email", `${subject}\n${text}`);

  return NextResponse.json({ ok: true, id: Number(result.lastInsertRowid), subject, attachment: attachPdf ? pdfName : null }, { status: 201 });
}
