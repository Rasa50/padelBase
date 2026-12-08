"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Wallet, CalendarDays, Activity, XCircle, ArrowUpRight, Loader2, BarChart3 } from "lucide-react";
import { rupiah, dateShort, dateTimeWIB, statusColor, statusLabel } from "@/lib/utils";

export default function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  useEffect(() => { fetch("/api/admin/stats").then((r) => r.json()).then(setStats); }, []);

  if (!stats) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={30} /></div>;

  const kpis = [
    { label: "Omzet", value: rupiah(stats.revenue), sub: `Hari ini ${rupiah(stats.todayRevenue)}`, icon: Wallet, color: "bg-primary" },
    { label: "Booking", value: String(stats.totalBookings), sub: `${stats.todayBookings} hari ini`, icon: CalendarDays, color: "bg-accent text-ink" },
    { label: "Okupansi", value: `${stats.occupancy}%`, sub: "Estimasi hari ini", icon: Activity, color: "bg-success" },
    { label: "Pembatalan", value: `${stats.cancellationRate}%`, sub: "Dari seluruh booking", icon: XCircle, color: "bg-energy" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-display text-2xl font-bold">Ringkasan Operasional</h2><p className="text-sm text-slate">Pantau performa venue hari ini dan periode sebelumnya.</p></div>
        <Link href="/admin/cashier" className="btn-primary !min-h-[44px] !text-sm">Buka Kasir</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card p-6">
              <div className={`grid h-11 w-11 place-items-center rounded-2xl ${k.color}`}><Icon size={21} /></div>
              <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate">{k.label}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular">{k.value}</p>
              <p className="mt-1 text-xs text-slate">{k.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold">Status Lapangan</h3>
            <p className="text-xs text-slate">Lapangan aktif berdasarkan check-in pemain hari ini.</p>
          </div>
          <span className="chip bg-primary/10 text-primary">
            {(stats.courtStatus || []).filter((c: any) => c.booking_code).length} / {(stats.courtStatus || []).length} dipakai
          </span>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(stats.courtStatus || []).map((c: any) => {
            const inUse = Boolean(c.booking_code);
            return (
              <div key={c.id} className={`rounded-2xl border p-4 ${inUse ? "border-primary/30 bg-primary/5" : "border-mist bg-cloud"}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display font-bold">{c.name}</p>
                  <span className={`chip ${inUse ? "bg-primary/10 text-primary" : "bg-success/15 text-[#0a7d5b]"}`}>{inUse ? "Dipakai" : "Kosong"}</span>
                </div>
                {inUse ? (
                  <div className="mt-3 space-y-1 text-xs text-slate">
                    <p className="text-sm font-bold text-ink">{c.customer_name}</p>
                    <p>{c.start_time}–{c.end_time} · {c.booking_code}</p>
                    {c.checked_in_at && <p>Check-in {dateTimeWIB(c.checked_in_at)}</p>}
                  </div>
                ) : <p className="mt-3 text-xs text-slate">Tidak ada pemain check-in.</p>}
              </div>
            );
          })}
          {!(stats.courtStatus || []).length && <p className="col-span-full py-4 text-center text-sm text-slate">Belum ada lapangan aktif.</p>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="font-display text-lg font-bold">Tren Pendapatan</h3>
          <p className="text-xs text-slate">6 bulan terakhir</p>
          <div className="mt-6 flex h-48 items-end gap-3">
            {(stats.monthly.length ? stats.monthly : []).map((m: any) => {
              const max = Math.max(...stats.monthly.map((x: any) => x.revenue), 1);
              return (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[10px] font-bold text-slate tabular">{(m.revenue / 1000000).toFixed(1)}jt</span>
                  <div className="w-full rounded-t-xl bg-primary transition-all" style={{ height: `${Math.max(8, (m.revenue / max) * 130)}px` }} />
                  <span className="text-[10px] text-slate">{m.month.slice(5)}</span>
                </div>
              );
            })}
            {!stats.monthly.length && <p className="w-full text-center text-sm text-slate">Belum ada data.</p>}
          </div>
        </div>
        <div className="card p-6">
          <h3 className="font-display text-lg font-bold">Pendapatan per Lapangan</h3>
          <p className="text-xs text-slate">Akumulasi booking lunas</p>
          <div className="mt-5 space-y-4">
            {stats.byCourt.map((c: any) => {
              const max = Math.max(...stats.byCourt.map((x: any) => x.revenue), 1);
              return (
                <div key={c.name}>
                  <div className="flex justify-between text-sm"><span className="font-bold">{c.name}</span><span className="tabular">{rupiah(c.revenue)}</span></div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-cloud"><div className="h-full rounded-full bg-accent" style={{ width: `${(c.revenue / max) * 100}%` }} /></div>
                </div>
              );
            })}
          </div>
          <div className="mt-6 flex gap-3 border-t border-mist pt-5">
            {stats.byChannel.map((c: any) => (
              <div key={c.channel} className="flex-1 rounded-2xl bg-cloud p-4"><p className="text-xs font-bold uppercase text-slate">{c.channel}</p><p className="mt-1 font-display text-lg font-bold tabular">{rupiah(c.revenue)}</p></div>
            ))}
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between p-6 pb-3"><h3 className="font-display text-lg font-bold">Transaksi Terbaru</h3><Link href="/admin/bookings" className="flex items-center gap-1 text-xs font-bold text-primary">Lihat semua <ArrowUpRight size={14} /></Link></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-cloud text-xs uppercase text-slate"><tr><th className="px-6 py-3">Kode</th><th className="px-6 py-3">Pelanggan</th><th className="px-6 py-3">Tanggal</th><th className="px-6 py-3">Kanal</th><th className="px-6 py-3">Total</th><th className="px-6 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-mist">
              {stats.recent.map((b: any) => (
                <tr key={b.code} className="hover:bg-cloud/60"><td className="px-6 py-4 font-bold">{b.code}</td><td className="px-6 py-4">{b.customer_name}</td><td className="px-6 py-4">{dateShort(b.booking_date)}</td><td className="px-6 py-4 capitalize">{b.channel}</td><td className="px-6 py-4 font-bold tabular">{rupiah(b.total)}</td><td className="px-6 py-4"><span className={`chip ${statusColor[b.status]}`}>{statusLabel[b.status]}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Link href="/admin/reports" className="card flex items-center gap-3 p-5 transition hover:-translate-y-0.5 hover:shadow-lift"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary"><BarChart3 size={20} /></span><span className="flex-1"><span className="block font-display font-bold">Laporan & Ekspor CSV</span><span className="block text-xs text-slate">Unduh ringkasan transaksi dan biaya operasional.</span></span><ArrowUpRight size={18} className="text-primary" /></Link>
    </div>
  );
}
