"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TrendingUp, Wallet, UsersRound, Repeat2, Lightbulb, BarChart3, ArrowUpRight, Loader2, Settings2 } from "lucide-react";
import { rupiah } from "@/lib/utils";

const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export default function OwnerDashboard() {
  const [stats, setStats] = useState<any>(null);
  useEffect(() => { fetch("/api/owner/stats").then((r) => r.json()).then(setStats); }, []);

  if (!stats) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={30} /></div>;

  const kpis = [
    { label: "Omzet", value: rupiah(stats.revenue), icon: Wallet, color: "bg-primary" },
    { label: "Laba Kotor", value: rupiah(stats.profit), sub: `Biaya ${rupiah(stats.expenses)}`, icon: TrendingUp, color: "bg-success" },
    { label: "Repeat Rate", value: `${stats.repeatRate}%`, sub: `${stats.customers} pelanggan unik`, icon: Repeat2, color: "bg-accent text-ink" },
    { label: "ARPU", value: rupiah(stats.arpu), sub: `${stats.totalBookings} booking`, icon: UsersRound, color: "bg-energy" },
  ];

  const maxHour = Math.max(...stats.byHour.map((h: any) => h.bookings), 1);
  const maxDay = Math.max(...stats.byDay.map((d: any) => d.bookings), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-display text-2xl font-bold">Dashboard Eksekutif</h2><p className="text-sm text-slate">KPI, analisis, dan rekomendasi untuk satu venue.</p></div>
        <Link href="/owner/settings" className="btn-primary !min-h-[44px] !text-sm"><Settings2 size={17} /> Pengaturan</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return <div key={k.label} className="card p-6"><div className={`grid h-11 w-11 place-items-center rounded-2xl ${k.color}`}><Icon size={21} /></div><p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate">{k.label}</p><p className="mt-1 font-display text-2xl font-bold tabular">{k.value}</p>{k.sub && <p className="mt-1 text-xs text-slate">{k.sub}</p>}</div>;
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="font-display text-lg font-bold">Jam Sibuk & Sepi</h3><p className="text-xs text-slate">Distribusi booking per jam</p>
          <div className="mt-6 flex h-44 items-end gap-2">
            {stats.byHour.map((h: any) => (
              <div key={h.hour} className="flex flex-1 flex-col items-center gap-2"><div className="w-full rounded-t-lg bg-primary" style={{ height: `${Math.max(6, (h.bookings / maxHour) * 120)}px` }} /><span className="text-[10px] text-slate tabular">{String(h.hour).padStart(2, "0")}</span></div>
            ))}
            {!stats.byHour.length && <p className="w-full text-center text-sm text-slate">Belum ada data.</p>}
          </div>
        </div>
        <div className="card p-6">
          <h3 className="font-display text-lg font-bold">Pola Harian</h3><p className="text-xs text-slate">Booking per hari dalam seminggu</p>
          <div className="mt-6 flex h-44 items-end gap-3">
            {stats.byDay.map((d: any) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-2"><span className="text-[10px] font-bold text-slate">{d.bookings}</span><div className="w-full rounded-t-lg bg-accent" style={{ height: `${Math.max(6, (d.bookings / maxDay) * 110)}px` }} /><span className="text-[10px] text-slate">{dayNames[d.day]}</span></div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card p-6">
          <h3 className="font-display text-lg font-bold">Utilisasi Lapangan</h3>
          <div className="mt-5 space-y-4">
            {stats.byCourt.map((c: any) => {
              const max = Math.max(...stats.byCourt.map((x: any) => x.revenue), 1);
              return <div key={c.name}><div className="flex justify-between text-sm"><span className="font-bold">{c.name}</span><span className="text-slate">{c.bookings} booking · {rupiah(c.revenue)}</span></div><div className="mt-2 h-2.5 overflow-hidden rounded-full bg-cloud"><div className="h-full rounded-full bg-primary" style={{ width: `${(c.revenue / max) * 100}%` }} /></div></div>;
            })}
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-mist pt-5 text-center">
            <div><p className="font-display text-xl font-bold">{stats.parties}</p><p className="text-xs text-slate">Party</p></div>
            <div><p className="font-display text-xl font-bold">{stats.photobooths}</p><p className="text-xs text-slate">Photobooth</p></div>
            <div><p className="font-display text-xl font-bold">{stats.points}</p><p className="text-xs text-slate">Poin beredar</p></div>
          </div>
        </div>
        <div className="card overflow-hidden">
          <div className="flex items-center gap-2 bg-accent/20 px-6 py-4"><Lightbulb size={19} className="text-ink" /><h3 className="font-display font-bold">Temuan & Tindakan</h3></div>
          <div className="space-y-3 p-6">
            {stats.insights.map((text: string, i: number) => (
              <div key={i} className="rounded-2xl bg-cloud p-4 text-sm text-slate"><span className="mb-1 block text-xs font-extrabold uppercase text-primary">Rekomendasi {i + 1}</span>{text}</div>
            ))}
          </div>
          <Link href="/admin/data" className="flex items-center gap-1 border-t border-mist px-6 py-4 text-xs font-bold text-primary">Lihat data bisnis <ArrowUpRight size={14} /></Link>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/owner/reports" className="btn-outline !min-h-[48px] !text-sm"><BarChart3 size={17} /> Laporan & Ekspor CSV</Link>
        <Link href="/admin/data" className="btn-outline !min-h-[48px] !text-sm">Data Bisnis</Link>
      </div>
    </div>
  );
}
