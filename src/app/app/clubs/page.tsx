"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  UsersRound,
  Plus,
  CalendarDays,
  Loader2,
  Trophy,
  Copy,
  Check,
  Globe2,
  LockKeyhole,
} from "lucide-react";

type Club = {
  id: number;
  name: string;
  description: string | null;
  schedule: string | null;
  members: number;
  is_open: boolean;
  my_role: string | null;
  can_manage: boolean;
  invite_code: string | null;
  invite_expires_at: string | null;
};

export default function ClubsPage() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    schedule: "",
    is_open: false,
  });
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(() => {
    fetch("/api/clubs")
      .then((r) => r.json())
      .then((d) => setClubs(d.clubs || []))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    const res = await fetch("/api/clubs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      setMessage(json.error);
      return;
    }
    setCreating(false);
    setForm({ name: "", description: "", schedule: "", is_open: false });
    load();
  }

  async function join(club: Club) {
    setBusy(club.id);
    const res = await fetch("/api/clubs/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clubId: club.id }),
    });
    const json = await res.json();
    setMessage(res.ok ? `Kamu bergabung ke ${json.club.name}.` : json.error);
    setBusy(null);
    load();
  }

  async function update(
    club: Club,
    patch: Record<string, any>,
    success: string,
  ) {
    setBusy(club.id);
    const res = await fetch(`/api/clubs/${club.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    setMessage(res.ok ? success : json.error);
    setBusy(null);
    load();
  }

  async function copyCode(club: Club) {
    if (!club.invite_code) return;
    try {
      await navigator.clipboard.writeText(club.invite_code);
      setCopied(club.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setMessage("Gagal menyalin kode. Salin manual dari tampilan.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Club & Komunitas</h2>
          <p className="text-sm text-slate">
            Gabung club terbuka atau masukkan kode undangan pengurus di halaman
            Join Party.
          </p>
        </div>
        <button
          onClick={() => setCreating(!creating)}
          className="btn-primary !min-h-[44px] !text-sm"
        >
          <Plus size={17} /> Buat Club
        </button>
      </div>

      {message && (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-primary shadow-soft">
          {message}
        </p>
      )}

      {creating && (
        <form onSubmit={create} className="card space-y-4 p-6">
          <h3 className="font-display text-lg font-bold">Club baru</h3>
          <div>
            <label className="label">Nama club</label>
            <input
              className="input"
              required
              minLength={3}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Deskripsi</label>
            <textarea
              className="input min-h-[90px]"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <div>
            <label className="label">Jadwal main bareng</label>
            <input
              className="input"
              placeholder="Contoh: Sabtu 16.00"
              value={form.schedule}
              onChange={(e) => setForm({ ...form, schedule: e.target.value })}
            />
          </div>
          <button
            type="button"
            onClick={() => setForm({ ...form, is_open: !form.is_open })}
            className={`flex min-h-[52px] w-full items-center justify-between rounded-2xl border-2 px-4 text-sm font-bold ${form.is_open ? "border-primary bg-primary/5" : "border-mist"}`}
          >
            <span className="flex items-center gap-2">
              <Globe2 size={18} /> Club terbuka untuk semua
            </span>
            <span>{form.is_open ? "Aktif" : "Undangan saja"}</span>
          </button>
          <button className="btn-primary">Simpan Club</button>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {clubs.map((c) => (
            <div key={c.id} className="card flex flex-col p-6">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary font-display text-xl font-bold text-white">
                  {c.name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-display text-lg font-bold">
                    {c.name}
                  </h3>
                  <p className="text-xs text-slate">
                    {c.members} anggota ·{" "}
                    {c.my_role === "admin_club"
                      ? "Pengurus"
                      : c.my_role
                        ? "Anggota"
                        : "Belum bergabung"}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span
                  className={`chip ${c.is_open ? "bg-success/15 text-[#0a7d5b]" : "bg-cloud text-slate"}`}
                >
                  {c.is_open ? (
                    <>
                      <Globe2 size={13} /> Public
                    </>
                  ) : (
                    <>
                      <LockKeyhole size={13} /> Private
                    </>
                  )}
                </span>
                {c.invite_code && (
                  <span className="font-mono text-xs font-bold text-primary">
                    {c.invite_code}
                  </span>
                )}
              </div>
              <p className="mt-4 min-h-[40px] text-sm text-slate">
                {c.description || "Komunitas padel yang siap menyambutmu."}
              </p>
              <p className="mt-3 flex items-center gap-2 text-xs font-bold text-slate">
                <CalendarDays size={15} className="text-primary" />{" "}
                {c.schedule || "Jadwal segera diumumkan"}
              </p>

              {c.can_manage && (
                <div className="mt-4 space-y-2 rounded-2xl bg-cloud p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate">
                      Kode undangan club
                    </span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => copyCode(c)}
                        disabled={busy === c.id}
                        className="rounded-lg bg-white p-2 text-primary"
                        aria-label="Salin kode undangan"
                      >
                        {copied === c.id ? (
                          <Check size={15} />
                        ) : (
                          <Copy size={15} />
                        )}
                      </button>
                      <button
                        onClick={() =>
                          update(
                            c,
                            { regenerate_invite: true },
                            "Kode undangan baru berlaku 10 menit.",
                          )
                        }
                        disabled={busy === c.id}
                        className="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-primary"
                      >
                        {isExpired(c) ? "Buat kode baru" : "Buat ulang"}
                      </button>
                    </div>
                  </div>
                  <p className="font-mono text-sm font-bold tracking-wider text-ink">
                    {c.invite_code}
                  </p>
                  <p
                    className={`text-[10px] font-bold ${isExpired(c) ? "text-danger" : "text-slate"}`}
                  >
                    {isExpired(c)
                      ? "Kedaluwarsa — generate kode baru lewat tombol ini"
                      : `Berlaku sampai ${formatExpiry(c.invite_expires_at)}`}
                  </p>
                  <button
                    onClick={() =>
                      update(
                        c,
                        { is_open: !c.is_open },
                        c.is_open
                          ? "Club sekarang Private."
                          : "Club sekarang Public.",
                      )
                    }
                    disabled={busy === c.id}
                    className="btn-outline w-full !min-h-[40px] !text-xs"
                  >
                    {c.is_open ? "Private" : "Public"}
                  </button>
                </div>
              )}

              {c.can_manage && <BracketPanel club={c} />}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-mist pt-4">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate">
                  <UsersRound size={15} /> {c.members} anggota
                </span>
                <div className="flex items-center gap-2">
                  {!c.my_role && c.is_open && (
                    <button
                      onClick={() => join(c)}
                      disabled={busy === c.id}
                      className="btn-primary !min-h-[40px] !px-3 !text-xs"
                    >
                      Gabung Club
                    </button>
                  )}
                  <Link
                    href={`/leaderboard?club=${c.id}`}
                    className="flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-bold text-primary hover:bg-primary/5"
                  >
                    <Trophy size={15} /> Leaderboard
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BracketPanel({ club }: { club: Club }) {
  const [members, setMembers] = useState<any[]>([]);
  const [brackets, setBrackets] = useState<any[]>([]);
  const [format, setFormat] = useState<"single" | "double">("double");
  const [selected, setSelected] = useState<number[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/clubs/${club.id}/leaderboard`)
      .then((r) => r.json())
      .then((d) => setMembers(d.members || []));
    fetch(`/api/clubs/${club.id}/bracket`)
      .then((r) => r.json())
      .then((d) => setBrackets((d.brackets || []).map((b: any) => ({
        ...b,
        teams: Array.isArray(b.teams) ? b.teams : [],
        rounds: Array.isArray(b.rounds) ? b.rounds : [],
      }))));
  }, [club.id]);

  const perTeam = format === "double" ? 2 : 1;
  function toggle(id: number) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  async function create() {
    setBusy(true);
    setMessage("");
    const res = await fetch(`/api/clubs/${club.id}/bracket`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, format, members: selected }),
    });
    const json = await res.json();
    if (!res.ok) setMessage(json.error || "Gagal membuat bagan.");
    else {
      setBrackets((current) => [json.bracket, ...current]);
      setSelected([]);
      setName("");
      setMessage("Bagan berhasil dibuat.");
    }
    setBusy(false);
  }

  return (
    <div className="mt-4 rounded-2xl border border-mist p-3">
      <p className="text-xs font-bold">Bagan Pertandingan</p>
      <p className="mt-1 text-[10px] text-slate">
        Padel: single = 1 pemain per sisi, double = 2 pemain per sisi. Sistem
        knockout 2/4/8/16 tim.
      </p>
      <div className="mt-2 flex gap-1 rounded-full bg-cloud p-1">
        {(["single", "double"] as const).map((item) => (
          <button
            key={item}
            onClick={() => {
              setFormat(item);
              setSelected([]);
            }}
            className={`flex-1 rounded-full px-3 py-1.5 text-[11px] font-bold ${format === item ? "bg-white text-primary shadow-soft" : "text-slate"}`}
          >
            {item === "single" ? "Single" : "Double"}
          </button>
        ))}
      </div>
      <input
        className="input mt-2 !min-h-[38px] !text-xs"
        placeholder="Nama bagan"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="mt-2 max-h-28 space-y-1 overflow-y-auto">
        {members.map((member) => (
          <button
            key={member.id}
            onClick={() => toggle(member.id)}
            className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] ${selected.includes(member.id) ? "bg-primary/10 font-bold text-primary" : "bg-cloud text-slate"}`}
          >
            <span className="truncate">{member.name}</span>
            <span>{selected.includes(member.id) ? "✓" : ""}</span>
          </button>
        ))}
      </div>
      <p className="mt-1 text-[10px] text-slate">
        Terpilih {selected.length} pemain (
        {Math.floor(selected.length / perTeam)} tim)
      </p>
      <button
        onClick={create}
        disabled={busy || !selected.length}
        className="btn-primary mt-2 w-full !min-h-[38px] !text-xs"
      >
        Buat Bagan
      </button>
      {message && (
        <p className="mt-1 text-[10px] font-bold text-primary">{message}</p>
      )}
      {brackets.map((bracket) => (
        <div key={bracket.id} className="mt-3 border-t border-mist pt-3">
          <p className="text-[11px] font-bold">
            {bracket.name} · {bracket.format}
          </p>
          <div className="mt-2 space-y-2">
            {(bracket.rounds || []).map((round: any[], index: number) => (
              <div key={index}>
                <p className="text-[10px] font-bold text-slate">
                  {index === (bracket.rounds?.length || 0) - 1
                    ? "Final"
                    : `Babak ${index + 1}`}
                </p>
                <div className="mt-1 grid gap-1">
                  {round.map((match: any, matchIndex: number) => {
                    const a = (bracket.teams || []).find(
                      (team: any) => team.id === match.a,
                    );
                    const b = (bracket.teams || []).find(
                      (team: any) => team.id === match.b,
                    );
                    const label = (team: any) =>
                      team
                        ? team.players.map((p: any) => p.name).join(" & ")
                        : "Menunggu pemenang";
                    return (
                      <div
                        key={matchIndex}
                        className="rounded-lg bg-cloud px-2 py-1.5 text-[10px]"
                      >
                        {label(a)}{" "}
                        <span className="font-bold text-slate">vs</span>{" "}
                        {label(b)}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function isExpired(club: Club) {
  if (!club.invite_expires_at) return true;
  return (
    new Date(club.invite_expires_at.replace(" ", "T") + "Z").getTime() <
    Date.now()
  );
}

function formatExpiry(value: string | null) {
  if (!value) return "-";
  return new Date(value.replace(" ", "T") + "Z").toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
