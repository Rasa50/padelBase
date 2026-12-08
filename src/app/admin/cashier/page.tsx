"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Banknote, CheckCircle2, Loader2, Printer, RefreshCw, UserCheck, X } from "lucide-react";
import { dateLong, rupiah, todayWIB } from "@/lib/utils";

type Court = { id: number; name: string };
type Slot = { time: string; status: "tersedia" | "terisi" | "ditahan" | "tutup" | "lewat"; price: number };
type Notice = { tone: "success" | "error" | "info"; text: string };

const slotStyle: Record<string, string> = {
  tersedia: "border-success bg-success/10 text-[#0a7d5b] hover:bg-success/20",
  terisi: "border-mist bg-cloud text-slate/50 cursor-not-allowed",
  ditahan: "border-warning bg-warning/10 text-[#8a5b00] cursor-not-allowed",
  tutup: "border-mist bg-cloud text-slate/50 cursor-not-allowed",
  lewat: "border-mist bg-cloud text-slate/50 cursor-not-allowed",
};

export default function CashierPage() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [form, setForm] = useState({
    date: todayWIB(), time: "", courtId: 0, duration: 1,
    customerName: "", customerPhone: "", method: "cash", paid: true, checkIn: false, discount: 0, notes: "",
  });
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotMessage, setSlotMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [lastCreated, setLastCreated] = useState<{ id: number; code: string; paid: boolean; checkIn: boolean } | null>(null);

  useEffect(() => {
    fetch("/api/admin/courts").then((r) => r.json()).then((d) => {
      setCourts(d.courts || []);
      if (d.courts?.[0]) setForm((f) => ({ ...f, courtId: f.courtId || d.courts[0].id }));
    });
  }, []);

  useEffect(() => {
    if (!form.date || !form.courtId || !form.duration) {
      setSlots([]);
      setSlotMessage("");
      return;
    }
    let active = true;
    setSlotsLoading(true);
    setSlotMessage("");
    const params = new URLSearchParams({
      date: form.date, duration: String(form.duration), courtId: String(form.courtId), _: String(refreshKey),
    });
    fetch(`/api/availability?${params}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setSlots(Array.isArray(d.slots) ? d.slots : []);
        if (d.day?.closure) setSlotMessage(`Venue tutup: ${d.day.closure.reason}`);
      })
      .catch(() => {
        if (!active) return;
        setSlots([]);
        setSlotMessage("Gagal memuat jadwal. Coba lagi.");
      })
      .finally(() => { if (active) setSlotsLoading(false); });
    return () => { active = false; };
  }, [form.date, form.courtId, form.duration, refreshKey]);

  const selectedSlot = useMemo(() => slots.find((s) => s.time === form.time), [slots, form.time]);
  const estimateSubtotal = selectedSlot ? Math.round(selectedSlot.price * form.duration) : 0;
  const estimateTotal = Math.max(0, estimateSubtotal - Number(form.discount || 0));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!form.time || selectedSlot?.status !== "tersedia") {
      setNotice({ tone: "error", text: "Pilih jam yang masih kosong terlebih dahulu." });
      return;
    }
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ tone: "error", text: json.error || "Gagal menyimpan transaksi." });
        return;
      }
      setLastCreated({ id: json.id, code: json.code, paid: form.paid, checkIn: form.checkIn });
      setNotice({
        tone: "success",
        text: `Transaksi ${json.code} berhasil dibuat${form.checkIn ? " dan pemain sudah check-in." : "."}`,
      });
      setForm((f) => ({ ...f, time: "", customerName: "", customerPhone: "", checkIn: false, discount: 0, notes: "", paid: true }));
    } catch {
      setNotice({ tone: "error", text: "Gagal menghubungi server." });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Kasir</h2>
          <p className="text-sm text-slate">Transaksi offline dengan opsi booking saja atau sekalian check-in.</p>
        </div>
        <span className="chip bg-primary/10 text-primary"><Banknote size={14} /> Mode Kasir</span>
      </div>

      {notice && (
        <p className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ${notice.tone === "error" ? "bg-danger/10 text-danger" : "bg-success/10 text-[#0a7d5b]"}`}>
          {notice.tone === "success" ? <CheckCircle2 size={16} /> : <X size={16} />}
          {notice.text}
        </p>
      )}

      {lastCreated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary/10 px-4 py-3 text-sm font-bold text-primary">
          <span>Transaksi {lastCreated.code} tersimpan{lastCreated.checkIn ? " & sudah check-in" : ""}.</span>
          {lastCreated.paid ? (
            <Link href={`/admin/receipt/${lastCreated.id}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-white">
              <Printer size={14} /> Cetak Struk
            </Link>
          ) : <span className="text-slate">Belum lunas</span>}
        </div>
      )}

      <form onSubmit={submit} className="card mx-auto max-w-5xl p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-primary text-white"><Banknote size={19} /></span>
          <div>
            <h3 className="font-display text-lg font-bold">Transaksi Offline</h3>
            <p className="text-xs text-slate">Walk-in, telepon, atau pembayaran langsung di kasir.</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Tanggal</label><input className="input" type="date" required min={todayWIB()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value, time: "" })} /></div>
          <div><label className="label">Lapangan</label><select className="input" value={form.courtId} onChange={(e) => setForm({ ...form, courtId: Number(e.target.value), time: "" })}>{courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="label">Durasi</label><select className="input" value={form.duration} onChange={(e) => setForm({ ...form, duration: Number(e.target.value), time: "" })}><option value={1}>1 jam</option><option value={1.5}>1,5 jam</option><option value={2}>2 jam</option></select></div>
          <div><label className="label">Nama pelanggan</label><input className="input" required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} /></div>
          <div><label className="label">No. WhatsApp</label><input className="input" value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} /></div>

          <div className="sm:col-span-2">
            <label className="label">Tipe transaksi</label>
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => setForm({ ...form, checkIn: false })} className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${!form.checkIn ? "border-primary bg-primary/5" : "border-mist hover:border-primary/50"}`}>
                <span className={`mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${!form.checkIn ? "border-primary bg-primary" : "border-mist"}`} />
                <span>
                  <span className="block text-sm font-bold">Booking saja</span>
                  <span className="block text-xs text-slate">Pemain belum masuk. Check-in nanti lewat scanner.</span>
                </span>
              </button>
              <button type="button" disabled={!form.paid} onClick={() => setForm({ ...form, checkIn: true, paid: true })} className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${form.checkIn ? "border-primary bg-primary/5" : "border-mist hover:border-primary/50"}`}>
                <span className={`mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${form.checkIn ? "border-primary bg-primary" : "border-mist"}`} />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-bold"><UserCheck size={15} /> Sekalian check-in</span>
                  <span className="block text-xs text-slate">Pemain langsung masuk lapangan setelah transaksi.</span>
                </span>
              </button>
            </div>
            {!form.paid && <p className="mt-2 text-xs text-slate">Centang “Sudah lunas” untuk memilih check-in langsung.</p>}
          </div>

          <div><label className="label">Metode bayar</label><select className="input" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option value="cash">Tunai</option><option value="qris">QRIS</option><option value="transfer">Transfer</option><option value="card">Kartu</option></select></div>
          <div><label className="label">Diskon (Rp)</label><input className="input" type="number" min={0} value={form.discount} onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })} /></div>
          <div className="sm:col-span-2"><label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-cloud px-4 py-3.5 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-[#1E6BFF]" checked={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.checked, checkIn: e.target.checked ? form.checkIn : false })} /> Sudah lunas</label></div>
        </div>

        <div className="mt-5 rounded-2xl border border-mist p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold">Pilih jam</p>
              <p className="text-xs text-slate">{form.date ? dateLong(form.date) : "Pilih tanggal"} · slot kosong mengikuti jadwal online.</p>
            </div>
            <div className="flex items-center gap-2">
              {slotsLoading && <Loader2 size={17} className="animate-spin text-primary" />}
              <button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={slotsLoading} className="btn-outline !min-h-[36px] !px-3 !text-xs">
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {slots.map((s) => (
              <button
                key={s.time}
                type="button"
                disabled={s.status !== "tersedia"}
                onClick={() => setForm({ ...form, time: s.time })}
                className={`rounded-2xl border-2 px-2 py-3 text-center transition ${s.status === "tersedia" && form.time === s.time ? "!border-ink !bg-ink !text-white" : slotStyle[s.status]}`}
              >
                <p className="text-sm font-bold tabular">{s.time}</p>
                <p className="mt-0.5 text-[10px] opacity-70">{s.status === "tersedia" ? rupiah(s.price) : s.status === "ditahan" ? "Ditahan" : s.status === "terisi" ? "Terisi" : s.status === "lewat" ? "Lewat" : "Tutup"}</p>
              </button>
            ))}
          </div>
          {!slots.length && !slotsLoading && <p className="mt-3 text-sm text-slate">{slotMessage || "Tidak ada slot pada tanggal ini."}</p>}
          {slots.length > 0 && slotMessage && <p className="mt-3 text-sm font-bold text-danger">{slotMessage}</p>}
          <div className="mt-4 flex flex-wrap gap-4 text-[11px] text-slate">
            {[["Tersedia", "bg-success"], ["Ditahan", "bg-warning"], ["Terisi", "bg-danger"], ["Lewat", "bg-slate"]].map(([label, color]) => <span key={label} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${color}`} />{label}</span>)}
          </div>
        </div>

        <div className="mt-4"><label className="label">Catatan</label><input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Opsional" /></div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cloud px-4 py-3">
          <div>
            <p className="text-xs text-slate">Estimasi subtotal <span className="font-bold text-ink">{rupiah(estimateSubtotal)}</span></p>
            <p className="mt-1 text-xs text-slate">Status: <span className={`font-bold ${form.checkIn ? "text-primary" : "text-ink"}`}>{form.checkIn ? "Check-in sekarang" : "Booking saja"}</span></p>
          </div>
          <p className="font-display text-lg font-bold">Total {rupiah(estimateTotal)}</p>
        </div>
        <button className="btn-primary mt-6 w-full" disabled={!form.time || selectedSlot?.status !== "tersedia"}>
          {form.checkIn ? <><UserCheck size={17} /> Simpan & Check-in</> : "Simpan Transaksi"}
        </button>
      </form>
    </div>
  );
}
