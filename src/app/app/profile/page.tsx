"use client";

import { useEffect, useState } from "react";
import { UserRound, Bell, Lock, CheckCircle2, Loader2 } from "lucide-react";
import { roleLabel } from "@/lib/utils";

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [form, setForm] = useState({ name: "", phone: "", waEnabled: false, password: "" });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/me").then((r) => r.json()).then((d) => {
      if (!d.user) return;
      setUser(d.user);
      setForm({ name: d.user.name, phone: d.user.phone || "", waEnabled: !!d.user.wa_enabled, password: "" });
    });
  }, []);

  if (!user) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={30} /></div>;

  async function save(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setMessage("");
    const res = await fetch("/api/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const json = await res.json();
    setMessage(res.ok ? "Profil berhasil disimpan." : json.error || "Gagal menyimpan.");
    setLoading(false);
    if (res.ok) setForm({ ...form, password: "" });
  }

  return (
    <div className="grid max-w-4xl gap-6">
      <section className="card p-7">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-full bg-accent font-display text-2xl font-bold text-ink">{user.name.charAt(0)}</div>
          <div><h2 className="font-display text-2xl font-bold">{user.name}</h2><p className="text-sm text-slate">{user.email} · {roleLabel[user.role]}</p></div>
          <div className="ml-auto hidden text-right sm:block"><p className="font-display text-2xl font-bold text-primary">{user.points}</p><p className="text-xs text-slate">poin member</p></div>
        </div>
      </section>

      <form onSubmit={save} className="space-y-6">
        <section className="card p-7">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold"><UserRound size={19} className="text-primary" /> Data Akun</h3>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div><label className="label">Nama</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div><label className="label">Email</label><input className="input" value={user.email} disabled /></div>
            <div><label className="label">WhatsApp</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><label className="label">Level</label><input className="input" value={user.points >= 500 ? "Silver" : "Bronze"} disabled /></div>
          </div>
        </section>

        <section className="card p-7">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold"><Bell size={19} className="text-primary" /> Notifikasi</h3>
          <p className="mt-2 text-sm text-slate">Email transaksional selalu aktif. WhatsApp bisa kamu matikan kapan saja.</p>
          <label className="mt-5 flex cursor-pointer items-center justify-between rounded-2xl bg-cloud p-4">
            <span><span className="block text-sm font-bold">Notifikasi WhatsApp</span><span className="block text-xs text-slate">Info booking & pembayaran via WhatsApp</span></span>
            <input type="checkbox" className="h-6 w-6 accent-[#1E6BFF]" checked={form.waEnabled} onChange={(e) => setForm({ ...form, waEnabled: e.target.checked })} />
          </label>
        </section>

        <section className="card p-7">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold"><Lock size={19} className="text-primary" /> Ubah Kata Sandi</h3>
          <p className="mt-2 text-sm text-slate">Kosongkan jika tidak ingin mengubah kata sandi.</p>
          <div className="mt-5 max-w-sm"><label className="label">Kata sandi baru</label><input className="input" type="password" minLength={8} placeholder="Minimal 8 karakter" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
        </section>

        {message && <p className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ${message.includes("berhasil") ? "bg-success/10 text-[#0a7d5b]" : "bg-danger/10 text-danger"}`}>{message.includes("berhasil") && <CheckCircle2 size={16} />}{message}</p>}
        <button className="btn-primary" disabled={loading}>{loading ? <Loader2 className="animate-spin" size={18} /> : "Simpan Perubahan"}</button>
      </form>
    </div>
  );
}
