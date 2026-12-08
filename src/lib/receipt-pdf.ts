import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { ReceiptData } from "@/lib/receipt";

const money = (value: number) => `Rp ${Math.round(value).toLocaleString("id-ID")}`;

export async function buildReceiptPdf(data: ReceiptData, origin: string) {
  const qr = await QRCode.toDataURL(`${origin}${data.ticketUrl}`, {
    errorCorrectionLevel: "Q",
    margin: 4,
    width: 400,
    color: { dark: "#0B1F3A", light: "#FFFFFF" },
  });

  const doc = new jsPDF({ unit: "mm", format: [80, 200] });
  const width = 80;
  let y = 12;
  const center = (text: string, size = 10, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.text(text, width / 2, y, { align: "center" });
    y += size * 0.45;
  };
  const line = (label: string, value: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(label, 8, y);
    doc.text(value, width - 8, y, { align: "right" });
    y += 5;
  };
  const rule = () => { doc.setDrawColor(210); doc.line(8, y, width - 8, y); y += 4; };

  center(data.organizer, 14, true);
  center(data.event, 9);
  y += 2;
  center("E-TICKET / RECEIPT", 10, true);
  y += 3;
  rule();
  line("Transaction", data.transactionId);
  line("Ticket", data.ticketId);
  line("Pembeli", data.buyer);
  line("Tanggal", data.eventDate);
  line("Jam", data.eventTime);
  line("Lokasi", data.location);
  rule();
  line(`${data.ticketType} x${data.quantity}`, money(data.unitPrice));
  line("Subtotal", money(data.subtotal));
  if (data.fee) line("Biaya", money(data.fee));
  if (data.discount) line("Diskon", `-${money(data.discount)}`);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("TOTAL", 8, y);
  doc.text(money(data.total), width - 8, y, { align: "right" });
  y += 6;
  rule();
  line("Metode", data.paymentMethod);
  line("Status", data.status);
  line("Waktu transaksi", data.transactionAt);
  y += 2;
  center("QR Code tiket", 8);
  doc.addImage(qr, "PNG", width / 2 - 22, y, 44, 44);
  y += 48;
  center("Tunjukkan QR ini ke panitia saat check-in.", 7.5);
  center("Terima kasih telah membeli tiket kami.", 7.5);

  return Buffer.from(doc.output("arraybuffer"));
}
