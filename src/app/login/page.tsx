"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import Logo from "@/components/Logo";
import HomeLink from "@/components/HomeLink";
import { roleHome } from "@/lib/roles";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Gagal masuk."); return; }
      const role = data.user.role;
      router.push(role === "owner" ? "/owner" : ["manager", "cashier", "super_admin"].includes(role) ? "/admin" : "/app");
      router.refresh();
    } catch { setError("Tidak dapat terhubung ke server."); }
    finally { setLoading(false); }
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-14 lg:px-20">
        <div className="flex items-center justify-between">
          <Logo />
          <HomeLink className="inline-flex items-center gap-1 text-sm font-bold text-slate hover:text-primary"><ArrowLeft size={16} /> Beranda</HomeLink>
        </div>
        <div className="mx-auto w-full max-w-md py-12">
          <h1 className="font-display text-4xl font-bold">Selamat datang kembali</h1>
          <p className="mt-2 text-slate">Masuk untuk booking, main, dan kumpulkan poin.</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <div><label className="label">Email</label><input className="input" type="email" required placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div>
              <label className="label">Kata sandi</label>
              <div className="relative"><input className="input pr-12" type={show ? "text" : "password"} required placeholder="Minimal 8 karakter" value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" className="absolute right-4 top-1/2 -translate-y-1/2 text-slate" onClick={() => setShow(!show)} aria-label="Tampilkan kata sandi">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
            </div>
            {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">{error}</p>}
            <button className="btn-primary w-full" disabled={loading}>{loading ? <Loader2 className="animate-spin" size={18} /> : <>Masuk <ArrowRight size={18} /></>}</button>
          </form>
          <p className="mt-6 text-center text-sm text-slate">Belum punya akun? <Link href="/register" className="font-bold text-primary">Daftar sekarang</Link></p>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-ink lg:flex lg:items-center lg:justify-center">
        <div className="absolute inset-0 opacity-10"><svg width="100%" height="100%"><defs><pattern id="l" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0v80" fill="none" stroke="white" /></pattern></defs><rect width="100%" height="100%" fill="url(#l)" /></svg></div>
        <div className="relative max-w-md px-10 text-white">
          <span className="chip bg-white/10 text-accent">PadelBase</span>
          <h2 className="mt-6 font-display text-5xl font-bold leading-tight">Main padel lebih seru, <span className="text-accent">bareng komunitas.</span></h2>
          <p className="mt-5 text-white/60">Booking cepat, live score, dan photobooth—semuanya dari satu akun.</p>
        </div>
        <div className="ball-float absolute bottom-16 right-16 h-28 w-28 rounded-full bg-accent" aria-hidden="true" />
      </div>
    </main>
  );
}
