import Link from "next/link";
import { ArrowRight, CalendarDays, Trophy, Zap, UsersRound, Camera, Radio, MapPin } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { dateLong, rupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function UserHome() {
  const user = (await getCurrentUser())!;
  const bookings = db.prepare("SELECT * FROM bookings WHERE user_id = ? ORDER BY id DESC").all(user.id) as any[];
  const played = bookings.filter((b) => b.status === "completed").length;
  const next = bookings.find((b) => ["paid", "confirmed", "pending_payment"].includes(b.status));
  const promos = db.prepare("SELECT * FROM promos WHERE active = 1 AND end_date >= date('now') ORDER BY id LIMIT 3").all();
  const clubs = db.prepare("SELECT c.*, (SELECT COUNT(*) FROM club_members cm WHERE cm.club_id=c.id) AS members FROM clubs c WHERE active=1 ORDER BY members DESC LIMIT 3").all();
  const recent = bookings.slice(0, 3);

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-primary to-ink p-7 text-white sm:p-10">
        <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <span className="chip bg-white/10 text-accent">Level Member · {user.points >= 500 ? "Silver" : "Bronze"}</span>
            <h2 className="mt-4 font-display text-3xl font-bold sm:text-4xl">Halo, {user.name.split(" ")[0]}! Siap main hari ini?</h2>
            <p className="mt-3 max-w-lg text-white/70">Kamu punya <strong className="text-accent">{user.points} poin</strong> yang bisa dipakai untuk diskon booking berikutnya.</p>
            <Link href="/app/booking" className="btn-accent mt-6">Booking Lapangan <ArrowRight size={18} /></Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: Trophy, label: "Total Main", value: String(played) },
              { icon: Zap, label: "Poin", value: String(user.points) },
              { icon: CalendarDays, label: "Booking", value: String(bookings.length) },
              { icon: UsersRound, label: "Win Rate", value: "62%" },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="rounded-2xl border border-white/10 bg-white/10 p-4">
                  <Icon size={20} className="text-accent" />
                  <p className="mt-3 font-display text-2xl font-bold tabular">{s.value}</p>
                  <p className="text-xs text-white/60">{s.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {next && (
        <section className="card flex flex-wrap items-center gap-5 p-6">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary"><CalendarDays size={26} /></div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-primary">Booking berikutnya</p>
            <p className="font-display text-lg font-bold">{dateLong(next.booking_date)} · {next.start_time}–{next.end_time}</p>
            <p className="text-sm text-slate">Court {next.court_id} · {rupiah(next.total)}</p>
          </div>
          <Link href="/app/bookings" className="btn-outline !min-h-[42px] !text-sm">Lihat E-Voucher</Link>
        </section>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between"><h3 className="font-display text-xl font-bold">Promo untukmu</h3><span className="text-xs font-bold text-slate">Berlaku terbatas</span></div>
        <div className="grid gap-4 sm:grid-cols-3">
          {promos.map((p: any) => (
            <div key={p.id} className="card relative overflow-hidden p-5">
              <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-energy/10" />
              <span className="chip bg-energy/15 text-energy">{p.code}</span>
              <p className="mt-3 font-display text-lg font-bold">{p.label}</p>
              <p className="mt-1 text-xs text-slate">Min. {rupiah(p.min_amount)} · s/d {p.end_date}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-display text-xl font-bold">Aktivitas terakhir</h3><Link href="/app/bookings" className="text-xs font-bold text-primary">Semua</Link></div>
          <div className="space-y-3">
            {recent.length ? recent.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-2xl bg-cloud px-4 py-3">
                <div><p className="text-sm font-bold">Court {b.court_id} · {b.start_time}</p><p className="text-xs text-slate">{b.booking_date} · {b.code}</p></div>
                <span className="text-sm font-bold">{rupiah(b.total)}</span>
              </div>
            )) : <p className="py-6 text-center text-sm text-slate">Belum ada aktivitas. Mulai booking pertama!</p>}
          </div>
        </section>
        <section className="card p-6">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-display text-xl font-bold">Club & komunitas</h3><Link href="/app/clubs" className="text-xs font-bold text-primary">Jelajahi</Link></div>
          <div className="space-y-3">
            {clubs.map((c: any) => (
              <div key={c.id} className="flex items-center gap-3 rounded-2xl bg-cloud px-4 py-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary font-display font-bold text-white">{c.name.charAt(0)}</div>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{c.name}</p><p className="text-xs text-slate">{c.members} anggota · {c.schedule || "Jadwal segera"}</p></div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/join", icon: Radio, title: "Join Party", desc: "Pantau skor teman secara live" },
          { href: "/app/photobooth", icon: Camera, title: "Photobooth", desc: "Strip foto dari match-mu" },
          { href: "/app/scoreboard", icon: Trophy, title: "Scoreboard", desc: "Input skor sebagai host" },
          { href: "/app/booking", icon: MapPin, title: "Lihat Jadwal", desc: "Cek slot kosong terbaru" },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <Link key={s.title} href={s.href} className="card flex items-center gap-4 p-5 transition hover:-translate-y-1 hover:shadow-lift">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-accent text-ink"><Icon size={21} /></div>
              <div><p className="font-display font-bold">{s.title}</p><p className="text-xs text-slate">{s.desc}</p></div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
