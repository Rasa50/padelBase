"use client";

import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, Wallet, Receipt, TrendingUp, Loader2 } from "lucide-react";
import { rupiah } from "@/lib/utils";

export default function ReportsPage() {
  const [data, setData] = useState<any>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetch("/api/admin/reports").then((r) => r.json()).then(setData).finally(() => setLoading(false)); }, []);

  function exportCsv() {
    if (!data) return;
    const rows = [
      ["Kode", "Tanggal", "Jam", "Pelanggan", "Lapangan", "Kanal", "Status", "Metode", "Total"],
      ...data.bookings.map((b: any) => [b.code, b.booking_date, b.start_time, b.customer_name, b.court, b.channel, b.status, b.payment_method || "-", b.total]),
      [], ["Kategori Biaya", "Tanggal", "Catatan", "Nominal"],
      ...data.expenses.map((e: any) => [e.category, e.expense_date, e.note || "-", e.amount]),
    ];
    const csv = rows.map((row: any[]) => row.map((cell: any) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-padelbase-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={30} /></div>;

  const bookings = data.bookings.filter((b: any) => !filter || `${b.code} ${b.customer_name} ${b.court}`.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-display text-2xl font-bold">Laporan & Ekspor</h2><p className="text-sm text-slate">Ringkasan transaksi dan biaya operasional venue.</p></div>
        <button onClick={exportCsv} className="btn-primary !min-h-[48px] !text-sm"><Download size={17} /> Ekspor CSV</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-6"><Wallet size={20} className="text-primary" /><p className="mt-3 text-xs font-bold uppercase text-slate">Omzet</p><p className="mt-1 font-display text-2xl font-bold tabular">{rupiah(data.revenue)}</p></div>
        <div className="card p-6"><Receipt size={20} className="text-energy" /><p className="mt-3 text-xs font-bold uppercase text-slate">Biaya Operasional</p><p className="mt-1 font-display text-2xl font-bold tabular">{rupiah(data.cost)}</p></div>
        <div className="card p-6"><TrendingUp size={20} className="text-success" /><p className="mt-3 text-xs font-bold uppercase text-slate">Laba Kotor</p><p className="mt-1 font-display text-2xl font-bold tabular">{rupiah(data.profit)}</p></div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold"><FileSpreadsheet size={19} className="text-primary" /> Transaksi</h3>
          <input className="input max-w-xs !min-h-[46px]" placeholder="Cari kode / pelanggan / lapangan" value={filter} onChange={(event) => setFilter(event.target.value)} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-cloud text-xs uppercase text-slate"><tr><th className="px-6 py-3">Kode</th><th className="px-6 py-3">Tanggal</th><th className="px-6 py-3">Pelanggan</th><th className="px-6 py-3">Lapangan</th><th className="px-6 py-3">Kanal</th><th className="px-6 py-3">Status</th><th className="px-6 py-3">Total</th></tr></thead>
            <tbody className="divide-y divide-mist">
              {bookings.map((b: any) => <tr key={b.code} className="hover:bg-cloud/50"><td className="px-6 py-4 font-bold">{b.code}</td><td className="px-6 py-4">{b.booking_date}</td><td className="px-6 py-4">{b.customer_name}</td><td className="px-6 py-4">{b.court}</td><td className="px-6 py-4 capitalize">{b.channel}</td><td className="px-6 py-4 capitalize">{b.status.replace("_", " ")}</td><td className="px-6 py-4 font-bold tabular">{rupiah(b.total)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="p-5 sm:p-6"><h3 className="font-display text-lg font-bold">Biaya Operasional</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="bg-cloud text-xs uppercase text-slate"><tr><th className="px-6 py-3">Kategori</th><th className="px-6 py-3">Tanggal</th><th className="px-6 py-3">Catatan</th><th className="px-6 py-3">Nominal</th></tr></thead>
            <tbody className="divide-y divide-mist">
              {data.expenses.map((e: any, i: number) => <tr key={i} className="hover:bg-cloud/50"><td className="px-6 py-4 font-bold">{e.category}</td><td className="px-6 py-4">{e.expense_date}</td><td className="px-6 py-4 text-slate">{e.note || "-"}</td><td className="px-6 py-4 font-bold tabular">{rupiah(e.amount)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
