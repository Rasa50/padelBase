"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera, Download, X, RefreshCw, AlertCircle, Share2, Check,
  VideoOff, Images, Type, ArrowRight, Clock, Crop, Move,
} from "lucide-react";
import PhotoAdjust from "@/components/PhotoAdjust";
import {
  defaultPhotoAdjustment, drawAdjustedCover, normalizeAdjustment,
  normalizeOverlay, overlayValue, type OverlayConfig, type PhotoAdjustment, type PhotoRect,
} from "@/lib/photobooth";

type Match = {
  id: number;
  party_code: string;
  team_a: string;
  team_b: string;
  score_a: number;
  score_b: number;
  booking_date: string;
  court_name: string;
};

type Frame = { id: number; name: string; color: string; image?: string | null; overlay?: OverlayConfig };
type Layout = "strip" | "collage" | "single";
type Facing = "environment" | "user";
type Size = { width: number; height: number };
type Step = "explain" | "camera" | "adjust" | "review" | "result";

const themeColors: Record<string, string> = {
  lime: "#C6F432",
  blue: "#1E6BFF",
  orange: "#FF6B2C",
};

const fallbackFrames: Frame[] = [
  { id: 1, name: "Victory Lime", color: themeColors.lime },
  { id: 2, name: "Court Blue", color: themeColors.blue },
  { id: 3, name: "Sunset Energy", color: themeColors.orange },
];

const shotTarget: Record<Layout, number> = { strip: 3, collage: 2, single: 1 };

const defaultSize: Size = { width: 1080, height: 1350 };

type Slot = { x: number; y: number; width: number; height: number };
type CachedAssets = {
  shots: string[];
  frameImage?: string | null;
  size: Size;
  images: HTMLImageElement[];
  template: HTMLImageElement | null;
  slots: Slot[];
};

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
}

function findTransparentSlots(image: HTMLImageElement, width: number, height: number): Slot[] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  ctx.drawImage(image, 0, 0, width, height);

  const pixels = ctx.getImageData(0, 0, width, height).data;
  const step = 8;
  const columns = Math.ceil(width / step);
  const rows = Math.ceil(height / step);
  const transparent = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = Math.min(column * step + step / 2, width - 1);
      const y = Math.min(row * step + step / 2, height - 1);
      transparent[row * columns + column] = pixels[(y * width + x) * 4 + 3] < 32 ? 1 : 0;
    }
  }

  const seen = new Uint8Array(columns * rows);
  const slots: Slot[] = [];
  for (let start = 0; start < transparent.length; start++) {
    if (!transparent[start] || seen[start]) continue;
    const queue = [start];
    seen[start] = 1;
    let minColumn = columns;
    let maxColumn = 0;
    let minRow = rows;
    let maxRow = 0;
    let count = 0;
    while (queue.length) {
      const cell = queue.pop() as number;
      const column = cell % columns;
      const row = Math.floor(cell / columns);
      minColumn = Math.min(minColumn, column);
      maxColumn = Math.max(maxColumn, column);
      minRow = Math.min(minRow, row);
      maxRow = Math.max(maxRow, row);
      count++;
      const neighbors = [cell - 1, cell + 1, cell - columns, cell + columns];
      for (const neighbor of neighbors) {
        if (neighbor < 0 || neighbor >= transparent.length) continue;
        if ((neighbor === cell - 1 && column === 0) || (neighbor === cell + 1 && column === columns - 1)) continue;
        if (!seen[neighbor] && transparent[neighbor]) {
          seen[neighbor] = 1;
          queue.push(neighbor);
        }
      }
    }
    const slotWidth = (maxColumn - minColumn + 1) * step;
    const slotHeight = (maxRow - minRow + 1) * step;
    if (count < 40 || slotWidth < 160 || slotHeight < 160) continue;
    if (minColumn < 2 || minRow < 2 || maxColumn > columns - 3 || maxRow > rows - 3) continue;
    slots.push({ x: minColumn * step, y: minRow * step, width: Math.min(slotWidth, width - minColumn * step), height: Math.min(slotHeight, height - minRow * step) });
  }
  return slots.sort((a, b) => b.width * b.height - a.width * a.height);
}

