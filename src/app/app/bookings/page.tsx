"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import Link from "next/link";
import { CalendarDays, Clock, MapPin, QrCode, X, Loader2, ArrowRight, Receipt } from "lucide-react";
import { dateLong, rupiah, statusColor, statusLabel } from "@/lib/utils";

type Booking = any;

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<Booking | null>(null);
  const [voucher, setVoucher] = useState<Booking | null>(null);
  const [qr, setQr] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!voucher?.ticket_token) { setQr(""); return; }
    let active = true;
    const url = `${window.location.origin}/ticket/${voucher.ticket_token}`;
    QRCode.toDataURL(url, {
      errorCorrectionLevel: "Q",
      margin: 4,
      width: 640,
      color: { dark: "#0B1F3A", light: "#FFFFFF" },
    }).then((data) => { if (active) setQr(data); }).catch(() => { if (active) setQr(""); });
    return () => { active = false; };
  }, [voucher]);

  function load() {
    fetch("/api/bookings").then((r) => r.json()).then((d) => setBookings(d.bookings || [])).finally(() => setLoading(false));
  }
  useEffect(load, []);

  async function pay() {
    if (!paying) return;
    setLoading(true); setMessage("");
    const res = await fetch(`/api/bookings/${paying.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pay" }),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) { setMessage(json.error || "Pembayaran gagal."); return; }
    setPaying(null);
    load();
  }

  async function cancel(b: Booking) {
    if (!confirm(`Batalkan booking ${b.code}? Slot akan dilepas.`)) return;
    await fetch(`/api/bookings/${b.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel", reason: "Dibatalkan pemain" }),
    });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-display text-2xl font-bold">Riwayat Booking</h2><p className="text-sm text-slate">Semua jadwal dan status pembayaranmu.</p></div>
        <Link href="/app/booking" className="btn-primary !min-h-[44px] !text-sm">Booking Baru</Link>
      </div>

      {loading && <div className="flex justify-center py-14"><Loader2 className="animate-spin text-primary" size={30} /></div>}

      {!loading && !bookings.length && (
        <div className="card p-12 text-center"><Receipt size={36} className="mx-auto text-slate" /><p className="mt-4 font-display text-lg font-bold">Belum ada booking</p><p className="mt-1 text-sm text-slate">Yuk, ambil slot pertamamu.</p></div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {bookings.map((b) => (
          <div key={b.id} className="card p-6">
            <div className="flex items-start justify-between gap-3">
              <div><p className="font-display text-lg font-bold">{b.court_name || `Court ${b.court_id}`}</p><p className="text-xs text-slate">{b.code} · {b.channel}</p></div>
              <span className={`chip ${statusColor[b.status] || "bg-cloud text-slate"}`}>{statusLabel[b.status] || b.status}</span>
            </div>
            <div className="mt-5 space-y-2 text-sm text-slate">
              <p className="flex items-center gap-2"><CalendarDays size={16} className="text-primary" /> {dateLong(b.booking_date)}</p>
              <p className="flex items-center gap-2"><Clock size={16} className="text-primary" /> {b.start_time} – {b.end_time} ({b.duration} jam)</p>
              <p className="flex items-center gap-2"><MapPin size={16} className="text-primary" /> PadelBase Court</p>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-mist pt-4">
              <span className="font-display text-xl font-bold tabular">{rupiah(b.total)}</span>
              <div className="flex gap-2">
                {b.status === "pending_payment" && <button onClick={() => setPaying(b)} className="btn-primary !min-h-[38px] !px-4 !text-xs">Bayar</button>}
                {["paid", "completed", "checked_in"].includes(b.status) && <button onClick={() => setVoucher(b)} className="btn-outline !min-h-[38px] !px-4 !text-xs"><QrCode size={14} /> E-Voucher</button>}
                {["paid", "completed", "checked_in"].includes(b.status) && <Link href={`/app/receipt/${b.id}`} className="btn-outline !min-h-[38px] !px-4 !text-xs">Struk</Link>}
                {["pending_payment", "paid"].includes(b.status) && <button onClick={() => cancel(b)} className="btn-ghost !min-h-[38px] !px-3 !text-xs text-danger">Batal</button>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {paying && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4" onClick={() => setPaying(null)}>
          <div className="card w-full max-w-md p-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h3 className="font-display text-xl font-bold">Konfirmasi Pembayaran</h3><button onClick={() => setPaying(null)}><X size={20} /></button></div>
            <p className="mt-1 text-sm text-slate">Booking {paying.code} · {rupiah(paying.total)}</p>
            <div className="mt-5 space-y-2 rounded-2xl bg-cloud p-4 text-sm">
              <div className="flex justify-between gap-3"><span className="text-slate">Metode</span><strong className="uppercase">{paying.payment_method || "QRIS"}</strong></div>
              <div className="flex justify-between gap-3"><span className="text-slate">Total</span><strong className="tabular">{rupiah(paying.total)}</strong></div>
            </div>
            <p className="mt-4 text-xs text-slate">Pastikan detail booking sudah benar. Pembayaran akan mengonfirmasi slotmu secara otomatis.</p>
            {message && <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">{message}</p>}
            <button onClick={pay} disabled={loading} className="btn-primary mt-6 w-full">{loading ? <Loader2 className="animate-spin" size={18} /> : <>Bayar Sekarang <ArrowRight size={17} /></>}</button>
          </div>
        </div>
      )}

      {voucher && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4" onClick={() => setVoucher(null)}>
          <div className="card w-full max-w-sm overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-br from-primary to-ink px-6 py-7 text-center text-white">
              <p className="text-xs font-bold uppercase tracking-widest text-accent">E-Voucher</p>
              <h3 className="mt-1 font-display text-2xl font-bold">PadelBase</h3>
            </div>
            <div className="p-7 text-center">
              <div className="mx-auto grid h-56 w-56 place-items-center rounded-2xl border-4 border-mist bg-white p-3">
                {qr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qr} alt={`QR code tiket ${voucher.code}`} className="h-full w-full" />
                ) : (
                  <span className="text-xs text-slate">Menyiapkan QR...</span>
                )}
              </div>
              <p className="mt-5 font-display text-xl font-bold">{voucher.code}</p>
              <p className="mt-1 text-sm text-slate">{dateLong(voucher.booking_date)} · {voucher.start_time}</p>
              <p className="mt-3 text-xs text-slate">Tunjukkan QR ini ke kasir saat check-in.</p>
              <button onClick={() => setVoucher(null)} className="btn-outline mt-6 w-full">Tutup</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
