"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Radio, MapPin, Clock, Users, RefreshCw, ArrowRight, ShieldCheck } from "lucide-react";
import Logo from "@/components/Logo";
import HomeLink from "@/components/HomeLink";
import { dateLong } from "@/lib/utils";

type Party = {
  code: string; status: string; teams: string[]; score: number[];
  padel: { points: [number, number]; pointLabels: [string, string]; games: [number, number]; sets: [number, number] };
  court: string; date: string; start: string; end: string; format: string;
};

function JoinContent() {
  const params = useSearchParams();
  const initialCode = useRef(params.get("code") || "");
  const [code, setCode] = useState(initialCode.current);
  const [activeCode, setActiveCode] = useState("");
  const [party, setParty] = useState<Party | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [clubResult, setClubResult] = useState<{ id: number; name: string } | null>(null);

  const fetchParty = useCallback(async (value: string, quiet = false) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (/^CLB-/i.test(trimmed)) {
      if (quiet) return;
      setLoading(true);
      const res = await fetch("/api/clubs/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed.toUpperCase() }),
      });
      const json = await res.json();
      setLoading(false);
      if (!res.ok) { setError(json.error || "Kode club tidak valid."); setClubResult(null); return; }
      setError("");
      setParty(null);
      setActiveCode("");
      setClubResult(json.club);
      return;
    }
    if (!quiet) setLoading(true);
    setClubResult(null);
    const res = await fetch(`/api/matches?code=${encodeURIComponent(trimmed)}`);
    const json = await res.json();
    if (!res.ok) {
      if (!quiet) { setError(json.error || "Kode tidak valid."); setParty(null); }
      return;
    }
    setError("");
    setParty(json.party);
    setActiveCode(json.party.code);
    setUpdated(new Date());
    if (!quiet) setLoading(false);
  }, []);

  useEffect(() => {
    if (initialCode.current) fetchParty(initialCode.current);
  }, [fetchParty]);

  useEffect(() => {
    if (!activeCode) return;
    const timer = setInterval(() => fetchParty(activeCode, true), 2000);
    return () => clearInterval(timer);
  }, [activeCode, fetchParty]);

  return (
    <main className="min-h-screen bg-cloud">
      <header className="bg-ink px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Logo light />
          <HomeLink className="rounded-full border border-white/20 px-4 py-2 text-xs font-bold text-white hover:bg-white/10 sm:text-sm">Beranda</HomeLink>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-14">
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <div className="card h-fit p-6 sm:p-7">
            <span className="chip bg-primary/10 text-primary"><Radio size={14} /> Join Party</span>
            <h1 className="mt-4 font-display text-2xl font-bold leading-tight sm:text-3xl">Pantau skor pertandingan secara langsung</h1>
            <p className="mt-3 text-sm text-slate">Kode party dari host untuk menonton live score, atau kode undangan club (CLB-…) untuk bergabung ke komunitas.</p>
            <form onSubmit={(event) => { event.preventDefault(); setError(""); fetchParty(code); }} className="mt-6 space-y-3">
              <input className="input min-h-[56px] text-center text-lg font-bold uppercase tracking-widest" placeholder="P-XXXXXX / CLB-XXXXXX" value={code} onChange={(event) => setCode(event.target.value)} required />
              <button className="btn-primary w-full !min-h-[56px]" disabled={loading}>{loading ? "Mencari..." : <>Gabung <ArrowRight size={18} /></>}</button>
            </form>
            {error && <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">{error}</p>}
            {clubResult && (
              <div className="mt-4 rounded-2xl bg-success/15 px-4 py-3 text-sm font-bold text-[#0a7d5b]">
                Berhasil bergabung ke <Link href="/app/clubs" className="underline">{clubResult.name}</Link>
              </div>
            )}
            <div className="mt-6 flex items-start gap-2 rounded-2xl bg-cloud p-4 text-xs text-slate"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary" /><span>Kode party berlaku 20 menit. Kode undangan club tetap aktif sampai pengurus membuat ulang. Nonton party tanpa akun diperbolehkan; gabung club perlu akun.</span></div>
            <p className="mt-4 text-xs text-slate">Belum punya akun? <Link href="/register" className="font-bold text-primary">Daftar untuk gabung club</Link></p>
          </div>

          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-ink px-5 py-5 text-white sm:px-7">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-accent">Live Score</p>
                <p className="font-display text-lg font-bold sm:text-xl">{party ? party.code : "Belum terhubung"}</p>
              </div>
              <div className="flex items-center gap-2">
                {party && <span className="chip bg-success/15 text-success"><span className="h-2 w-2 rounded-full bg-success" /> {party.status === "berlangsung" ? "LIVE" : party.status}</span>}
                {updated && <button onClick={() => fetchParty(activeCode, true)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white" aria-label="Refresh"><RefreshCw size={17} /></button>}
              </div>
            </div>

            {party ? (
              <div className="p-5 sm:p-7">
                <div className="grid grid-cols-2 gap-3 sm:gap-5">
                  {party.teams.map((team, index) => (
                    <div key={index} className={`rounded-[20px] p-5 text-center sm:p-8 ${index === 0 ? "bg-primary text-white" : "bg-cloud"}`}>
                      <p className="truncate text-sm font-bold sm:text-base">{team}</p>
                    <p className={`mt-2 font-display text-5xl font-bold tabular sm:text-7xl ${index === 0 ? "text-accent" : "text-ink"}`}>{party.padel?.pointLabels[index] ?? "0"}</p>
                    <p className="mt-1 text-[11px] text-white/60 sm:text-xs">{party.padel?.sets[index] ?? 0} set · {party.padel?.games[index] ?? 0} game</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 grid gap-3 text-sm text-slate sm:grid-cols-2">
                  <p className="flex items-center gap-2"><MapPin size={16} className="text-primary" /> {party.court}</p>
                  <p className="flex items-center gap-2"><Clock size={16} className="text-primary" /> {party.start} – {party.end}</p>
                  <p className="flex items-center gap-2"><Radio size={16} className="text-primary" /> {dateLong(party.date)}</p>
                  <p className="flex items-center gap-2"><Users size={16} className="text-primary" /> Format {party.format}</p>
                </div>
                <p className="mt-5 text-center text-[11px] text-slate">Skor diperbarui otomatis setiap 2 detik · {updated?.toLocaleTimeString("id-ID")}</p>
              </div>
            ) : (
              <div className="grid min-h-[320px] place-items-center p-8 text-center">
                <div><Radio size={36} className="mx-auto text-slate" /><p className="mt-4 font-display text-lg font-bold">Menunggu kode party</p><p className="mt-1 text-sm text-slate">Skor akan muncul di sini setelah kamu bergabung.</p></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center bg-cloud text-primary">Memuat...</div>}>
      <JoinContent />
    </Suspense>
  );
}
