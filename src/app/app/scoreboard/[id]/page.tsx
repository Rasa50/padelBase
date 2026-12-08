"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Undo2, Redo2, ArrowLeftRight, Pencil, Pause, Play, Check, Loader2,
  Radio, Copy, WifiOff, ChevronLeft, Share2, CheckCircle2,
} from "lucide-react";

type Match = {
  id: number; partyCode: string; status: string; format: string; court: string;
  date: string; start: string; end: string; teams: string[]; score: number[];
  padel: { points: [number, number]; pointLabels: [string, string]; games: [number, number]; sets: [number, number] };
  events: { id: number; type: string; team: string | null; value: string | null; undone: boolean }[];
};

export default function ScoreboardPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [match, setMatch] = useState<Match | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<0 | 1 | null>(null);
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const [queue, setQueue] = useState<any[]>([]);
  const wakeLock = useRef<WakeLockSentinel | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/matches/${id}`);
    const json = await res.json();
    if (!res.ok) { setError(json.error || "Gagal memuat match."); return; }
    setMatch(json.match);
    setCanEdit(json.canEdit);
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    let active = true;
    const request = async () => {
      if (!("wakeLock" in navigator)) return;
      try { wakeLock.current = await navigator.wakeLock.request("screen"); } catch { /* tidak didukung */ }
    };
    request();
    const onVisible = () => { if (document.visibilityState === "visible" && active) request(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; document.removeEventListener("visibilitychange", onVisible); wakeLock.current?.release(); };
  }, []);

  useEffect(() => {
    const flush = async () => {
      const stored = JSON.parse(localStorage.getItem(`scoreboard_queue_${id}`) || "[]");
      for (const item of stored) {
        await fetch(`/api/matches/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) });
      }
      localStorage.removeItem(`scoreboard_queue_${id}`);
      setQueue([]);
      load();
    };
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [id, load]);

  async function post(action: string, extra: Record<string, any> = {}) {
    if (!canEdit) return;
    try {
      const res = await fetch(`/api/matches/${id}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) { setError(json.error || "Aksi gagal."); return; }
      setError("");
      await load();
    } catch {
      const key = `scoreboard_queue_${id}`;
      const next = [...queue, { action, ...extra }];
      localStorage.setItem(key, JSON.stringify(next));
      setQueue(next);
    }
  }

  function startEdit(index: 0 | 1) {
    setEditing(index);
    setName(match?.teams[index] || "");
  }

  function saveName() {
    if (editing === null || !name.trim()) { setEditing(null); return; }
    post("rename", { team: editing === 0 ? "a" : "b", value: name.trim() });
    setEditing(null);
  }

  async function copyCode() {
    if (!match) return;
    try { await navigator.clipboard.writeText(match.partyCode); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  }

  if (!match) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={32} /></div>;
  const finished = match.status === "selesai";

  return (
    <div className="min-h-[calc(100vh-180px)] space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/app/scoreboard" className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-soft text-ink" aria-label="Kembali"><ChevronLeft size={22} /></Link>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl font-bold sm:text-2xl">Scoreboard · {match.court}</h2>
          <p className="truncate text-xs text-slate sm:text-sm">{match.date} · {match.start}–{match.end} · {match.format}</p>
        </div>
        <button onClick={copyCode} className="btn-outline !min-h-[48px] !px-4 !text-xs sm:!text-sm">{copied ? <CheckCircle2 size={16} /> : <Copy size={16} />} {copied ? "Tersalin" : match.partyCode}</button>
        <Link href={`/join?code=${match.partyCode}`} className="btn-primary !min-h-[48px] !px-4 !text-xs sm:!text-sm"><Share2 size={16} /> Live</Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 shadow-soft">
        <span className={`chip ${finished ? "bg-slate/10 text-slate" : match.status === "jeda" ? "bg-warning/15 text-[#8a5b00]" : "bg-success/15 text-[#0a7d5b]"}`}>
          {finished ? "SELESAI" : match.status === "jeda" ? "JEDA" : "BERLANGSUNG"}
        </span>
        <span className="flex items-center gap-1.5 text-xs font-bold text-slate"><Radio size={14} className="text-primary" /> Live score aktif</span>
        {queue.length > 0 && <span className="chip bg-warning/15 text-[#8a5b00]"><WifiOff size={13} /> {queue.length} aksi antre</span>}
      </div>

      {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">{error}</p>}

      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        {[0, 1].map((index) => (
          <button
            key={index}
            onClick={() => post("point", { team: index === 0 ? "a" : "b" })}
            disabled={!canEdit || finished}
            className={`flex min-h-[38vh] touch-manipulation flex-col items-center justify-center rounded-[24px] p-4 text-center shadow-lift transition active:scale-[0.98] disabled:cursor-not-allowed sm:min-h-[52vh] sm:p-8 ${index === 0 ? "bg-primary text-white" : "bg-white text-ink ring-1 ring-mist"}`}
          >
            <div className="flex max-w-full items-center gap-2">
              {editing === index ? (
                <input
                  autoFocus value={name} onChange={(event) => setName(event.target.value)}
                  onBlur={saveName} onKeyDown={(event) => { if (event.key === "Enter") saveName(); }}
                  onClick={(event) => event.stopPropagation()}
                  className="w-full min-h-[48px] rounded-xl px-3 text-center text-sm font-bold text-ink"
                />
              ) : (
                <span className="truncate text-sm font-bold sm:text-lg">{match.teams[index]}</span>
              )}
              {canEdit && editing !== index && <span onClick={(event) => { event.stopPropagation(); startEdit(index as 0 | 1); }} className="rounded-full bg-black/10 p-2"><Pencil size={15} /></span>}
            </div>
            <span className={`mt-3 font-display text-6xl font-bold leading-none tabular sm:text-[90px] ${index === 0 ? "text-accent" : "text-primary"}`}>{match.padel?.pointLabels[index] ?? "0"}</span>
            <span className={`mt-3 rounded-full px-4 py-1.5 text-xs font-bold ${index === 0 ? "bg-white/15" : "bg-cloud"}`}>
              {match.padel?.sets[index] ?? 0} set · {match.padel?.games[index] ?? 0} game
            </span>
            <span className="mt-4 text-[11px] opacity-70 sm:text-xs">Ketuk untuk +1 poin</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
        <Control icon={Undo2} label="Undo" onClick={() => post("undo")} disabled={!canEdit || finished} />
        <Control icon={Redo2} label="Redo" onClick={() => post("redo")} disabled={!canEdit || finished} />
        <Control icon={ArrowLeftRight} label="Tukar Sisi" onClick={() => post("swap")} disabled={!canEdit || finished} />
        <Control icon={match.status === "jeda" ? Play : Pause} label={match.status === "jeda" ? "Lanjut" : "Jeda"} onClick={() => post(match.status === "jeda" ? "resume" : "pause")} disabled={!canEdit || finished} />
        {canEdit && !finished && (
          <button onClick={() => { if (confirm("Selesaikan match dan kunci skor?")) post("finish"); }} className="btn-accent col-span-2 !min-h-[56px] sm:min-w-[180px]"><Check size={18} /> Selesaikan Match</button>
        )}
      </div>

      {!canEdit && <p className="rounded-2xl bg-cloud p-4 text-center text-sm text-slate">Kamu hanya bisa melihat skor. Pemesan booking dan host yang dapat mengubah skor.</p>}
    </div>
  );
}

function Control({ icon: Icon, label, onClick, disabled }: { icon: any; label: string; onClick: () => void; disabled: boolean }) {
  return <button onClick={onClick} disabled={disabled} className="btn-outline !min-h-[56px] !px-3 !text-xs sm:!text-sm"><Icon size={17} /> {label}</button>;
}

