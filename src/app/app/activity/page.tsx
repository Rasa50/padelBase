"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Radio, Users, Clock, MapPin, Loader2, ArrowRight, Trophy } from "lucide-react";
import { dateLong } from "@/lib/utils";

type Match = { id: number; party_code: string; team_a: string; team_b: string; score_a: number; score_b: number; booking_date: string; court_name: string; status: string };

export default function ActivityPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [code, setCode] = useState("");
  const [live, setLive] = useState<any>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/matches").then((r) => r.json()).then((d) => setMatches(d.matches || [])).finally(() => setLoading(false));
  }, []);

  async function join(e: React.FormEvent) {
    e.preventDefault(); setError(""); setNotice(""); setLive(null);
    const trimmed = code.trim();
    if (/^CLB-/i.test(trimmed)) {
      const res = await fetch("/api/clubs/join", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed.toUpperCase() }),
      });
      const json = await res.json();
      if (!res.ok) { setError(json.error || "Kode club tidak valid."); return; }
      setNotice(`Bergabung ke club ${json.club.name}.`);
      return;
    }
    const res = await fetch(`/api/matches?code=${encodeURIComponent(trimmed)}`);
    const json = await res.json();
    if (!res.ok) { setError(json.error || "Kode tidak valid."); return; }
    setLive(json.party);
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6">
        <section className="card overflow-hidden">
          <div className="bg-gradient-to-br from-primary to-ink p-7 text-white">
            <span className="chip bg-white/10 text-accent"><Radio size={14} /> Join Party</span>
            <h2 className="mt-4 font-display text-2xl font-bold sm:text-3xl">Pantau pertandingan secara live</h2>
            <p className="mt-2 max-w-lg text-sm text-white/70">Masukkan kode party dari host atau kode undangan club (CLB-…) dari pengurus. Guest boleh nonton tanpa akun.</p>
            <form onSubmit={join} className="mt-6 flex flex-wrap gap-2">
              <input className="input max-w-xs flex-1 !border-white/20 !bg-white/10 !text-white placeholder:!text-white/50 uppercase" placeholder="P-XXXXXX / CLB-XXXXXX" value={code} onChange={(e) => setCode(e.target.value)} required />
              <button className="btn-accent !text-sm" type="submit">Gabung <ArrowRight size={16} /></button>
            </form>
            {notice && <p className="mt-3 rounded-2xl bg-success/20 px-4 py-3 text-sm font-bold">{notice}</p>}
            {error && <p className="mt-3 rounded-2xl bg-danger/20 px-4 py-3 text-sm font-bold">{error}</p>}
          </div>
          {live ? (
            <div className="p-7">
              <div className="flex items-center justify-between"><p className="font-display text-lg font-bold">Live Match</p><span className="chip bg-success/15 text-[#0a7d5b]"><span className="h-2 w-2 rounded-full bg-success" /> {live.status === "berlangsung" ? "LIVE" : live.status}</span></div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {live.teams.map((t: string, i: number) => (
                  <div key={i} className={`rounded-2xl p-5 text-center ${i === 0 ? "bg-primary text-white" : "bg-cloud"}`}>
                    <p className="text-sm font-bold">{t}</p>
                    <p className={`font-display text-4xl font-bold tabular ${i === 0 ? "text-accent" : "text-ink"}`}>{live.padel?.pointLabels[i] ?? live.score[i]}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 space-y-2 text-sm text-slate">
                <p className="flex items-center gap-2"><MapPin size={15} className="text-primary" /> {live.court}</p>
                <p className="flex items-center gap-2"><Clock size={15} className="text-primary" /> {dateLong(live.date)} · {live.start}–{live.end}</p>
                <p className="flex items-center gap-2"><Users size={15} className="text-primary" /> Format {live.format}</p>
              </div>
            </div>
          ) : (
            <div className="p-7 text-center text-sm text-slate">Skor real-time akan tampil di sini setelah kamu memasukkan kode.</div>
          )}
        </section>
      </div>

      <section className="card p-6">
        <div className="mb-5 flex items-center justify-between"><h3 className="font-display text-xl font-bold">Match Saya</h3><Link href="/app/bookings" className="text-xs font-bold text-primary">Dari booking saya</Link></div>
        {loading ? <div className="flex justify-center py-8"><Loader2 className="animate-spin text-primary" /></div> : matches.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {matches.map((m) => (
              <div key={m.id} className="rounded-2xl border border-mist p-5">
                <div className="flex items-center justify-between"><p className="text-xs font-bold text-slate">{m.party_code}</p><Trophy size={16} className="text-accent" /></div>
                <p className="mt-2 font-display text-lg font-bold tabular">{m.score_a} – {m.score_b}</p>
                <p className="text-sm text-slate">{m.team_a} vs {m.team_b}</p>
                <p className="mt-2 text-xs text-slate">{dateLong(m.booking_date)} · {m.court_name}</p>
                <Link href={`/app/scoreboard/${m.id}`} className="btn-outline mt-4 w-full !min-h-[48px] !text-xs">Buka Scoreboard</Link>
              </div>
            ))}
          </div>
        ) : <p className="py-8 text-center text-sm text-slate">Belum ada match. Match otomatis dibuat setelah booking lunas.</p>}
      </section>
    </div>
  );
}
