"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Mail, Printer, Loader2, CheckCircle2, ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReceiptData } from "@/lib/receipt";

const money = (value: number) => `Rp ${Math.round(value).toLocaleString("id-ID")}`;

export default function ReceiptView({
  receipt,
  bookingId,
  defaultEmail,
  showActions = true,
  backHref = "/app/bookings",
  backLabel = "Riwayat Booking",
}: {
  receipt: ReceiptData;
  bookingId: number;
  defaultEmail: string;
  showActions?: boolean;
  backHref?: string;
  backLabel?: string;
}) {
  const [qr, setQr] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [attachPdf, setAttachPdf] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(`${window.location.origin}${receipt.ticketUrl}`, {
      errorCorrectionLevel: "Q", margin: 4, width: 560,
      color: { dark: "#0B1F3A", light: "#FFFFFF" },
    }).then((url) => { if (active) setQr(url); }).catch(() => {});
    return () => { active = false; };
  }, [receipt.ticketUrl]);

  async function sendEmail(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage("");
    try {
      const res = await fetch(`/api/receipt/${bookingId}/email`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, attachPdf }),
      });
      const json = await res.json();
      if (!res.ok) { setMessage(json.error || "Gagal mengirim email."); return; }
      setMessage(`Struk dikirim ke ${email}.`);
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={backHref} className="inline-flex items-center gap-1 text-xs font-bold text-primary"><ArrowLeft size={14} /> {backLabel}</Link>
          <h2 className="mt-2 font-display text-2xl font-bold">E-Ticket & Receipt</h2>
          <p className="text-sm text-slate">Bukti pembayaran dan tiket untuk transaksi {receipt.transactionId}.</p>
        </div>
        <span className="chip bg-success/15 text-[#0a7d5b]">{receipt.status}</span>
      </div>

      {showActions && (
        <div className="no-print flex flex-wrap items-center gap-3">
          <button onClick={() => window.print()} className="btn-primary !min-h-[52px] !text-sm"><Printer size={17} /> Print Receipt</button>
          <div className="text-xs text-slate">Gunakan print untuk mencetak struk.</div>
        </div>
      )}

      <div className="receipt-paper mx-auto w-full max-w-sm rounded-[24px] border border-mist bg-white p-6 shadow-lift sm:p-8">
        <div className="text-center">
          <p className="font-display text-2xl font-bold text-primary">{receipt.organizer}</p>
          <p className="text-xs font-bold uppercase tracking-widest text-slate">{receipt.event}</p>
          <p className="mt-4 font-display text-lg font-bold">E-TICKET / RECEIPT</p>
        </div>
        <div className="my-4 border-t border-dashed border-mist" />
        <div className="space-y-2 text-sm">
          <Row label="No. Transaksi" value={receipt.transactionId} />
          <Row label="No. Tiket" value={receipt.ticketId} />
          <Row label="Pembeli" value={receipt.buyer} />
          <Row label="Tanggal transaksi" value={receipt.transactionAt} />
        </div>
        <div className="my-4 border-t border-dashed border-mist" />
        <div className="space-y-2 text-sm">
          <p className="font-bold">{receipt.ticketType}</p>
          <Row label={`${receipt.quantity} x ${money(receipt.unitPrice)}`} value={money(receipt.subtotal)} />
          <Row label="Subtotal" value={money(receipt.subtotal)} />
          {receipt.fee > 0 && <Row label="Biaya tambahan" value={money(receipt.fee)} />}
          {receipt.discount > 0 && <Row label="Diskon" value={`-${money(receipt.discount)}`} />}
        </div>
        <div className="my-4 border-t border-dashed border-mist" />
        <div className="flex items-center justify-between font-display text-xl font-bold">
          <span>TOTAL</span><span>{money(receipt.total)}</span>
        </div>
        <div className="mt-4 space-y-2 text-sm">
          <Row label="Metode pembayaran" value={receipt.paymentMethod} />
          <Row label="Status pembayaran" value={receipt.status} />
        </div>
        <div className="my-4 border-t border-dashed border-mist" />
        <div className="space-y-1 text-sm">
          <Row label="Event" value={receipt.event} />
          <Row label="Tanggal" value={receipt.eventDate} />
          <Row label="Waktu" value={receipt.eventTime} />
          <Row label="Lokasi" value={receipt.location} />
        </div>
        <div className="mt-5 text-center">
          <div className="mx-auto grid w-48 place-items-center rounded-2xl border border-mist bg-white p-2 sm:w-56">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="QR Code tiket" className="h-full w-full" />
            ) : <span className="py-10 text-xs text-slate">Menyiapkan QR...</span>}
          </div>
          <p className="mt-3 text-xs text-slate">Tunjukkan QR ini ke panitia saat check-in.</p>
        </div>
        <div className="my-4 border-t border-dashed border-mist" />
        <p className="text-center text-xs text-slate">Terima kasih telah membeli tiket kami.</p>
        <p className="mt-1 text-center text-[10px] text-slate">Simpan struk ini sebagai bukti pembayaran.</p>
      </div>

      {showActions && (
        <form onSubmit={sendEmail} className="no-print card space-y-3 p-6">
          <div className="flex items-center gap-2"><Mail size={18} className="text-primary" /><h3 className="font-display text-lg font-bold">Kirim Struk ke Email</h3></div>
          <p className="text-xs text-slate">Struk dikirim dari data transaksi di server, lengkap dengan QR tiket dan lampiran PDF.</p>
          <input type="email" required className="input" placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <label className="flex items-center gap-2 text-xs font-bold text-slate">
            <input type="checkbox" checked={attachPdf} onChange={(e) => setAttachPdf(e.target.checked)} className="h-4 w-4 accent-primary" />
            Lampirkan PDF e-ticket
          </label>
          <button type="submit" disabled={busy} className="btn-primary w-full !min-h-[52px] !text-sm">{busy ? <Loader2 size={17} className="animate-spin" /> : <><Mail size={17} /> Send Receipt to Email</>}</button>
          {message && <p className="flex items-center gap-2 text-xs font-bold text-success"><CheckCircle2 size={15} /> {message}</p>}
        </form>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-4"><span className="text-slate">{label}</span><span className="text-right font-bold">{value}</span></div>;
}
