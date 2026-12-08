"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock, MapPin, Tag, ShieldCheck, ArrowRight, Loader2, Check, Info, Wallet } from "lucide-react";
import { dateLong, rupiah } from "@/lib/utils";

type Court = { id: number; name: string; description: string | null };
type Slot = { time: string; status: "tersedia" | "terisi" | "ditahan" | "tutup" | "lewat"; price: number };
type Data = {
  date: string; dates: string[]; duration: number; durations: number[]; courts: Court[];
  day: { name: string; weekend: boolean; schedule: { open_time: string; close_time: string } | null; closure: any };
  slots: Slot[];
};

const slotStyle: Record<string, string> = {
  tersedia: "border-success bg-success/10 text-[#0a7d5b] hover:bg-success/20",
  terisi: "border-mist bg-cloud text-slate/50 cursor-not-allowed",
  ditahan: "border-warning bg-warning/10 text-[#8a5b00] cursor-not-allowed",
  tutup: "border-mist bg-cloud text-slate/50 cursor-not-allowed",
  lewat: "border-mist bg-cloud text-slate/50 cursor-not-allowed",
};

export default function BookingPage() {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [date, setDate] = useState("");
  const [duration, setDuration] = useState(0);
  const [courtId, setCourtId] = useState(0);
  const [time, setTime] = useState("");
  const [promo, setPromo] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; label: string; discount: number } | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoMessage, setPromoMessage] = useState("");
  const [method, setMethod] = useState("qris");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [slotCheck, setSlotCheck] = useState<{ available: boolean; reason: string | null } | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{ id: number; code: string; partyCode: string; matchId: number; total: number } | null>(null);

  useEffect(() => {
    fetch("/api/availability", { cache: "no-store" }).then((r) => r.json()).then((d: Data) => {
      const firstCourt = d.courts[0]?.id ?? 0;
      const params = new URLSearchParams({ date: d.date, duration: String(d.duration), courtId: String(firstCourt), _: String(Date.now()) });
      setDate(d.date);
      setDuration(d.duration);
      setCourtId(firstCourt);
      return fetch(`/api/availability?${params}`, { cache: "no-store" }).then((r) => r.json());
    }).then((d: Data) => setData(d)).catch(() => setError("Gagal memuat jadwal."));
  }, []);

  const checkAvailability = useCallback(async (nextDate: string, nextDuration: number, nextCourt: number, resetSelection = true) => {
    setLoading(true);
    const params = new URLSearchParams({ date: nextDate, duration: String(nextDuration), courtId: String(nextCourt), _: String(Date.now()) });
    try {
      const res = await fetch(`/api/availability?${params}`, { cache: "no-store" });
      const d: Data = await res.json();
      setData(d);
      if (resetSelection) { setTime(""); setAppliedPromo(null); setPromoMessage(""); setError(""); setSlotCheck(null); }
    } catch {
      setError("Gagal memeriksa jadwal. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }, []);

  const verifySlot = useCallback(async (nextDate: string, nextCourt: number, nextDuration: number, nextTime: string) => {
    if (!nextTime) { setSlotCheck(null); return; }
    setChecking(true);
    const params = new URLSearchParams({ date: nextDate, courtId: String(nextCourt), duration: String(nextDuration), time: nextTime, _: String(Date.now()) });
    try {
      const res = await fetch(`/api/availability/check?${params}`, { cache: "no-store" });
      const json = await res.json();
      setSlotCheck({ available: Boolean(json.available), reason: json.reason ?? null });
    } catch {
      setSlotCheck({ available: false, reason: "Gagal memeriksa ketersediaan jadwal." });
    } finally {
      setChecking(false);
    }
  }, []);

  const validatePromo = useCallback(async (code: string, amount: number, bookingDate: string) => {
    setPromoBusy(true);
    setPromoMessage("");
    try {
      const params = new URLSearchParams({ code, subtotal: String(amount), date: bookingDate });
      const res = await fetch(`/api/promos/validate?${params}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setAppliedPromo(null);
        setPromoMessage(json.error || "Kode promo tidak valid.");
        return false;
      }
      setAppliedPromo({ code: json.promo.code, label: json.promo.label, discount: json.discount });
      setPromoMessage(`Promo ${json.promo.code} terpasang.`);
      return true;
    } catch {
      setPromoMessage("Gagal memeriksa promo.");
      return false;
    } finally {
      setPromoBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!date || !duration || !courtId) return;
    const refresh = () => { checkAvailability(date, duration, courtId, false); verifySlot(date, courtId, duration, time); };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 10000);
    return () => { window.removeEventListener("focus", refresh); clearInterval(timer); };
  }, [date, duration, courtId, time, checkAvailability, verifySlot]);

  useEffect(() => {
    if (date && duration && courtId) verifySlot(date, courtId, duration, time);
  }, [date, duration, courtId, time, verifySlot]);

  const selected = useMemo(() => data?.slots.find((s) => s.time === time), [data, time]);
  const discount = selected && appliedPromo ? appliedPromo.discount : 0;
  const subtotal = selected ? Math.round(selected.price * duration) : 0;
  const total = Math.max(0, subtotal - discount);

  useEffect(() => {
    if (!appliedPromo || !selected) return;
    validatePromo(appliedPromo.code, Math.round(selected.price * duration), date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [time]);

  async function createBooking() {
    if (!selected) { setError("Pilih slot jam terlebih dahulu."); return; }
    if (!slotCheck?.available) { setError("Jadwal bentrok. Pilih jam lain atau ubah durasi main."); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, time, courtId, duration, promoCode: appliedPromo?.code || undefined }),
      });
      const json = await res.json();
      if (!res.ok) { setError(json.error || "Gagal membuat booking."); return; }

      const pay = await fetch(`/api/bookings/${json.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pay", result: "success", method }),
      });
      const payJson = await pay.json();
      if (!pay.ok) { setError(payJson.error || "Pembayaran gagal."); return; }
      setSuccess({ id: json.id, code: json.code, partyCode: payJson.partyCode, matchId: payJson.matchId, total: json.total });
    } catch { setError("Tidak dapat terhubung ke server."); }
    finally { setLoading(false); }
  }

  if (success) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card overflow-hidden text-center">
          <div className="bg-gradient-to-br from-primary to-ink px-8 py-10 text-white">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-accent text-ink"><Check size={32} /></div>
            <h2 className="mt-5 font-display text-3xl font-bold">Booking dikonfirmasi!</h2>
            <p className="mt-2 text-white/70">E-voucher dan notifikasi sudah dikirim ke akunmu.</p>
          </div>
          <div className="space-y-3 p-8 text-left">
            <div className="flex justify-between"><span className="text-slate">Kode booking</span><strong>{success.code}</strong></div>
            <div className="flex justify-between"><span className="text-slate">Total dibayar</span><strong>{rupiah(success.total)}</strong></div>
            <div className="flex justify-between"><span className="text-slate">Jadwal</span><strong>{dateLong(date)} · {time}</strong></div>
            <div className="rounded-2xl bg-accent/20 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-ink/60">Kode Join Party</p>
              <p className="font-display text-2xl font-bold tracking-widest text-ink">{success.partyCode}</p>
              <p className="mt-1 text-xs text-slate">Bagikan ke teman agar mereka bisa memantau live score.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Link href={`/app/scoreboard/${success.matchId}`} className="btn-primary !min-h-[52px] !px-3 !text-xs">Scoreboard</Link>
              <Link href={`/join?code=${success.partyCode}`} className="btn-outline !min-h-[52px] !px-3 !text-xs">Live Score</Link>
              <button onClick={() => router.push("/app/bookings")} className="btn-outline !min-h-[52px] !px-3 !text-xs">E-Voucher</button>
              <Link href={`/app/receipt/${success.id}`} className="btn-outline !min-h-[52px] !px-3 !text-xs">Struk</Link>
            </div>
            <button onClick={() => { setSuccess(null); setTime(""); checkAvailability(date, duration, courtId); }} className="btn-ghost mt-1 w-full !min-h-[44px] !text-xs">Booking lagi</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_330px]">
      <div className="space-y-6">
        <section className="card p-6">
          <div className="mb-5 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-white"><CalendarDays size={18} /></span><h3 className="font-display text-lg font-bold">1. Pilih tanggal & durasi</h3></div>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
            {(data?.dates ?? []).map((d) => {
              const day = new Date(`${d}T12:00:00Z`).getUTCDay();
              const label = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][day];
              return (
                <button key={d} onClick={() => { setDate(d); checkAvailability(d, duration, courtId); }} className={`min-w-[74px] shrink-0 rounded-2xl border-2 px-3 py-3 text-center transition ${d === date ? "border-primary bg-primary text-white" : "border-mist bg-white hover:border-primary/50"}`}>
                  <p className="text-xs font-bold opacity-80">{label}</p>
                  <p className="font-display text-lg font-bold tabular">{d.slice(8)}</p>
                  <p className="text-[10px] opacity-70">{d.slice(5, 7)}/{d.slice(0, 4).slice(2)}</p>
                </button>
              );
            })}
          </div>
          <div className="mt-6">
            <p className="label">Durasi main</p>
            <div className="flex flex-wrap gap-2">
              {(data?.durations ?? [1, 1.5, 2]).map((d) => (
                <button key={d} onClick={() => { setDuration(d); checkAvailability(date, d, courtId); }} className={`rounded-full border-2 px-5 py-2.5 text-sm font-bold transition ${d === duration ? "border-primary bg-primary text-white" : "border-mist hover:border-primary"}`}>
                  {d} jam
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate">Jadwal dicek ulang otomatis mengikuti durasi yang dipilih.</p>
          </div>
          {data?.day.closure && <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">Venue tutup: {data.day.closure.reason}</p>}
        </section>

        <section className="card p-6">
          <div className="mb-5 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-white"><MapPin size={18} /></span><h3 className="font-display text-lg font-bold">2. Pilih lapangan</h3></div>
          <div className="grid gap-3 sm:grid-cols-3">
            {(data?.courts ?? []).map((c) => (
              <button key={c.id} onClick={() => { setCourtId(c.id); checkAvailability(date, duration, c.id); }} className={`rounded-2xl border-2 p-4 text-left transition ${c.id === courtId ? "border-primary bg-primary/5" : "border-mist hover:border-primary/40"}`}>
                <p className="font-display font-bold">{c.name}</p>
                <p className="mt-1 text-xs text-slate">{c.description || "Lapangan sintetis"}</p>
              </button>
            ))}
          </div>
        </section>

        <section className="card p-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-white"><Clock size={18} /></span><h3 className="font-display text-lg font-bold">3. Pilih jam</h3></div>
            {loading && <Loader2 size={18} className="animate-spin text-primary" />}
          </div>
          <p className="mb-5 text-xs text-slate">Jam operasional {data?.day.schedule ? `${data.day.schedule.open_time} – ${data.day.schedule.close_time}` : "—"}</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {(data?.slots ?? []).map((s) => (
              <button key={s.time} disabled={s.status !== "tersedia"} onClick={() => setTime(s.time)} className={`rounded-2xl border-2 px-2 py-3 text-center transition ${s.status === "tersedia" && time === s.time ? "!border-ink !bg-ink !text-white" : slotStyle[s.status]}`}>
                <p className="text-sm font-bold tabular">{s.time}</p>
                <p className="mt-0.5 text-[10px] opacity-70">{s.status === "tersedia" ? rupiah(s.price) : s.status === "ditahan" ? "Ditahan" : s.status === "terisi" ? "Terisi" : s.status === "lewat" ? "Lewat" : "Tutup"}</p>
              </button>
            ))}
          </div>
          {!data?.slots.length && <p className="py-8 text-center text-sm text-slate">Tidak ada slot tersedia pada tanggal ini.</p>}
          <div className="mt-5 flex flex-wrap gap-4 text-xs text-slate">
            {[["Tersedia", "bg-success"], ["Ditahan", "bg-warning"], ["Terisi", "bg-danger"], ["Lewat", "bg-slate"]].map(([l, c]) => <span key={l} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${c}`} />{l}</span>)}
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="card overflow-hidden">
          <div className="bg-ink px-6 py-5 text-white"><p className="text-xs font-bold uppercase tracking-widest text-accent">Ringkasan</p><h3 className="font-display text-xl font-bold">Detail Booking</h3></div>
          <div className="space-y-4 p-6 text-sm">
            <div className="flex justify-between gap-3"><span className="text-slate">Tanggal</span><span className="text-right font-bold">{date ? dateLong(date).replace(/^\w+, /, "") : "—"}</span></div>
            <div className="flex justify-between"><span className="text-slate">Lapangan</span><strong>{data?.courts.find((c) => c.id === courtId)?.name || "—"}</strong></div>
            <div className="flex justify-between"><span className="text-slate">Jam</span><strong>{time || "Belum dipilih"}</strong></div>
            <div className="flex justify-between"><span className="text-slate">Durasi</span><strong>{duration} jam</strong></div>
            <div className="border-t border-mist pt-4">
              <label className="label flex items-center gap-2"><Tag size={15} /> Kode promo</label>
              <div className="flex gap-2">
                <input className="input !py-2.5 uppercase" placeholder="PADEL10" value={promo} onChange={(e) => setPromo(e.target.value)} />
                <button type="button" disabled={promoBusy || !selected} onClick={() => {
                  const code = promo.trim().toUpperCase();
                  if (!code) { setPromoMessage("Masukkan kode promo."); return; }
                  if (!selected) { setPromoMessage("Pilih jam terlebih dahulu."); return; }
                  validatePromo(code, subtotal, date);
                }} className="btn-outline !min-h-[44px] !px-4 !text-xs disabled:opacity-60">
                  {promoBusy ? <Loader2 size={15} className="animate-spin" /> : "Pakai"}
                </button>
              </div>
              {appliedPromo && <p className="mt-2 text-xs font-bold text-success">{appliedPromo.code} · {appliedPromo.label} (hemat {rupiah(appliedPromo.discount)})</p>}
              {promoMessage && !appliedPromo && <p className="mt-2 text-xs font-bold text-danger">{promoMessage}</p>}
            </div>
            <div className="space-y-2 border-t border-mist pt-4">
              <p className="label flex items-center gap-2"><Wallet size={15} /> Metode pembayaran</p>
              {[["qris", "QRIS"], ["va", "Virtual Account"], ["ewallet", "E-Wallet"]].map(([v, l]) => (
                <button key={v} onClick={() => setMethod(v)} className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left text-sm font-bold transition ${method === v ? "border-primary bg-primary/5" : "border-mist"}`}>
                  <span className={`h-4 w-4 rounded-full border-4 ${method === v ? "border-primary" : "border-mist"}`} />{l}
                </button>
              ))}
            </div>
            <div className="space-y-2 border-t border-mist pt-4">
              <div className="flex justify-between text-slate"><span>Subtotal</span><span>{rupiah(subtotal)}</span></div>
              {discount > 0 && <div className="flex justify-between text-success"><span>Diskon</span><span>-{rupiah(discount)}</span></div>}
              <div className="flex justify-between border-t border-mist pt-2 text-base font-bold"><span>Total</span><span className="font-display text-xl text-primary tabular">{rupiah(total)}</span></div>
            </div>
            <div className="flex items-start gap-2 text-xs text-slate"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-primary" /><span>Slot ditahan 15 menit saat checkout. Reschedule maks. H-24 jam, pembatalan refund sesuai kebijakan.</span></div>
            {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">{error}</p>}
            {slotCheck && !slotCheck.available && slotCheck.reason && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-xs font-bold text-danger">{slotCheck.reason}</p>}
            <button onClick={createBooking} disabled={loading || checking || !time || !selected || selected.status !== "tersedia" || !slotCheck?.available} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60">{loading || checking ? <Loader2 className="animate-spin" size={18} /> : <>Bayar Sekarang <ArrowRight size={18} /></>}</button>
            <p className="flex items-center justify-center gap-1 text-center text-[11px] text-slate"><Info size={12} /> Kebijakan tampil jelas sebelum pembayaran</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
