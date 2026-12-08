"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Check, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import {
  defaultPhotoAdjustment,
  drawAdjustedCover,
  normalizeAdjustment,
  type PhotoAdjustment,
  type PhotoRect,
} from "@/lib/photobooth";

const CANVAS_WIDTH = 720;

export default function PhotoAdjust({
  preview,
  source,
  slot,
  previewSize,
  adjustment,
  onChange,
  onSave,
  onCancel,
}: {
  preview: string | null;
  source: string;
  slot: PhotoRect | null;
  previewSize: { width: number; height: number };
  adjustment: PhotoAdjustment | null;
  onChange: (value: PhotoAdjustment) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const [previewImage, setPreviewImage] = useState<HTMLImageElement | null>(null);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null);

  const value = useMemo(() => normalizeAdjustment(adjustment), [adjustment]);
  const scale = CANVAS_WIDTH / (previewSize.width || CANVAS_WIDTH);
  const canvasHeight = Math.max(1, Math.round(previewSize.height * scale));
  const slotRect = useMemo(
    () => (slot ? { x: slot.x * scale, y: slot.y * scale, width: slot.width * scale, height: slot.height * scale } : null),
    [slot, scale]
  );

  useEffect(() => {
    setPreviewImage(null);
    if (!preview) return;
    const image = new Image();
    let active = true;
    image.onload = () => { if (active) setPreviewImage(image); };
    image.src = preview;
    return () => { active = false; };
  }, [preview]);

  useEffect(() => {
    setSourceImage(null);
    const image = new Image();
    let active = true;
    image.onload = () => { if (active) setSourceImage(image); };
    image.src = source;
    return () => { active = false; };
  }, [source]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !previewImage || !sourceImage) return;
    canvas.width = CANVAS_WIDTH;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_WIDTH, canvasHeight);
    ctx.drawImage(previewImage, 0, 0, CANVAS_WIDTH, canvasHeight);
    if (slotRect) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
      ctx.clip();
      drawAdjustedCover(ctx, sourceImage, slotRect, value);
      ctx.restore();
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
      ctx.lineWidth = 2;
      ctx.strokeRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
      ctx.restore();
    }
  }, [previewImage, sourceImage, canvasHeight, slotRect, value]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handleWheel = (event: WheelEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      const y = ((event.clientY - rect.top) / rect.height) * canvasHeight;
      if (slotRect && (x < slotRect.x || x > slotRect.x + slotRect.width || y < slotRect.y || y > slotRect.y + slotRect.height)) return;
      event.preventDefault();
      onChange({
        ...value,
        zoom: Math.min(3, Math.max(1, Math.round((value.zoom + (event.deltaY < 0 ? 0.1 : -0.1)) * 100) / 100)),
      });
    };
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, [canvasHeight, onChange, slotRect, value]);

  const changeZoom = (delta: number) =>
    onChange({
      ...value,
      zoom: Math.min(3, Math.max(1, Math.round((value.zoom + delta) * 100) / 100)),
    });

  const isInsideSlot = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!slotRect) return false;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * canvasHeight;
    return x >= slotRect.x && x <= slotRect.x + slotRect.width && y >= slotRect.y && y <= slotRect.y + slotRect.height;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isInsideSlot(event)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerX: event.clientX, pointerY: event.clientY, x: value.x, y: value.y };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || !slotRect) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nextX = Math.min(1, Math.max(-1, drag.x + ((event.clientX - drag.pointerX) / (rect.width * (slotRect.width / CANVAS_WIDTH))) * 2));
    const nextY = Math.min(1, Math.max(-1, drag.y + ((event.clientY - drag.pointerY) / (rect.height * (slotRect.height / canvasHeight))) * 2));
    onChange({ ...value, x: nextX, y: nextY });
  };

  const endDrag = () => { dragRef.current = null; };
  const ready = Boolean(previewImage && sourceImage);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-primary/5 p-4 text-xs leading-relaxed text-slate sm:text-sm">
        Foto sudah terpasang di template strip. Perbesar lalu geser foto di dalam area yang ditandai supaya bagian yang diambil pas.
      </div>
      <div className="relative mx-auto w-full overflow-hidden rounded-2xl bg-ink" style={{ aspectRatio: `${previewSize.width} / ${previewSize.height}` }}>
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
          aria-label="Pratinjau foto pada template strip"
        />
        {!ready && <div className="absolute inset-0 grid place-items-center text-xs text-white/70">Menyiapkan strip...</div>}
      </div>
      <div className="text-center">
        <p className="text-xs text-slate">Zoom {Math.round(value.zoom * 100)}% · Geser foto di dalam area berbatas putus-putus</p>
        {value.zoom <= 1 && <p className="mt-1 text-[11px] text-slate">Perbesar foto dulu agar bisa digeser.</p>}
      </div>
      <div>
        <label className="label">Zoom</label>
        <input
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={value.zoom}
          onChange={(event) => onChange({ ...value, zoom: Number(event.target.value) })}
          className="h-10 w-full accent-primary"
          aria-label="Zoom foto"
        />
        <div className="mt-2 grid grid-cols-3 gap-2">
          <button type="button" onClick={() => changeZoom(-0.2)} disabled={value.zoom <= 1} className="btn-outline !min-h-[48px] !text-xs"><ZoomOut size={16} /> Perkecil</button>
          <button type="button" onClick={() => onChange(defaultPhotoAdjustment)} className="btn-outline !min-h-[48px] !text-xs"><RotateCcw size={16} /> Reset</button>
          <button type="button" onClick={() => changeZoom(0.2)} disabled={value.zoom >= 3} className="btn-outline !min-h-[48px] !text-xs"><ZoomIn size={16} /> Perbesar</button>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={onCancel} className="btn-outline !min-h-[56px] !text-sm">Batal</button>
        <button type="button" onClick={onSave} className="btn-primary !min-h-[56px] !text-sm"><Check size={17} /> Simpan Penyesuaian</button>
      </div>
    </div>
  );
}
