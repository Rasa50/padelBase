"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { addDays, rupiah, todayWIB } from "@/lib/utils";

type Tab = "courts" | "pricing" | "promos" | "expenses" | "frames";

const tabs: { id: Tab; label: string }[] = [
  { id: "courts", label: "Lapangan" },
  { id: "pricing", label: "Harga" },
  { id: "promos", label: "Promo" },
  { id: "expenses", label: "Biaya Ops" },
  { id: "frames", label: "Photobooth" },
];

const createConfig: Record<Tab, { url: string; kind?: string }> = {
  courts: { url: "/api/admin/courts", kind: "court" },
  pricing: { url: "/api/admin/courts", kind: "price" },
  promos: { url: "/api/admin/promos" },
  expenses: { url: "/api/admin/expenses" },
  frames: { url: "/api/admin/courts", kind: "frame" },
};

const editUrls: Partial<Record<Tab, string>> = {
  pricing: "/api/admin/pricing",
  promos: "/api/admin/promos",
  expenses: "/api/admin/expenses",
};

export default function AdminDataPage() {
  const [tab, setTab] = useState<Tab>("courts");
  const [data, setData] = useState<any>({ courts: [], pricing: [], frames: [], promos: [], expenses: [] });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState<any>({});
  const [editing, setEditing] = useState<{ tab: Tab; id: number } | null>(null);

  function load() {
    Promise.all([
      fetch("/api/admin/courts").then((r) => r.json()),
      fetch("/api/admin/promos").then((r) => r.json()),
      fetch("/api/admin/expenses").then((r) => r.json()),
    ]).then(([a, b, c]) => setData({ courts: a.courts || [], pricing: a.pricing || [], frames: a.frames || [], promos: b.promos || [], expenses: c.expenses || [] }))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  function reset() {
    setForm({});
    setEditing(null);
    setMessage("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (tab === "frames") return;
    setMessage("");
    const url = editUrls[tab] && editing ? `${editUrls[tab]}/${editing.id}` : createConfig[tab].url;
    const payload = { ...form, kind: editing ? undefined : createConfig[tab].kind };
    const res = await fetch(url, {
      method: editing && editUrls[tab] ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) { setMessage(json.error || "Gagal menyimpan."); return; }
    setMessage(editing ? "Data berhasil diperbarui." : "Data berhasil disimpan.");
    reset();
    load();
  }

  function edit(row: any) {
    setEditing({ tab, id: row.id });
    setMessage("");
    setForm({
      label: row.label || "",
      code: row.code || "",
      type: row.type || "percent",
      value: row.value ?? "",
      minAmount: row.min_amount ?? 0,
      startDate: row.start_date || "",
      endDate: row.end_date || "",
      usageLimit: row.usage_limit ?? 100,
      dayType: row.day_type || "weekday",
      startTime: row.start_time || "",
      endTime: row.end_time || "",
      price: row.price ?? "",
      category: row.category || "",
      amount: row.amount ?? "",
      date: row.expense_date || "",
      note: row.note || "",
    });
  }

  async function remove(row: any) {
    const url = editUrls[tab];
    if (!url || !confirm(`Hapus data ini?`)) return;
    setMessage("");
    const res = await fetch(`${url}/${row.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) { setMessage(json.error || "Gagal menghapus."); return; }
    setMessage("Data berhasil dihapus.");
    if (editing?.id === row.id) reset();
    load();
  }

  const input = (key: string, placeholder: string, type = "text", min?: string | number) => (
    <input className="input" type={type} placeholder={placeholder} min={min} value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
  );

  const editable = Boolean(editUrls[tab]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Input Data Bisnis</h2>
        <p className="text-sm text-slate">Seluruh data venue diinput manual dan tersinkron ke seluruh sistem.</p>
      </div>

      {message && (
        <p className={`flex items-center gap-2 rounded-2xl bg-white p-3 text-sm font-bold ${message.includes("berhasil") ? "text-success" : "text-danger"}`}>
          {message.includes("berhasil") ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}{message}
        </p>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => { setTab(t.id); reset(); }} className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition ${tab === t.id ? "bg-primary text-white" : "border border-mist bg-white text-slate hover:border-primary"}`}>{t.label}</button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {tab === "frames" ? (
          <div className="card h-fit space-y-3 p-6">
            <div className="flex items-center gap-2 font-display text-lg font-bold"><Upload size={19} className="text-primary" /> Photobooth</div>
            <p className="text-sm text-slate">Kelola frame, unggah template, dan atur posisi teks skor/tim pada halaman pengaturan photobooth.</p>
            <Link href="/admin/photobooth" className="btn-primary w-full">Buka Pengaturan Photobooth</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="card h-fit space-y-4 p-6">
            <div className="flex items-center gap-2 font-display text-lg font-bold">
              {editing ? <Pencil size={19} className="text-primary" /> : <Plus size={19} className="text-primary" />}
              {editing ? "Edit" : "Tambah"} {tabs.find((t) => t.id === tab)?.label}
            </div>
            {tab === "courts" && <><div><label className="label">Nama lapangan</label>{input("name", "Court 4")}</div><div><label className="label">Deskripsi</label>{input("description", "Lapangan dengan pencahayaan LED")}</div><div><label className="label">Permukaan</label>{input("surface", "Sintetis")}</div></>}
            {tab === "pricing" && <><div><label className="label">Label aturan</label>{input("label", "Jam Sepi")}</div><div><label className="label">Hari</label><select className="input" value={form.dayType ?? "weekday"} onChange={(e) => setForm({ ...form, dayType: e.target.value })}><option value="weekday">Weekday</option><option value="weekend">Weekend</option></select></div><div className="grid grid-cols-2 gap-3"><div><label className="label">Mulai</label>{input("startTime", "06:00")}</div><div><label className="label">Selesai</label>{input("endTime", "15:00")}</div></div><div><label className="label">Harga / jam</label>{input("price", "90000", "number")}</div></>}
            {tab === "promos" && <><div><label className="label">Kode</label>{input("code", "HEMAT20")}</div><div><label className="label">Label</label>{input("label", "Diskon 20%")}</div><div className="grid grid-cols-2 gap-3"><div><label className="label">Tipe</label><select className="input" value={form.type ?? "percent"} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="percent">Persen</option><option value="fixed">Nominal</option></select></div><div><label className="label">Nilai</label>{input("value", "20", "number", 1)}</div></div><div className="grid grid-cols-2 gap-3"><div><label className="label">Min. transaksi</label>{input("minAmount", "0", "number", 0)}</div><div><label className="label">Maks. pakai</label>{input("usageLimit", "100", "number", 1)}</div></div><div className="grid grid-cols-2 gap-3"><div><label className="label">Mulai</label>{input("startDate", "", "date", editing ? undefined : todayWIB())}</div><div><label className="label">Selesai</label>{input("endDate", "", "date", addDays(form.startDate || todayWIB(), 1))}</div></div></>}
            {tab === "expenses" && <><div><label className="label">Kategori</label>{input("category", "Listrik")}</div><div><label className="label">Nominal</label>{input("amount", "500000", "number")}</div><div><label className="label">Tanggal</label>{input("date", "", "date")}</div><div><label className="label">Catatan</label>{input("note", "Opsional")}</div></>}
            <div className="flex gap-2">
              <button className="btn-primary flex-1">{editing ? "Perbarui" : "Simpan"}</button>
              {editing && <button type="button" onClick={reset} className="btn-ghost !min-h-[48px] !px-4 !text-xs">Batal</button>}
            </div>
          </form>
        )}

        <div className="card overflow-hidden">
          {loading ? <div className="flex justify-center py-14"><Loader2 className="animate-spin text-primary" /></div> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-cloud text-xs uppercase text-slate"><tr>
                  {(tab === "courts" ? ["Lapangan", "Deskripsi", "Permukaan"] : tab === "pricing" ? ["Label", "Hari", "Jam", "Harga"] : tab === "promos" ? ["Kode", "Label", "Nilai", "Terpakai"] : tab === "expenses" ? ["Kategori", "Tanggal", "Catatan", "Nominal"] : ["Frame", "Template", "Tema", "Status"]).concat("Aksi").map((h) => <th key={h} className="px-6 py-3">{h}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-mist">
                  {data[tab === "courts" ? "courts" : tab === "pricing" ? "pricing" : tab === "promos" ? "promos" : tab === "expenses" ? "expenses" : "frames"].map((r: any, i: number) => (
                    <tr key={r.id || i} className="hover:bg-cloud/50">
                      {tab === "courts" && <><td className="px-6 py-4 font-bold">{r.name}</td><td className="px-6 py-4 text-slate">{r.description || "-"}</td><td className="px-6 py-4">{r.surface}</td></>}
                      {tab === "pricing" && <><td className="px-6 py-4 font-bold">{r.label}</td><td className="px-6 py-4 capitalize">{r.day_type}</td><td className="px-6 py-4 tabular">{r.start_time}–{r.end_time}</td><td className="px-6 py-4 font-bold">{rupiah(r.price)}</td></>}
                      {tab === "promos" && <><td className="px-6 py-4 font-bold">{r.code}</td><td className="px-6 py-4">{r.label}</td><td className="px-6 py-4">{r.type === "percent" ? `${r.value}%` : rupiah(r.value)}</td><td className="px-6 py-4">{r.used}/{r.usage_limit}</td></>}
                      {tab === "expenses" && <><td className="px-6 py-4 font-bold">{r.category}</td><td className="px-6 py-4">{r.expense_date}</td><td className="px-6 py-4 text-slate">{r.note || "-"}</td><td className="px-6 py-4 font-bold">{rupiah(r.amount)}</td></>}
                      {tab === "frames" && <>
                        <td className="px-6 py-4 font-bold">{r.name}</td>
                        <td className="px-6 py-4">{r.image ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={r.image} alt={`Template ${r.name}`} className="h-12 w-12 rounded-lg object-contain" />
                        ) : <span className="text-xs text-slate">Warna tema</span>}</td>
                        <td className="px-6 py-4 capitalize">{r.theme}</td>
                        <td className="px-6 py-4"><span className={`chip ${r.active ? "bg-success/15 text-[#0a7d5b]" : "bg-cloud text-slate"}`}>{r.active ? "Aktif" : "Nonaktif"}</span></td>
                      </>}
                      <td className="px-6 py-4">
                        {editable ? (
                          <div className="flex gap-1">
                            <button onClick={() => edit(r)} aria-label="Edit" className="rounded-lg p-1.5 text-slate hover:bg-cloud hover:text-primary"><Pencil size={15} /></button>
                            <button onClick={() => remove(r)} aria-label="Hapus" className="rounded-lg p-1.5 text-slate hover:bg-danger/10 hover:text-danger"><Trash2 size={15} /></button>
                          </div>
                        ) : tab === "frames" ? (
                          <Link href="/admin/photobooth" className="text-xs font-bold text-primary hover:underline">Kelola</Link>
                        ) : <span className="text-xs text-slate">-</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
