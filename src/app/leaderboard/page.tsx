"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Trophy, Crown, Medal, UsersRound, ArrowLeft } from "lucide-react";
import Logo from "@/components/Logo";
import HomeLink from "@/components/HomeLink";

type Member = { id: number; name: string; role: string; wins: number; matches: number; win_rate: number };

function LeaderboardContent() {
  const params = useSearchParams();
  const initialClub = useRef(params.get("club") || "");
  const [clubs, setClubs] = useState<any[]>([]);
  const [clubId, setClubId] = useState(initialClub.current);
  const [members, setMembers] = useState<Member[]>([]);
  const [club, setClub] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetch("/api/clubs").then((r) => r.json()).then((d) => { const list = d.clubs || []; setClubs(list); if (!initialClub.current && list[0]) setClubId(String(list[0].id)); }); }, []);

  const load = useCallback(() => {
    if (!clubId) return;
    setLoading(true);
    fetch(`/api/clubs/${clubId}/leaderboard`)
      .then((r) => r.json())
      .then((d) => { setMembers(d.members || []); setClub(d.club); })
      .finally(() => setLoading(false));
  }, [clubId]);

  useEffect(load, [load]);

  return (
    <main className="min-h-screen bg-cloud">
      <header className="bg-ink px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <Logo light />
          <HomeLink className="flex items-center gap-1 rounded-full border border-white/20 px-4 py-2 text-xs font-bold text-white hover:bg-white/10 sm:text-sm"><ArrowLeft size={15} /> Beranda</HomeLink>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
        <span className="eyebrow">Leaderboard Club</span>
        <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Peringkat anggota club</h1>
        <p className="mt-2 text-sm text-slate">Peringkat berdasarkan hasil match sesama anggota club.</p>

        <div className="mt-7 grid gap-3 sm:grid-cols-[1fr_auto]">
          <select className="input min-h-[56px]" value={clubId} onChange={(event) => setClubId(event.target.value)}>
            {clubs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <Link href="/app/clubs" className="btn-outline !min-h-[56px] !text-sm">Lihat Club</Link>
        </div>

        <div className="card mt-6 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-primary px-5 py-5 text-white sm:px-7">
            <div><p className="text-xs font-bold uppercase tracking-widest text-accent">{club?.name || "Club"}</p><p className="font-display text-lg font-bold">Klasemen Anggota</p></div>
            <span className="chip bg-white/15"><UsersRound size={14} /> {members.length} anggota</span>
          </div>
          {loading ? <p className="p-10 text-center text-sm text-slate">Memuat...</p> : members.length ? (
            <div className="divide-y divide-mist">
              {members.map((member, index) => (
                <div key={member.id} className="flex items-center gap-3 px-4 py-4 sm:gap-5 sm:px-7">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl font-display text-lg font-bold sm:h-12 sm:w-12 ${index === 0 ? "bg-accent text-ink" : index === 1 ? "bg-cloud text-slate" : index === 2 ? "bg-energy/15 text-energy" : "bg-cloud text-slate"}`}>
                    {index === 0 ? <Crown size={20} /> : index === 1 ? <Medal size={19} /> : index === 2 ? <Medal size={19} /> : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{member.name}</p>
                    <p className="text-xs text-slate">{member.role === "admin_club" ? "Pengurus club" : "Anggota"} · {member.matches} match</p>
                  </div>
                  <div className="text-right"><p className="font-display text-lg font-bold text-primary tabular">{member.wins} W</p><p className="text-[11px] text-slate">{member.win_rate}% menang</p></div>
                  <Trophy size={16} className="hidden text-accent sm:block" />
                </div>
              ))}
            </div>
          ) : <p className="p-10 text-center text-sm text-slate">Belum ada anggota pada club ini.</p>}
        </div>
      </div>
    </main>
  );
}

export default function LeaderboardPage() {
  return <Suspense fallback={<div className="grid min-h-screen place-items-center bg-cloud text-primary">Memuat...</div>}><LeaderboardContent /></Suspense>;
}
