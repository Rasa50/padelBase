"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Loader2, Receipt, UserCheck, X } from "lucide-react";
import { dateLong, dateTimeWIB, rupiah, statusColor, statusLabel, todayWIB } from "@/lib/utils";

type Booking = any;

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [courts, setCourts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filterDate, setFilterDate] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [message, setMessage] = useState("");
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [form, setForm] = useState({ date: todayWIB(), time: "17:00", courtId: 1, duration: 1, customerName: "", customerPhone: "", method: "cash", paid: true, discount: 0, notes: "" });

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (filterDate) params.set("date", filterDate);
    if (filterStatus) params.set("status", filterStatus);
    fetch(`/api/admin/bookings?${params}`).then((r) => r.json()).then((d) => setBookings(d.bookings || [])).finally(() => setLoading(false));
  }, [filterDate, filterStatus]);
  useEffect(() => { load(); fetch("/api/admin/courts").then((r) => r.json()).then((d) => { setCourts(d.courts || []); if (d.courts?.[0]) setForm((f) => ({ ...f, courtId: d.courts[0].id })); }); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMessage("");
    const res = await fetch("/api/admin/bookings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const json = await res.json();
    if (!res.ok) { setMessage(json.error || "Gagal menyimpan."); return; }
    setShowForm(false); setMessage(`Transaksi ${json.code} berhasil dibuat.`); load();
  }

  async function cancel(b: Booking) {
    if (!confirm(`Batalkan ${b.code}?`)) return;
    await fetch(`/api/admin/bookings/${b.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cancel" }) });
    load();
  }

  async function checkIn(b: Booking) {
    if (!b.ticket_token) { setMessage("Tiket tidak tersedia untuk booking ini."); return; }
    if (!confirm(`Check-in manual ${b.code} atas nama ${b.customer_name}?`)) return;
    setCheckingId(b.id); setMessage("");
    try {
      const res = await fetch("/api/tickets/checkin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: b.ticket_token }) });
      const json = await res.json();
      if (!res.ok || !json.ok) { setMessage(json.message || json.error || "Check-in gagal."); return; }
      setMessage(`Check-in ${b.code} berhasil pada ${dateTimeWIB(json.checkedInAt)}.`);
      load();
    } catch {
      setMessage("Gagal menghubungi server.");
    } finally { setCheckingId(null); }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-display text-2xl font-bold">Transaksi & Booking</h2><p className="text-sm text-slate">Kelola booking online dan walk-in/telepon.</p></div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary !min-h-[44px] !text-sm"><Plus size={17} /> Transaksi Offline</button>
      </div>

      {message && !showForm && <p className="rounded-2xl bg-primary/10 px-4 py-3 text-sm font-bold text-primary">{message}</p>}

      {showForm && (
        <form onSubmit={submit} className="card p-6">
          <div className="mb-5 flex items-center justify-between"><h3 className="font-display text-lg font-bold">Booking Walk-in / Telepon</h3><button type="button" onClick={() => setShowForm(false)}><X size={20} /></button></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div><label className="label">Tanggal</label><input className="input" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
            <div><label className="label">Jam mulai</label><input className="input" type="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>
            <div><label className="label">Lapangan</label><select className="input" value={form.courtId} onChange={(e) => setForm({ ...form, courtId: Number(e.target.value) })}>{courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="label">Durasi</label><select className="input" value={form.duration} onChange={(e) => setForm({ ...form, duration: Number(e.target.value) })}><option value={1}>1 jam</option><option value={1.5}>1,5 jam</option><option value={2}>2 jam</option></select></div>
            <div><label className="label">Nama pelanggan</label><input className="input" required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} /></div>
            <div><label className="label">No. WhatsApp</label><input className="input" value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} /></div>
            <div><label className="label">Metode bayar</label><select className="input" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option value="cash">Tunai</option><option value="qris">QRIS</option><option value="transfer">Transfer</option><option value="card">Kartu</option></select></div>
            <div><label className="label">Diskon (Rp)</label><input className="input" type="number" min={0} value={form.discount} onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })} /></div>
            <div className="flex items-end"><label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-cloud px-4 py-3.5 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-[#1E6BFF]" checked={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.checked })} /> Sudah lunas</label></div>
          </div>
          <div className="mt-4"><label className="label">Catatan</label><input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Opsional" /></div>
          {message && <p className="mt-4 text-sm font-bold text-primary">{message}</p>}
          <button className="btn-primary mt-6">Simpan Transaksi</button>
        </form>
      )}

      <div className="card p-5">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate" /><input className="input !pl-11" placeholder="Filter status: paid, cancelled..." value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} /></div>
          <input className="input max-w-[190px]" type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
          <button onClick={load} className="btn-outline !min-h-[48px] !text-sm">Filter</button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? <div className="flex justify-center py-14"><Loader2 className="animate-spin text-primary" size={28} /></div> : bookings.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-cloud text-xs uppercase text-slate"><tr><th className="px-6 py-3">Kode</th><th className="px-6 py-3">Pelanggan</th><th className="px-6 py-3">Jadwal</th><th className="px-6 py-3">Lapangan</th><th className="px-6 py-3">Kanal</th><th className="px-6 py-3">Total</th><th className="px-6 py-3">Status</th><th className="px-6 py-3">Aksi</th></tr></thead>
              <tbody className="divide-y divide-mist">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-cloud/60">
                    <td className="px-6 py-4 font-bold">{b.code}</td>
                    <td className="px-6 py-4">{b.customer_name}<p className="text-xs text-slate">{b.customer_phone || "-"}</p></td>
                    <td className="px-6 py-4">{dateLong(b.booking_date)}<p className="text-xs text-slate">{b.start_time}–{b.end_time}</p></td>
                    <td className="px-6 py-4">{b.court_name}</td>
                    <td className="px-6 py-4 capitalize">{b.channel}</td>
                    <td className="px-6 py-4 font-bold tabular">{rupiah(b.total)}</td>
                    <td className="px-6 py-4"><span className={`chip ${statusColor[b.status]}`}>{statusLabel[b.status]}</span></td>
                    <td className="px-6 py-4"><div className="flex gap-1">{b.status === "paid" && b.ticket_token && <button onClick={() => checkIn(b)} disabled={checkingId === b.id} className="rounded-xl p-2 text-primary hover:bg-primary/10 disabled:opacity-50" title="Check-in manual">{checkingId === b.id ? <Loader2 size={16} className="animate-spin" /> : <UserCheck size={16} />}</button>}{b.status === "checked_in" && <span className="rounded-xl p-2 text-primary" title="Sudah check-in"><UserCheck size={16} /></span>}{["paid", "checked_in", "completed"].includes(b.status) && <Link href={`/admin/receipt/${b.id}`} className="rounded-xl p-2 text-slate hover:bg-cloud" title="Lihat & cetak struk"><Receipt size={16} /></Link>}{b.status !== "cancelled" && <button onClick={() => cancel(b)} className="rounded-xl p-2 text-danger hover:bg-danger/10" title="Batalkan"><X size={16} /></button>}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="p-12 text-center"><Receipt size={32} className="mx-auto text-slate" /><p className="mt-3 text-sm text-slate">Tidak ada transaksi.</p></div>}
      </div>
    </div>
  );
}
