"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, GripVertical, Loader2, Pencil, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { defaultOverlayFields, normalizeOverlay, type OverlayConfig, type OverlayField, type OverlayKey } from "@/lib/photobooth";

type FrameRow = {
  id: number;
  name: string;
  theme: string;
  image: string | null;
  active: boolean;
  overlay: OverlayConfig;
};

type Size = { width: number; height: number };

const themeColors: Record<string, string> = { lime: "#C6F432", blue: "#1E6BFF", orange: "#FF6B2C" };
const emptyForm = { name: "", theme: "lime", image: undefined as string | undefined, imageName: "" };

export default function AdminPhotoboothPage() {
  const [frames, setFrames] = useState<FrameRow[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [previewSize, setPreviewSize] = useState<Size>({ width: 1080, height: 1350 });
  const [form, setForm] = useState<any>({ ...emptyForm });
  const [overlay, setOverlay] = useState<OverlayConfig>(normalizeOverlay(null));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const previewRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ key: OverlayKey; pointerId: number } | null>(null);

  const load = useCallback(() => {
    fetch("/api/admin/photobooth")
      .then((response) => {
        if (response.status === 403) throw new Error("Akses ditolak. Hubungi owner atau manager untuk mengatur frame.");
        if (!response.ok) throw new Error("Gagal memuat frame photobooth.");
        return response.json();
      })
      .then((data: { frames?: FrameRow[] }) => {
        const list = data.frames || [];
        setFrames(list);
        setActiveId((current) => current ?? list[0]?.id ?? null);
      })
      .catch((error: Error) => setMessage(error?.message || "Gagal memuat frame photobooth."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    if (isNew) return;
    const frame = frames.find((item) => item.id === activeId);
    if (!frame) return;
    setOverlay(normalizeOverlay(frame.overlay));
    setForm({ name: frame.name, theme: frame.theme, image: undefined, imageName: frame.image ? "Template tersimpan" : "" });
  }, [activeId, frames, isNew]);

  const active = frames.find((frame) => frame.id === activeId);

  function selectFrame(frame: FrameRow) {
    setIsNew(false);
    setActiveId(frame.id);
    setMessage("");
  }

  function startNew() {
    setIsNew(true);
    setActiveId(null);
    setForm({ ...emptyForm });
    setOverlay(normalizeOverlay(null));
    setMessage("");
  }

  function updateField(key: OverlayKey, patch: Partial<OverlayField>) {
    setOverlay((current) => ({ fields: current.fields.map((field) => (field.key === key ? { ...field, ...patch } : field)) }));
  }

  function startDrag(event: React.PointerEvent, key: OverlayKey) {
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    dragRef.current = { key, pointerId: event.pointerId };
  }

  function moveDrag(event: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const rect = previewRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    updateField(drag.key, { x, y });
  }

  function endDrag(event: React.PointerEvent) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    dragRef.current = null;
  }

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setMessage("Ukuran template maksimal 4 MB.");
      setForm((current: any) => ({ ...current, image: undefined, imageName: "" }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((current: any) => ({ ...current, image: String(reader.result), imageName: file.name }));
    reader.readAsDataURL(file);
  }

  async function save() {
    setMessage("");
    const name = String(form.name || "").trim();
    if (!name) { setMessage("Nama frame wajib diisi."); return; }
    setSaving(true);
    try {
      const payload: any = { name, theme: form.theme, overlay };
      if (!isNew && active) payload.id = active.id;
      if (form.image !== undefined) payload.image = form.image;
      const response = await fetch("/api/admin/photobooth", {
        method: isNew || !active ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) { setMessage(json.error || "Gagal menyimpan frame."); return; }
      setFrames(json.frames || []);
      setMessage("Frame dan posisi overlay berhasil disimpan.");
      setIsNew(false);
      const saved = (json.frames || []).find((frame: FrameRow) => frame.name === name);
      if (saved) setActiveId(saved.id);
    } catch {
      setMessage("Gagal menyimpan frame.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(frame: FrameRow) {
    const response = await fetch("/api/admin/photobooth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: frame.id, active: !frame.active }),
    });
    if (response.ok) setFrames((await response.json()).frames || []);
  }

  async function remove(frame: FrameRow) {
    if (!confirm(`Hapus frame "${frame.name}"? Riwayat yang memakai frame ini tetap tersimpan tanpa frame.`)) return;
    const response = await fetch("/api/admin/photobooth", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: frame.id }),
    });
    if (!response.ok) { setMessage("Gagal menghapus frame."); return; }
    setFrames((await response.json()).frames || []);
    if (activeId === frame.id) startNew();
  }

  const previewImage = isNew ? form.image : active?.image;

  useEffect(() => {
    if (!previewImage) { setPreviewSize({ width: 1080, height: 1350 }); return; }
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled || !image.naturalWidth || !image.naturalHeight) return;
      setPreviewSize({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.src = previewImage;
    return () => { cancelled = true; };
  }, [previewImage]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Pengaturan Photobooth</h2>
        <p className="text-sm text-slate">Kelola frame/template, lalu geser teks skor, tim, dan info pertandingan ke posisi yang diinginkan. Data sistem akan ditimpa ke posisi tersebut saat hasil dibuat.</p>
      </div>

      {message && (
        <p className={`flex items-center gap-2 rounded-2xl bg-white p-3 text-sm font-bold ${message.includes("berhasil") ? "text-success" : "text-danger"}`}>
          {message.includes("berhasil") ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}{message}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-primary" size={28} /></div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="card h-fit space-y-4 p-6">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-lg font-bold">Frame</p>
              <button onClick={startNew} className="btn-outline !min-h-[40px] !px-3 !text-xs"><Plus size={15} /> Baru</button>
            </div>
            <div className="max-h-[240px] space-y-2 overflow-y-auto pr-1">
              {frames.map((frame) => (
                <div key={frame.id} className={`flex items-center gap-2 rounded-2xl border p-2.5 ${activeId === frame.id && !isNew ? "border-primary bg-primary/5" : "border-mist"}`}>
                  <button onClick={() => selectFrame(frame)} className="min-w-0 flex-1 text-left">
                    <p className="truncate text-sm font-bold">{frame.name}</p>
                    <p className="text-[11px] text-slate">{frame.image ? "Ada template" : "Warna tema"} · {frame.active ? "Aktif" : "Nonaktif"}</p>
                  </button>
                  <button onClick={() => selectFrame(frame)} aria-label={`Edit ${frame.name}`} className="rounded-lg p-1.5 text-slate hover:bg-cloud hover:text-primary"><Pencil size={15} /></button>
                  <button onClick={() => toggleActive(frame)} className={`rounded-lg px-2 py-1 text-[10px] font-bold ${frame.active ? "bg-success/15 text-success" : "bg-cloud text-slate"}`}>{frame.active ? "Aktif" : "Off"}</button>
                  <button onClick={() => remove(frame)} aria-label={`Hapus ${frame.name}`} className="rounded-lg p-1.5 text-slate hover:bg-danger/10 hover:text-danger"><Trash2 size={15} /></button>
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t border-mist pt-4">
              <p className="text-xs font-bold uppercase text-slate">{isNew ? "Tambah frame" : `Edit: ${active?.name ?? ""}`}</p>
              <div><label className="label">Nama frame</label><input className="input" placeholder="Champion Gold" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div>
                <label className="label">Tema</label>
                <select className="input" value={form.theme ?? "lime"} onChange={(e) => setForm({ ...form, theme: e.target.value })}>
                  <option value="lime">Lime</option><option value="blue">Blue</option><option value="orange">Orange</option>
                </select>
              </div>
              <div>
                <label className="label">Template</label>
                <label className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-mist px-3 text-xs font-bold text-slate hover:border-primary hover:text-primary">
                  <Upload size={16} /> {form.imageName || "Pilih PNG/JPG/WebP"}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
                </label>
                {form.image && (
                  <div className="mt-2 rounded-2xl border border-mist bg-cloud p-2">
                    <p className="truncate text-[11px] text-slate">{form.imageName}</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={form.image} alt="Pratinjau template" className="mx-auto mt-2 max-h-24 object-contain" />
                  </div>
                )}
                {!isNew && active?.image && form.image === undefined && (
                  <button onClick={() => setForm((current: any) => ({ ...current, image: "", imageName: "" }))} className="mt-2 text-[11px] font-bold text-danger">Hapus template</button>
                )}
              </div>
              <button onClick={save} disabled={saving} className="btn-primary w-full">{saving ? "Menyimpan..." : "Simpan Frame"}</button>
            </div>
          </div>

          <div className="card space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-lg font-bold">Posisi Teks Otomatis</p>
                <p className="text-xs text-slate">Geser label ke posisi pada template. Teks akan diisi sistem dari data pertandingan.</p>
              </div>
              <span className="chip bg-cloud text-slate">Rasio template: {previewSize.width} × {previewSize.height}</span>
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div
                ref={previewRef}
                className="relative mx-auto w-full max-w-sm overflow-hidden rounded-2xl bg-ink shadow-lift"
                style={{ aspectRatio: `${previewSize.width} / ${previewSize.height}`, maxHeight: "62vh" }}
              >
                {previewImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewImage} alt="Template photobooth" className="absolute inset-0 h-full w-full" style={{ objectFit: "fill" }} />
                ) : (
                  <div className="absolute inset-0" style={{ backgroundColor: themeColors[form.theme] || themeColors.lime }} />
                )}
                <div className="pointer-events-none absolute inset-0 border-2 border-white/30" />
                {overlay.fields.map((field) => (
                  <button
                    key={field.key}
                    type="button"
                    onPointerDown={(event) => startDrag(event, field.key)}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    className={`absolute flex -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold shadow-lg ${field.visible ? "bg-white text-ink" : "bg-white/50 text-slate"}`}
                    style={{ left: `${field.x * 100}%`, top: `${field.y * 100}%` }}
                  >
                    <GripVertical size={13} /> {field.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                <button onClick={() => setOverlay(normalizeOverlay(null))} className="btn-ghost w-full !min-h-[44px] !text-xs"><RotateCcw size={14} /> Reset posisi</button>
                {overlay.fields.map((field) => (
                  <div key={field.key} className="rounded-2xl border border-mist p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold">{field.label}</p>
                      <button onClick={() => updateField(field.key, { visible: !field.visible })} className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${field.visible ? "bg-success/15 text-success" : "bg-cloud text-slate"}`}>{field.visible ? "Tampil" : "Sembunyi"}</button>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-[10px] text-slate">Ukuran</span>
                      <input type="range" min={14} max={140} value={field.size} onChange={(e) => updateField(field.key, { size: Number(e.target.value) })} className="h-1 flex-1 accent-primary" />
                      <span className="w-7 text-right text-[10px] tabular">{field.size}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <input type="color" value={field.color} onChange={(e) => updateField(field.key, { color: e.target.value })} className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0" aria-label={`Warna ${field.label}`} />
                      <select className="input !min-h-[32px] !py-1 !text-[11px]" value={field.align} onChange={(e) => updateField(field.key, { align: e.target.value as OverlayField["align"] })}>
                        <option value="left">Kiri</option><option value="center">Tengah</option><option value="right">Kanan</option>
                      </select>
                    </div>
                  </div>
                ))}
                <button onClick={save} disabled={saving} className="btn-accent w-full !min-h-[48px] !text-sm">{saving ? "Menyimpan..." : "Simpan Posisi"}</button>
              </div>
            </div>
            <p className="text-[11px] text-slate">Default posisi: {defaultOverlayFields.map((field) => field.label).join(", ")}. Perubahan hanya berlaku untuk frame yang dipilih.</p>
          </div>
        </div>
      )}
    </div>
  );
}
