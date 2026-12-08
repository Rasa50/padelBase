"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, QrCode, RefreshCw, CheckCircle2, AlertTriangle, XCircle, Loader2, SwitchCamera } from "lucide-react";
import { dateTimeWIB } from "@/lib/utils";

type Ticket = { id: number; code: string; name: string; type: string; event: string; status: string; checkedInAt: string | null };
type Result = { kind: "valid" | "invalid" | "used" | "checked"; message: string; ticket: Ticket | null; time?: string | null };

export default function ScannerPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const tokenRef = useRef("");
  const [cameraOn, setCameraOn] = useState(false);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  const stop = useCallback(() => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  useEffect(() => () => stop(), [stop]);

  const verify = useCallback(async (token: string) => {
    tokenRef.current = token;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/tickets/verify?token=${encodeURIComponent(token)}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setResult({ kind: "invalid", message: json.message || "Tiket tidak dapat diverifikasi.", ticket: null });
        return;
      }
      const ticket = json.ticket as Ticket;
      setResult(ticket.status === "used"
        ? { kind: "used", message: "Tiket sudah pernah digunakan.", ticket, time: ticket.checkedInAt }
        : { kind: "valid", message: "TIKET VALID", ticket });
    } catch {
      setError("Gagal menghubungi server. Coba pindai lagi.");
    } finally {
      setBusy(false);
      stop();
    }
  }, [stop]);

  const scan = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      frameRef.current = requestAnimationFrame(scan);
      return;
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(image.data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
    if (code) {
      const raw = code.data.trim();
      let token = raw;
      try {
        const url = new URL(raw);
        const parts = url.pathname.split("/").filter(Boolean);
        token = parts[parts.length - 1] || raw;
      } catch { /* QR berisi token mentah */ }
      if (/^[0-9a-f]{32}$/i.test(token)) { verify(token.toLowerCase()); return; }
      setResult({ kind: "invalid", message: "QR bukan tiket PadelBase.", ticket: null });
      stop();
      return;
    }
    frameRef.current = requestAnimationFrame(scan);
  }, [verify, stop]);

  const start = useCallback(async (mode: "environment" | "user") => {
    setError("");
    setResult(null);
    stop();
    if (!navigator.mediaDevices?.getUserMedia) { setError("Browser tidak mendukung kamera."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setFacing(mode);
      setCameraOn(true);
      const video = videoRef.current;
      if (video) { video.srcObject = stream; await video.play().catch(() => {}); }
      frameRef.current = requestAnimationFrame(scan);
    } catch {
      setError("Kamera tidak dapat dibuka. Periksa izin browser.");
    }
  }, [stop, scan]);

  async function checkIn() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/tickets/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenRef.current }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setResult({ kind: "used", message: json.message || "Check-in gagal.", ticket: result?.ticket ?? null, time: json.checkedInAt });
        return;
      }
      setResult({ kind: "checked", message: "CHECK-IN BERHASIL", ticket: json.ticket, time: json.checkedInAt });
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  function again() { setResult(null); setError(""); start(facing); }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold">Scanner Tiket</h2>
        <p className="text-sm text-slate">Pindai QR e-ticket untuk validasi dan check-in panitia.</p>
      </div>

      {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">{error}</p>}

      {!result && (
        <div className="card overflow-hidden p-5 text-center">
          <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-[24px] bg-ink">
            <video ref={videoRef} playsInline muted autoPlay className="h-full w-full object-cover" />
            <canvas ref={canvasRef} className="hidden" />
            <div className="pointer-events-none absolute inset-8 rounded-[20px] border-4 border-accent/80 shadow-[0_0_0_9999px_rgba(11,31,58,0.45)]" />
            {!cameraOn && <div className="absolute inset-0 grid place-items-center text-white/70"><Camera size={40} /></div>}
          </div>
          <p className="mt-4 text-xs text-slate">Arahkan kamera ke QR Code di e-ticket peserta.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button onClick={() => start("environment")} className="btn-primary !min-h-[54px] !text-sm"><QrCode size={17} /> {cameraOn ? "Ulangi Kamera" : "Aktifkan Kamera"}</button>
            <button onClick={() => start(facing === "environment" ? "user" : "environment")} className="btn-outline !min-h-[54px] !text-sm"><SwitchCamera size={17} /> Ganti Kamera</button>
          </div>
        </div>
      )}

      {busy && <p className="flex items-center justify-center gap-2 text-sm font-bold text-primary"><Loader2 size={18} className="animate-spin" /> Memvalidasi tiket...</p>}

      {result && (
        <div className={`card overflow-hidden ${result.kind === "valid" ? "ring-2 ring-success" : result.kind === "checked" ? "ring-2 ring-primary" : result.kind === "used" ? "ring-2 ring-warning" : "ring-2 ring-danger"}`}>
          <div className={`flex items-center gap-3 px-6 py-5 text-white ${result.kind === "valid" ? "bg-success" : result.kind === "checked" ? "bg-primary" : result.kind === "used" ? "bg-warning" : "bg-danger"}`}>
            {result.kind === "valid" || result.kind === "checked" ? <CheckCircle2 size={26} /> : result.kind === "used" ? <AlertTriangle size={26} /> : <XCircle size={26} />}
            <p className="font-display text-lg font-bold">{result.message}</p>
          </div>
          <div className="space-y-2 p-6 text-sm">
            {result.ticket ? (
              <>
                <div className="flex justify-between"><span className="text-slate">Ticket ID</span><strong>{result.ticket.code}</strong></div>
                <div className="flex justify-between"><span className="text-slate">Nama</span><strong>{result.ticket.name}</strong></div>
                <div className="flex justify-between"><span className="text-slate">Tipe Tiket</span><strong>{result.ticket.type}</strong></div>
                <div className="flex justify-between"><span className="text-slate">Event</span><strong className="text-right">{result.ticket.event}</strong></div>
                <div className="flex justify-between"><span className="text-slate">Status</span><strong>{result.kind === "used" || result.kind === "checked" ? "SUDAH CHECK-IN" : "BELUM CHECK-IN"}</strong></div>
                {result.time && <div className="flex justify-between"><span className="text-slate">Waktu</span><strong>{dateTimeWIB(result.time)}</strong></div>}
              </>
            ) : <p className="text-slate">QR Code tidak dapat diverifikasi.</p>}
            {result.kind === "valid" && <button onClick={checkIn} disabled={busy} className="btn-accent mt-4 w-full !min-h-[54px]">Check-in Sekarang</button>}
            <button onClick={again} disabled={busy} className="btn-outline mt-2 w-full !min-h-[52px]"><RefreshCw size={16} /> Scan Again</button>
          </div>
        </div>
      )}
    </div>
  );
}
