"use client";

import { useEffect, useState } from "react";
import { Clock, CalendarOff, ShieldCheck, Loader2, CheckCircle2, Plus, X } from "lucide-react";

const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export default function OwnerSettingsPage() {
  const [tab, setTab] = useState<"schedule" | "policies">("schedule");
  const [schedule, setSchedule] = useState<any[]>([]);
  const [closures, setClosures] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any>(null);
  const [version, setVersion] = useState(0);
  const [closure, setClosure] = useState({ startDate: "", endDate: "", reason: "" });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  function load() {
    Promise.all([fetch("/api/owner/schedule").then((r) => r.json()), fetch("/api/owner/policies").then((r) => r.json())])
      .then(([s, p]) => {
        setSchedule(s.schedule || []); setClosures(s.closures || []);
        setPolicies(p.policies?.data || {}); setVersion(p.policies?.version || 1);
      }).finally(() => setLoading(false));
  }
  useEffect(load, []);

  function updateDay(day: number, field: string, value: any) {
    setSchedule((prev) => prev.map((s) => (s.day === day ? { ...s, [field]: value } : s)));
  }

  function updatePolicy(group: string, key: string, value: any) {
    setPolicies((prev: any) => ({ ...prev, [group]: { ...prev[group], [key]: value } }));
  }

  async function saveSchedule() {
    setMessage("");
    const res = await fetch("/api/owner/schedule", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schedule, closure }) });
    const json = await res.json();
    setMessage(res.ok ? "Jadwal berhasil disimpan." : json.error || "Gagal menyimpan.");
    if (res.ok) { setClosure({ startDate: "", endDate: "", reason: "" }); load(); }
  }

  async function removeClosure(id: number) {
    await fetch("/api/owner/schedule", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    load();
  }

  async function savePolicies() {
    setMessage("");
    const res = await fetch("/api/owner/policies", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: policies }) });
    const json = await res.json();
    setMessage(res.ok ? `Kebijakan versi ${json.version} berlaku untuk booking baru.` : json.error || "Gagal menyimpan.");
    if (res.ok) load();
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={30} /></div>;

  return (
    <div className="space-y-6">
      <div><h2 className="font-display text-2xl font-bold">Pengaturan Venue</h2><p className="text-sm text-slate">Perubahan berlaku untuk booking baru; booking lama memakai snapshot kebijakan saat dibuat.</p></div>

      <div className="flex gap-2">
        <button onClick={() => setTab("schedule")} className={`rounded-full px-5 py-2.5 text-sm font-bold ${tab === "schedule" ? "bg-primary text-white" : "border border-mist bg-white text-slate"}`}>Jadwal Buka/Tutup</button>
        <button onClick={() => setTab("policies")} className={`rounded-full px-5 py-2.5 text-sm font-bold ${tab === "policies" ? "bg-primary text-white" : "border border-mist bg-white text-slate"}`}>Kebijakan Bisnis</button>
      </div>

      {message && <p className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ${message.includes("berhasil") || message.includes("berlaku") ? "bg-success/10 text-[#0a7d5b]" : "bg-danger/10 text-danger"}`}>{(message.includes("berhasil") || message.includes("berlaku")) && <CheckCircle2 size={16} />}{message}</p>}

      {tab === "schedule" ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="card p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold"><Clock size={19} className="text-primary" /> Jam Operasional Mingguan</h3>
            <p className="mt-1 text-xs text-slate">Berlaku sama untuk semua lapangan (satu venue).</p>
            <div className="mt-5 space-y-3">
              {schedule.map((s) => (
                <div key={s.day} className="flex flex-wrap items-center gap-3 rounded-2xl bg-cloud p-3">
                  <label className="flex w-28 cursor-pointer items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-[#1E6BFF]" checked={!!s.active} onChange={(e) => updateDay(s.day, "active", e.target.checked)} />{dayNames[s.day]}</label>
                  <input className="input !w-28 !py-2" type="time" value={s.open_time} onChange={(e) => updateDay(s.day, "open_time", e.target.value)} disabled={!s.active} />
                  <span className="text-slate">–</span>
                  <input className="input !w-28 !py-2" type="time" value={s.close_time} onChange={(e) => updateDay(s.day, "close_time", e.target.value)} disabled={!s.active} />
                  {!s.active && <span className="chip bg-danger/10 text-danger">Tutup</span>}
                </div>
              ))}
            </div>
            <button onClick={saveSchedule} className="btn-primary mt-6">Simpan Jadwal</button>
          </div>
          <div className="space-y-6">
            <div className="card p-6">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold"><CalendarOff size={19} className="text-primary" /> Jadwal Tutup Khusus</h3>
              <div className="mt-5 space-y-3">
                <input className="input" type="date" value={closure.startDate} onChange={(e) => setClosure({ ...closure, startDate: e.target.value })} />
                <input className="input" type="date" value={closure.endDate} onChange={(e) => setClosure({ ...closure, endDate: e.target.value })} />
                <input className="input" placeholder="Alasan (libur/event/renovasi)" value={closure.reason} onChange={(e) => setClosure({ ...closure, reason: e.target.value })} />
                <button onClick={saveSchedule} className="btn-outline w-full !text-sm"><Plus size={16} /> Tambahkan</button>
              </div>
            </div>
            <div className="card p-6">
              <p className="text-xs font-bold uppercase text-slate">Daftar penutupan</p>
              <div className="mt-3 space-y-2">
                {closures.length ? closures.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-2xl bg-cloud p-3 text-sm"><div><p className="font-bold">{c.reason}</p><p className="text-xs text-slate">{c.start_date} – {c.end_date}</p></div><button onClick={() => removeClosure(c.id)} className="text-danger"><X size={16} /></button></div>
                )) : <p className="text-sm text-slate">Belum ada jadwal tutup khusus.</p>}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-2xl bg-primary/5 px-5 py-3"><p className="text-sm font-bold text-primary">Versi kebijakan aktif: v{version}</p><p className="text-xs text-slate">Perubahan hanya memengaruhi booking baru</p></div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h3 className="font-display text-lg font-bold">Reschedule & Pembatalan</h3>
              <div className="mt-5 space-y-4">
                <label className="flex items-center justify-between rounded-2xl bg-cloud p-4 text-sm font-bold"><span>Reschedule diizinkan</span><input type="checkbox" className="h-5 w-5 accent-[#1E6BFF]" checked={!!policies.reschedule?.allowed} onChange={(e) => updatePolicy("reschedule", "allowed", e.target.checked)} /></label>
                <div><label className="label">Batas waktu reschedule (jam)</label><input className="input" type="number" value={policies.reschedule?.deadlineHours ?? 24} onChange={(e) => updatePolicy("reschedule", "deadlineHours", Number(e.target.value))} /></div>
                <div className="grid grid-cols-2 gap-3"><div><label className="label">Maksimal kali</label><input className="input" type="number" value={policies.reschedule?.maxTimes ?? 2} onChange={(e) => updatePolicy("reschedule", "maxTimes", Number(e.target.value))} /></div><div><label className="label">Biaya (Rp)</label><input className="input" type="number" value={policies.reschedule?.fee ?? 0} onChange={(e) => updatePolicy("reschedule", "fee", Number(e.target.value))} /></div></div>
                <div><label className="label">Bentuk refund</label><select className="input" value={policies.cancellation?.refundForm ?? "credit"} onChange={(e) => updatePolicy("cancellation", "refundForm", e.target.value)}><option value="credit">Kredit venue</option><option value="cash">Uang tunai</option></select></div>
              </div>
            </div>
            <div className="card p-6">
              <h3 className="font-display text-lg font-bold">Pembayaran & Booking</h3>
              <div className="mt-5 space-y-4">
                <div><label className="label">Durasi slot lock (menit)</label><input className="input" type="number" value={policies.payment?.slotLockMinutes ?? 15} onChange={(e) => updatePolicy("payment", "slotLockMinutes", Number(e.target.value))} /></div>
                <label className="flex items-center justify-between rounded-2xl bg-cloud p-4 text-sm font-bold"><span>Split Payment</span><input type="checkbox" className="h-5 w-5 accent-[#1E6BFF]" checked={!!policies.payment?.splitPaymentEnabled} onChange={(e) => updatePolicy("payment", "splitPaymentEnabled", e.target.checked)} /></label>
                <div className="grid grid-cols-2 gap-3"><div><label className="label">Maks. penanggung</label><input className="input" type="number" value={policies.payment?.maxPayers ?? 4} onChange={(e) => updatePolicy("payment", "maxPayers", Number(e.target.value))} /></div><div><label className="label">Batas pemesanan (hari)</label><input className="input" type="number" value={policies.booking?.maxDaysAhead ?? 30} onChange={(e) => updatePolicy("booking", "maxDaysAhead", Number(e.target.value))} /></div></div>
              </div>
            </div>
            <div className="card p-6">
              <h3 className="font-display text-lg font-bold">Party (Live Score)</h3>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div><label className="label">Masa berlaku kode (menit)</label><input className="input" type="number" value={policies.party?.codeValidMinutes ?? 20} onChange={(e) => updatePolicy("party", "codeValidMinutes", Number(e.target.value))} /></div>
                <div><label className="label">Maks. tim</label><input className="input" type="number" value={policies.party?.maxTeams ?? 6} onChange={(e) => updatePolicy("party", "maxTeams", Number(e.target.value))} /></div>
                <div><label className="label">Maks. penonton</label><input className="input" type="number" value={policies.party?.maxViewers ?? 50} onChange={(e) => updatePolicy("party", "maxViewers", Number(e.target.value))} /></div>
              </div>
            </div>
            <div className="card p-6">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold"><ShieldCheck size={19} className="text-primary" /> Dampak Perubahan</h3>
              <p className="mt-3 text-sm text-slate">Ringkasan kebijakan otomatis tampil di landing page, checkout, dan e-voucher. Setiap perubahan tercatat di audit log.</p>
              <button onClick={savePolicies} className="btn-primary mt-6">Simpan Kebijakan Baru</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
