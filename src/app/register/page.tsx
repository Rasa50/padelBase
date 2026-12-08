"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, CheckCircle2 } from "lucide-react";
import Logo from "@/components/Logo";
import HomeLink from "@/components/HomeLink";
import { roleHome } from "@/lib/roles";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch("/api/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.user) router.replace(roleHome(data.user.role));
      })
      .catch(() => {});
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Gagal mendaftar."); return; }
      setDone(true);
      setTimeout(() => { router.push("/app"); router.refresh(); }, 800);
    } catch { setError("Tidak dapat terhubung ke server."); }
    finally { setLoading(false); }
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink lg:flex lg:flex-col lg:justify-center lg:px-20">
        <div className="absolute inset-0 opacity-10"><svg width="100%" height="100%"><defs><pattern id="r" width="70" height="70" patternUnits="userSpaceOnUse"><circle cx="35" cy="35" r="2" fill="white" /></pattern></defs><rect width="100%" height="100%" fill="url(#r)" /></svg></div>
        <div className="relative max-w-md text-white">
          <Logo light />
          <h2 className="mt-12 font-display text-5xl font-bold leading-tight">Gabung, booking, <span className="text-accent">main!</span></h2>
          <p className="mt-5 text-white/60">Dapatkan poin member, promo eksklusif, dan akses ke semua fitur Activity.</p>
          <div className="mt-10 space-y-3">
            {["Booking tanpa antre", "Live score & Join Party", "Photobooth siap bagikan"].map((t) => (
              <p key={t} className="flex items-center gap-3 text-sm"><CheckCircle2 className="text-accent" size={18} /> {t}</p>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-center px-6 py-10 sm:px-14 lg:px-20">
        <div className="flex items-center justify-between"><Logo /><HomeLink className="inline-flex items-center gap-1 text-sm font-bold text-slate hover:text-primary"><ArrowLeft size={16} /> Beranda</HomeLink></div>
        <div className="mx-auto w-full max-w-md py-12">
          <h1 className="font-display text-4xl font-bold">Buat akun pemain</h1>
          <p className="mt-2 text-slate">Gratis, hanya butuh satu menit.</p>
          <form onSubmit={submit} className="mt-8 space-y-4">
            <div><label className="label">Nama lengkap</label><input className="input" required minLength={3} placeholder="Nama kamu" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label className="label">Email</label><input className="input" type="email" required placeholder="nama@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><label className="label">Nomor WhatsApp</label><input className="input" placeholder="08xxxxxxxxxx" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><label className="label">Kata sandi</label><input className="input" type="password" required minLength={8} placeholder="Minimal 8 karakter" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">{error}</p>}
            <button className="btn-primary w-full" disabled={loading}>{loading ? <Loader2 className="animate-spin" size={18} /> : done ? <><CheckCircle2 size={18} /> Berhasil</> : <>Daftar <ArrowRight size={18} /></>}</button>
          </form>
          <p className="mt-6 text-center text-sm text-slate">Sudah punya akun? <Link href="/login" className="font-bold text-primary">Masuk</Link></p>
        </div>
      </div>
    </main>
  );
}