export default function Photobooth({ matches, full = false }: { matches: Match[]; full?: boolean }) {
  const [frames, setFrames] = useState<Frame[]>(fallbackFrames);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("explain");
  const [error, setError] = useState("");
  const [frame, setFrame] = useState<Frame>(fallbackFrames[0]);
  const [match, setMatch] = useState<Match | null>(matches[0] ?? null);
  const layout: Layout = "strip";
  const [renderSize, setRenderSize] = useState<Size>(defaultSize);
  const [typography, setTypography] = useState(true);
  const [facing, setFacing] = useState<Facing>("environment");
  const [cameraCount, setCameraCount] = useState<number | null>(null);
  const [slotCount, setSlotCount] = useState(0);
  const [hasStream, setHasStream] = useState(false);
  const [starting, setStarting] = useState(false);
  const [shots, setShots] = useState<string[]>([]);
  const [adjustments, setAdjustments] = useState<PhotoAdjustment[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState<PhotoAdjustment>(defaultPhotoAdjustment);
  const [editorPreview, setEditorPreview] = useState<string | null>(null);
  const [editorSlot, setEditorSlot] = useState<PhotoRect | null>(null);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [timerSeconds, setTimerSeconds] = useState(3);
  const [countdown, setCountdown] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [storedPhoto, setStoredPhoto] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<any[]>([]);
  const [savedVersion, setSavedVersion] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const remainingRef = useRef(0);
  const assetsRef = useRef<CachedAssets | null>(null);
  const [permission, setPermission] = useState<"prompt" | "granted" | "denied" | "unsupported" | "unknown">("unknown");

  const setVideo = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (node && streamRef.current) {
      node.srcObject = streamRef.current;
      node.play().catch(() => {});
    }
  }, []);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setHasStream(false);
  }, []);

  const clearCountdown = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    remainingRef.current = 0;
    setCountdown(0);
  }, []);

  useEffect(() => () => {
    stopStream();
    clearCountdown();
  }, [stopStream, clearCountdown]);

  useEffect(() => {
    fetch("/api/frames")
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: { frames?: { id: number; name: string; theme: string; image?: string | null; overlay?: unknown }[] }) => {
        const list = (data.frames || []).map((item) => ({
          id: item.id,
          name: item.name,
          color: themeColors[item.theme] || themeColors.lime,
          image: item.image,
          overlay: normalizeOverlay(item.overlay),
        }));
        if (!list.length) return;
        setFrames(list);
        setFrame((current) => list.find((item) => item.id === current.id) || list[0]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setSlotCount(0);
    if (!frame.image) {
      setRenderSize(defaultSize);
      return;
    }
    loadImage(frame.image)
      .then((image) => {
        if (cancelled) return;
        const width = image.naturalWidth || defaultSize.width;
        const height = image.naturalHeight || defaultSize.height;
        setRenderSize({ width, height });
        setSlotCount(findTransparentSlots(image, width, height).length);
      })
      .catch(() => {
        if (!cancelled) {
          setRenderSize(defaultSize);
          setSlotCount(0);
        }
      });
    return () => { cancelled = true; };
  }, [frame.image]);

  useEffect(() => {
    if (!full) return;
    fetch("/api/photobooth")
      .then((response) => (response.ok ? response.json() : { sessions: [] }))
      .then((data: { sessions?: any[] }) => setSaved(data.sessions || []))
      .catch(() => {});
  }, [full, savedVersion]);

  const checkPermission = useCallback(async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setPermission("unsupported");
      return;
    }
    try {
      const status = await navigator.permissions.query({ name: "camera" as PermissionName });
      setPermission(status.state as "prompt" | "granted" | "denied");
      status.onchange = () => setPermission(status.state as "prompt" | "granted" | "denied");
    } catch {
      setPermission("prompt");
    }
  }, []);

  useEffect(() => {
    if (open) checkPermission();
  }, [open, checkPermission]);

  useEffect(() => {
    if (!open || step !== "camera" || !navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices.enumerateDevices()
      .then((devices) => setCameraCount(devices.filter((device) => device.kind === "videoinput").length))
      .catch(() => setCameraCount(null));
  }, [open, step]);

  const attachStream = useCallback((stream: MediaStream) => {
    stopStream();
    streamRef.current = stream;
    setHasStream(true);
    const video = videoRef.current;
    if (video) {
      video.srcObject = stream;
      video.play().catch(() => {});
    }
    setPermission("granted");
  }, [stopStream]);

  const startCamera = useCallback(async (mode: Facing, allowFallback = true): Promise<boolean> => {
    setStarting(true);
    setError("");
    stopStream();
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermission("unsupported");
      setError("Browser tidak mendukung kamera. Kamu tetap bisa pakai latar grafis.");
      setStep("camera");
      setStarting(false);
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      setFacing(mode);
      setStep("camera");
      attachStream(stream);
      setStarting(false);
      return true;
    } catch (err: any) {
      const name = err?.name;
      if (allowFallback && name !== "NotAllowedError" && name !== "PermissionDeniedError") {
        try {
          const fallback = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          setStep("camera");
          attachStream(fallback);
          setStarting(false);
          return true;
        } catch { /* lanjut ke pesan error */ }
      }
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setPermission("denied");
        setError("Izin kamera ditolak. Aktifkan izin di browser, atau pakai latar grafis.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setError("Kamera tidak ditemukan pada perangkat ini.");
      } else {
        setError("Kamera tidak bisa dibuka. Kamu tetap bisa pakai latar grafis.");
      }
      setStep("camera");
      setStarting(false);
      return false;
    }
  }, [attachStream, stopStream]);

  const captureShot = useCallback(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const video = videoRef.current;
    if (video && video.videoWidth && streamRef.current) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.save();
      if (facing === "user") {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    } else {
      canvas.width = renderSize.width;
      canvas.height = renderSize.height;
      const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      gradient.addColorStop(0, "#1E6BFF");
      gradient.addColorStop(1, "#0B1F3A");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const index = shots.length;
    setShots((current) => [...current, canvas.toDataURL("image/jpeg", 0.9)]);
    setAdjustments((current) => [...current, defaultPhotoAdjustment]);
    setEditingIndex(index);
    setDraft(defaultPhotoAdjustment);
    setError("");
    setStep("adjust");
  }, [facing, renderSize, shots.length]);

  function startCountdown() {
    if (starting || countdown > 0) return;
    clearCountdown();
    setError("");
    if (!timerEnabled) {
      captureShot();
      return;
    }
    remainingRef.current = timerSeconds;
    setCountdown(timerSeconds);
    timerRef.current = setInterval(() => {
      remainingRef.current -= 1;
      setCountdown(remainingRef.current);
      if (remainingRef.current <= 0) {
        clearCountdown();
        captureShot();
      }
    }, 1000);
  }

  function retakeShot() {
    clearCountdown();
    setShots((current) => current.slice(0, -1));
    setAdjustments((current) => current.slice(0, -1));
    setEditingIndex(null);
    setStep("camera");
  }

  const changeDraft = useCallback((value: PhotoAdjustment) => setDraft(normalizeAdjustment(value)), []);

  function saveAdjustment() {
    if (editingIndex === null) return;
    const index = editingIndex;
    setAdjustments((current) => current.map((item, position) => (position === index ? normalizeAdjustment(draft) : item)));
    setEditingIndex(null);
    setEditorPreview(null);
    setEditorSlot(null);
    setStep("review");
  }

  function skipAdjustment() {
    setEditingIndex(null);
    setEditorPreview(null);
    setEditorSlot(null);
    setStep("review");
  }

  function editShot(index: number) {
    setEditingIndex(index);
    setDraft(normalizeAdjustment(adjustments[index]));
    setStep("adjust");
  }

  function discardShot() {
    if (editingIndex === null) return;
    const index = editingIndex;
    setShots((current) => current.filter((_, position) => position !== index));
    setAdjustments((current) => current.filter((_, position) => position !== index));
    setEditingIndex(null);
    setStep("camera");
  }

  const loadAssets = useCallback(async () => {
    const cached = assetsRef.current;
    if (cached && cached.shots === shots && cached.frameImage === frame.image && cached.size === renderSize) return cached;
    const images = await Promise.all(shots.map(loadImage));
    const template = frame.image ? await loadImage(frame.image) : null;
    const slots = template ? findTransparentSlots(template, renderSize.width, renderSize.height) : [];
    const next = { shots, frameImage: frame.image, size: renderSize, images, template, slots };
    assetsRef.current = next;
    return next;
  }, [frame.image, renderSize, shots]);

  const renderCanvas = useCallback(async (usedAdjustments: PhotoAdjustment[]) => {
    const { images, template, slots } = await loadAssets();
    const canvas = document.createElement("canvas");
    canvas.width = renderSize.width;
    canvas.height = renderSize.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia.");

    const useTemplateSlots = slots.length > 0;
    if (useTemplateSlots && template) {
      ctx.drawImage(template, 0, 0, canvas.width, canvas.height);
    } else {
      ctx.fillStyle = "#0B1F3A";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const padding = 28;
    const gap = 12;
    const areaTop = 118;
    const areaHeight = canvas.height - areaTop - (typography ? 300 : 80);
    const panels: Slot[] = [];

    if (layout === "strip" || layout === "single") {
      const count = layout === "strip" ? 3 : 1;
      const height = (areaHeight - gap * (count - 1)) / count;
      for (let index = 0; index < count; index++) {
        panels.push({ x: padding, y: areaTop + index * (height + gap), width: canvas.width - padding * 2, height });
      }
    } else {
      const width = (canvas.width - padding * 2 - gap) / 2;
      for (let index = 0; index < 2; index++) {
        panels.push({ x: padding + index * (width + gap), y: areaTop, width, height: areaHeight });
      }
    }

    const targets = useTemplateSlots ? slots.slice(0, images.length) : panels;
    images.forEach((image, index) => {
      const target = targets[index];
      if (!target) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(target.x, target.y, target.width, target.height);
      ctx.clip();
      drawAdjustedCover(ctx, image, target, usedAdjustments[index]);
      ctx.restore();
    });

    if (template && !useTemplateSlots) {
      ctx.drawImage(template, 0, 0, canvas.width, canvas.height);
    }
    if (!template) {
      ctx.fillStyle = frame.color;
      ctx.fillRect(0, 0, canvas.width, 12);
      ctx.fillRect(0, canvas.height - 12, canvas.width, 12);
      ctx.fillRect(0, 0, 12, canvas.height);
      ctx.fillRect(canvas.width - 12, 0, 12, canvas.height);

      ctx.fillStyle = frame.color;
      ctx.font = "bold 40px Nunito, sans-serif";
      ctx.fillText("PADELBASE · PHOTOBOOTH", padding, 76);
    }

    if (typography) {
      const overlay = normalizeOverlay(frame.overlay);
      const scale = canvas.width / defaultSize.width;
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = 10 * scale;
      overlay.fields.forEach((field) => {
        if (!field.visible) return;
        const size = Math.round(field.size * scale);
        ctx.font = field.key === "score"
          ? `bold ${size}px Fredoka, sans-serif`
          : `bold ${size}px Nunito, sans-serif`;
        ctx.fillStyle = field.color;
        ctx.textAlign = field.align;
        ctx.fillText(overlayValue(field, match), field.x * canvas.width, field.y * canvas.height);
      });
      ctx.shadowBlur = 0;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }

    return { canvas, targets };
  }, [frame.color, frame.overlay, layout, loadAssets, match, renderSize, typography]);

  const compose = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const { canvas } = await renderCanvas(adjustments);
      const png = canvas.toDataURL("image/png");
      const compressed = canvas.toDataURL("image/jpeg", 0.82);
      setPhoto(png);
      setStoredPhoto(compressed);
      setShared(false);
      setStep("result");
      stopStream();

      try {
        await fetch("/api/photobooth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            matchId: match?.id ?? null,
            frameId: frame.id,
            layout,
            ratio: renderSize.width / renderSize.height > 0.7 ? "feed" : "story",
            typography,
            shots: shots.length,
            file: compressed,
          }),
        });
        setSavedVersion((value) => value + 1);
      } catch { /* sesi tetap tersedia untuk diunduh walau gagal disimpan */ }
    } catch {
      setError("Gagal menyusun foto. Coba ulangi sesi photobooth.");
    } finally {
      setSaving(false);
    }
  }, [adjustments, frame.id, layout, match, renderCanvas, renderSize, shots.length, stopStream, typography]);

  useEffect(() => {
    if (step !== "adjust" || editingIndex === null) {
      setEditorPreview(null);
      setEditorSlot(null);
      return;
    }
    let cancelled = false;
    renderCanvas(adjustments)
      .then(({ canvas, targets }) => {
        if (cancelled) return;
        setEditorSlot(targets[editingIndex] ?? null);
        setEditorPreview(canvas.toDataURL("image/png"));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [step, editingIndex, adjustments, renderCanvas]);

  function download() {
    if (!photo) return;
    const link = document.createElement("a");
    link.href = photo;
    link.download = `padelbase-photobooth-${Date.now()}.png`;
    link.click();
  }

  async function share() {
    if (!photo || !navigator.share || !navigator.canShare) {
      download();
      return;
    }
    try {
      const response = await fetch(photo);
      const blob = await response.blob();
      const file = new File([blob], "padelbase-photobooth.png", { type: "image/png" });
      if (!navigator.canShare({ files: [file] })) { download(); return; }
      await navigator.share({ files: [file], title: "Photobooth PadelBase", text: "Match day saya di PadelBase!" });
      setShared(true);
    } catch {
      download();
    }
  }

  function resetSession() {
    clearCountdown();
    setShots([]);
    setAdjustments([]);
    setEditingIndex(null);
    setDraft(defaultPhotoAdjustment);
    setEditorPreview(null);
    setEditorSlot(null);
    setPhoto(null);
    setStoredPhoto(null);
    setShared(false);
    setStep("explain");
  }

  function close() {
    clearCountdown();
    stopStream();
    setOpen(false);
    setStep("explain");
    setShots([]);
    setAdjustments([]);
    setEditingIndex(null);
    setDraft(defaultPhotoAdjustment);
    setEditorPreview(null);
    setEditorSlot(null);
    setPhoto(null);
    setStoredPhoto(null);
    setError("");
  }

  const target = slotCount || shotTarget[layout];

  return (
    <div className="card overflow-hidden">
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-3 sm:items-center">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-energy/10 text-energy"><Camera size={21} /></span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-bold sm:text-xl">{full ? "Pilih Frame" : "Photobooth"}</h3>
            <p className="text-xs text-slate sm:text-sm">{full ? "Pilih template, atur timer, lalu mulai sesi foto." : "Timer opsional, 1-3 foto, lalu jadi strip siap dibagikan."}</p>
          </div>
        </div>
        {full && <p className="mt-4 rounded-2xl bg-cloud px-4 py-3 text-xs leading-relaxed text-slate sm:text-sm">Foto diproses di perangkatmu. Pilih frame, ambil beberapa foto, lalu unduh atau bagikan hasilnya.</p>}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
          {frames.map((item) => (
            <button
              key={item.id}
              onClick={() => setFrame(item)}
              aria-pressed={frame.id === item.id}
              className={`flex min-h-[112px] flex-col items-center justify-center gap-2.5 rounded-2xl border-2 p-2.5 text-center text-[11px] font-bold transition sm:text-xs ${frame.id === item.id ? "border-primary bg-primary/5 text-primary" : "border-mist text-slate hover:border-primary/50"}`}
            >
              <span className="grid h-14 w-12 place-items-center overflow-hidden rounded-lg bg-ink/5">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt="" className="h-full w-full object-contain" />
                ) : (
                  <span className="h-5 w-5 rounded-full" style={{ background: item.color }} />
                )}
              </span>
              <span className="flex w-full items-center justify-center gap-1 px-0.5 leading-tight">
                <span className="line-clamp-2">{item.name}</span>
                {frame.id === item.id && <Check size={13} className="shrink-0" />}
              </span>
            </button>
          ))}
        </div>
        <button onClick={() => setOpen(true)} className="btn-primary mt-5 w-full sm:mt-6">Buka Photobooth</button>
      </div>

      {full && saved.length > 0 && (
        <div className="border-t border-mist px-5 py-5 sm:px-6">
          <p className="font-display font-bold">Sesi Tersimpan</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {saved.slice(0, 6).map((item) => (
              <div key={item.id} className="overflow-hidden rounded-2xl border border-mist bg-cloud">
                {item.file ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.file} alt={`Photobooth ${item.layout}`} className="h-28 w-full object-cover" />
                ) : (
                  <div className="grid h-28 place-items-center text-xs text-slate">Belum ada gambar</div>
                )}
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <p className="truncate text-[11px] text-slate capitalize">{item.layout} · {item.created_at}</p>
                  {item.file && (
                    <a href={item.file} download={`padelbase-photobooth-${item.id}.jpg`} className="text-primary" aria-label="Unduh hasil tersimpan">
                      <Download size={16} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/80 sm:items-center sm:p-4" onClick={close}>
          <div
            className="flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-lift sm:max-h-[92vh] sm:max-w-xl sm:rounded-[24px]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-mist px-5 py-4 sm:px-6 sm:py-5">
              <div>
                <h3 className="font-display text-lg font-bold sm:text-xl">Buat Photobooth</h3>
                <p className="text-[11px] text-slate sm:text-xs">
                  {step === "explain" ? "Langkah 1" : step === "camera" ? "Langkah 2" : step === "adjust" ? "Langkah 3" : step === "review" ? "Langkah 4" : "Selesai"} dari 5
                </p>
              </div>
              <button onClick={close} className="grid h-11 w-11 place-items-center rounded-full bg-cloud text-ink hover:bg-mist" aria-label="Tutup"><X size={21} /></button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 pb-6 sm:px-6 sm:py-6">
              {step === "explain" && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-primary/5 p-4 sm:p-5">
                    <Camera size={26} className="text-primary" />
                    <p className="mt-3 font-display font-bold">Kenapa kami butuh akses kamera?</p>
                    <p className="mt-2 text-sm text-slate">Photobooth mengambil {target} foto berurutan{timerEnabled ? ` dengan hitung mundur ${timerSeconds} detik` : " tanpa timer"}, lalu menyusunnya dengan frame dan skor pertandingan di perangkatmu. Setiap foto bisa kamu perbesar dan geser supaya pas di area slot template, lalu skor dan detail pertandingan dicetak di atasnya. Foto diproses di browser dan tidak diunggah mentah ke server.</p>
                  </div>
                  <div className={`rounded-2xl p-4 text-xs sm:text-sm ${
                    permission === "unsupported" ? "bg-danger/10 text-danger" :
                    permission === "denied" ? "bg-warning/15 text-[#8a5b00]" :
                    permission === "granted" ? "bg-success/10 text-[#0a7d5b]" : "bg-cloud text-slate"
                  }`}>
                    <div className="flex items-start gap-2">
                      {permission === "granted" ? <Check size={17} className="mt-0.5 shrink-0" /> : <AlertCircle size={17} className="mt-0.5 shrink-0" />}
                      <div>
                        <p className="font-bold">
                          {permission === "unsupported" ? "Kamera tidak tersedia di alamat ini" :
                           permission === "denied" ? "Izin kamera sedang diblokir" :
                           permission === "granted" ? "Izin kamera sudah aktif" : "Izin kamera akan diminta saat tombol ditekan"}
                        </p>
                        <p className="mt-1">
                          {permission === "unsupported" ? "Browser hanya mengizinkan kamera di HTTPS atau localhost. Buka lewat HTTPS, lalu cek ulang." :
                           permission === "denied" ? "Buka ikon gembok di address bar browser → Izin situs → Kamera → Izinkan, lalu muat ulang halaman." :
                           permission === "granted" ? "Kamera siap dipakai. Pilih kamera depan atau belakang di tampilan kamera nanti." : "Saat kamu menekan tombol di bawah, browser akan menampilkan dialog izin kamera."}
                        </p>
                        {(permission === "denied" || permission === "unsupported" || permission === "unknown") && (
                          <button onClick={checkPermission} className="mt-2 min-h-[40px] rounded-full border border-current/30 px-4 text-xs font-bold">Cek ulang izin</button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="label">Match</label>
                    <select className="input min-h-[52px]" value={match?.id ?? ""} onChange={(event) => setMatch(matches.find((item) => item.id === Number(event.target.value)) ?? null)}>
                      {matches.length ? matches.map((item) => <option key={item.id} value={item.id}>{item.team_a} vs {item.team_b} · {item.booking_date}</option>) : <option>Belum ada match</option>}
                    </select>
                  </div>
                  <div className="rounded-2xl bg-cloud px-4 py-3 text-xs text-slate sm:text-sm">
                    <span className="font-bold">Jumlah foto:</span> {target} foto{slotCount > 0 ? " sesuai slot template" : ""}. Tata letak hasil mengikuti template.
                  </div>
                  <div className="rounded-2xl bg-cloud px-4 py-3 text-xs text-slate sm:text-sm">
                    <span className="font-bold">Rasio hasil mengikuti template:</span> {renderSize.width} × {renderSize.height} px
                  </div>
                  <button
                    type="button"
                    onClick={() => setTypography((value) => !value)}
                    className={`flex min-h-[52px] w-full items-center justify-between rounded-2xl border-2 px-4 text-sm font-bold ${typography ? "border-primary bg-primary/5" : "border-mist"}`}
                  >
                    <span className="flex items-center gap-2"><Type size={18} /> Tipografi skor & detail match</span>
                    <span>{typography ? "Aktif" : "Matikan"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimerEnabled((value) => !value)}
                    className={`flex min-h-[52px] w-full items-center justify-between rounded-2xl border-2 px-4 text-sm font-bold ${timerEnabled ? "border-primary bg-primary/5" : "border-mist"}`}
                  >
                    <span className="flex items-center gap-2"><Clock size={18} /> Timer hitung mundur</span>
                    <span>{timerEnabled ? `${timerSeconds} detik` : "Matikan"}</span>
                  </button>
                  {timerEnabled && (
                    <div>
                      <label className="label">Durasi timer (maks 10 detik)</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[3, 5, 10].map((seconds) => (
                          <button key={seconds} onClick={() => setTimerSeconds(seconds)} className={`min-h-[52px] rounded-2xl border-2 text-sm font-bold ${timerSeconds === seconds ? "border-primary bg-primary text-white" : "border-mist"}`}>
                            {seconds} detik
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <button type="button" onClick={() => startCamera("environment")} disabled={starting} className="btn-primary mx-auto flex !min-h-[64px] !w-16 items-center justify-center !rounded-full" aria-label={starting ? "Membuka kamera..." : "Izinkan kamera & mulai"}>
                    <Camera size={24} />
                  </button>
                </div>
              )}

              {step === "camera" && (
                <div className="space-y-4">
                  <div
                    className={`relative mx-auto w-full max-w-sm overflow-hidden rounded-2xl bg-ink ${renderSize.width / renderSize.height > 0.7 ? "max-h-[42vh] sm:max-h-[52vh]" : "max-h-[48vh] sm:max-h-[58vh]"}`}
                    style={{ aspectRatio: `${renderSize.width} / ${renderSize.height}` }}
                  >
                    <video ref={setVideo} playsInline muted autoPlay className={`h-full w-full object-contain ${facing === "user" ? "-scale-x-100" : ""}`} />
                    {!hasStream && !error && <div className="absolute inset-0 grid place-items-center text-white/70"><LoaderLabel /></div>}
                    {countdown > 0 && <div className="pointer-events-none absolute inset-0 grid place-items-center bg-ink/30"><span className="font-display text-7xl font-bold text-accent drop-shadow-lg">{countdown}</span></div>}
                  </div>
                  <p className="text-center text-xs text-slate">Foto {shots.length + 1} dari {target}</p>

                  {error && <p className="flex items-start gap-2 rounded-2xl bg-warning/15 p-3 text-xs text-[#8a5b00]"><AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}</p>}

                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <button type="button" onClick={() => { if (facing !== "user") startCamera("user"); }} disabled={starting} className={`btn-outline !min-h-[56px] !text-sm ${facing === "user" ? "!border-primary !text-primary" : ""}`}>
                      <Camera size={17} /> Depan
                    </button>
                    <button type="button" onClick={() => { if (facing !== "environment") startCamera("environment"); }} disabled={starting} className={`btn-outline !min-h-[56px] !text-sm ${facing === "environment" ? "!border-primary !text-primary" : ""}`}>
                      <Camera size={17} /> Belakang
                    </button>
                  </div>
                  <button type="button" onClick={startCountdown} disabled={starting || countdown > 0} className="btn-accent w-full !min-h-[60px] !text-sm sm:!min-h-[56px]">
                    <Camera size={20} /> {countdown > 0 ? `Mengambil ${countdown}...` : "Ambil Foto"}
                  </button>
                  {cameraCount === 1 && <p className="text-center text-[11px] text-slate">Perangkat ini hanya punya satu kamera, pilihan depan/belakang tetap bisa dicoba.</p>}
                  {shots.length > 0 && <button onClick={() => setStep("review")} className="btn-ghost w-full !min-h-[44px] !text-xs">Lihat foto sebelumnya</button>}
                  <button onClick={() => { clearCountdown(); stopStream(); setStep("explain"); }} className="btn-ghost w-full !min-h-[44px] !text-xs">Kembali ke pengaturan</button>
                </div>
              )}

              {step === "adjust" && editingIndex !== null && shots[editingIndex] && (
                <div>
                  <div className="mb-4 flex items-center gap-2 text-sm font-bold">
                    <Crop size={18} className="text-primary" /> Atur Foto ke-{editingIndex + 1} di Template
                  </div>
                  <PhotoAdjust
                    key={editingIndex}
                    preview={editorPreview}
                    source={shots[editingIndex]}
                    slot={editorSlot}
                    previewSize={renderSize}
                    adjustment={draft}
                    onChange={changeDraft}
                    onSave={saveAdjustment}
                    onCancel={skipAdjustment}
                  />
                  <button onClick={discardShot} className="btn-ghost mt-2 w-full !min-h-[44px] !text-xs"><RefreshCw size={14} /> Ambil Ulang Foto Ini</button>
                </div>
              )}

              {step === "review" && shots.length > 0 && (
                <div>
                  <div className="text-center">
                    <p className="text-sm font-bold">Foto ke-{shots.length} dari {target} tersimpan</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={shots[shots.length - 1]} alt="Pratinjau foto yang baru diambil" className="mx-auto mt-3 max-h-[44vh] w-auto max-w-full rounded-2xl object-contain shadow-lift" />
                  </div>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {shots.map((shot, index) => (
                      <button
                        key={index}
                        onClick={() => editShot(index)}
                        className="flex items-center gap-2 rounded-xl border border-mist px-3 py-2 text-xs font-bold text-slate hover:border-primary hover:text-primary"
                        aria-label={`Atur zoom dan posisi foto ${index + 1}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={shot} alt="" className="h-10 w-10 rounded-lg object-cover" />
                        <span>Foto {index + 1}</span>
                        <Crop size={14} />
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 flex items-center justify-center gap-1 text-center text-[11px] text-slate"><Move size={13} /> Ketuk foto untuk mengatur zoom dan posisinya.</p>
                  <div className="mt-5 grid gap-2 sm:grid-cols-2">
                    <button onClick={retakeShot} className="btn-outline !min-h-[56px] !text-sm"><RefreshCw size={17} /> Ulangi Foto Ini</button>
                    {shots.length < target ? (
                      <button onClick={() => setStep("camera")} className="btn-primary !min-h-[56px] !text-sm"><Camera size={17} /> Foto Berikutnya</button>
                    ) : (
                      <button onClick={compose} disabled={saving} className="btn-accent !min-h-[56px] !text-sm"><Images size={17} /> {saving ? "Menyusun..." : "Susun & Simpan"}</button>
                    )}
                  </div>
                  <p className="mt-3 text-center text-[11px] text-slate sm:text-xs">Tipografi dan frame diterapkan saat hasil disusun.</p>
                </div>
              )}

              {step === "result" && photo && (
                <div className="text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo} alt="Hasil photobooth" className="mx-auto max-h-[46vh] w-auto max-w-full rounded-2xl object-contain shadow-lift sm:max-h-[56vh]" />
                  <div className="mt-5 grid gap-2 sm:grid-cols-2">
                    <button onClick={resetSession} className="btn-outline !min-h-[56px] !text-sm"><RefreshCw size={17} /> Ulangi Sesi</button>
                    <button onClick={download} className="btn-primary !min-h-[56px] !text-sm"><Download size={17} /> Unduh PNG</button>
                  </div>
                  <button onClick={() => setStep("review")} className="btn-ghost mt-2 w-full !min-h-[44px] !text-xs"><Crop size={14} /> Atur Ulang Foto</button>
                  <button onClick={share} className="btn-accent mt-2 w-full !min-h-[56px] !text-sm"><Share2 size={17} /> {shared ? "Berhasil Dibagikan" : "Bagikan"}</button>
                  <p className="mt-3 text-[11px] text-slate sm:text-xs">Bagikan ke Instagram lewat menu bagikan perangkatmu. Hasil sesi juga tersimpan di riwayat.</p>
                  {storedPhoto && <a href={storedPhoto} download={`padelbase-photobooth-${Date.now()}.jpg`} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary">Unduh versi JPG <ArrowRight size={14} /></a>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LoaderLabel() {
  return <div className="flex items-center gap-2 text-sm font-bold"><VideoOff size={18} /> Menyiapkan kamera...</div>;
}
