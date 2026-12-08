export type OverlayKey = "score" | "teams" | "meta" | "brand";

export type OverlayField = {
  key: OverlayKey;
  label: string;
  visible: boolean;
  x: number;
  y: number;
  size: number;
  color: string;
  align: "left" | "center" | "right";
};

export type OverlayConfig = { fields: OverlayField[] };

export const defaultOverlayFields: OverlayField[] = [
  { key: "score", label: "Skor", visible: true, x: 0.5, y: 0.81, size: 84, color: "#FFFFFF", align: "center" },
  { key: "teams", label: "Nama tim", visible: true, x: 0.5, y: 0.88, size: 32, color: "#FFFFFF", align: "center" },
  { key: "meta", label: "Lapangan & tanggal", visible: true, x: 0.5, y: 0.93, size: 24, color: "#FFFFFF", align: "center" },
  { key: "brand", label: "Brand", visible: true, x: 0.5, y: 0.06, size: 34, color: "#FFFFFF", align: "center" },
];

const aligns = ["left", "center", "right"] as const;

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};

export function normalizeOverlay(value: unknown): OverlayConfig {
  const input = value && typeof value === "object" ? (value as any) : {};
  const fields = Array.isArray(input.fields) ? input.fields : [];
  return {
    fields: defaultOverlayFields.map((fallback) => {
      const found = fields.find((field: any) => field && field.key === fallback.key);
      return {
        key: fallback.key,
        label: fallback.label,
        visible: typeof found?.visible === "boolean" ? found.visible : fallback.visible,
        x: clamp(found?.x, 0, 1, fallback.x),
        y: clamp(found?.y, 0, 1, fallback.y),
        size: clamp(found?.size, 14, 140, fallback.size),
        color: typeof found?.color === "string" && /^#[0-9a-f]{6}$/i.test(found.color) ? found.color : fallback.color,
        align: aligns.includes(found?.align) ? found.align : fallback.align,
      };
    }),
  };
}

export function overlayValue(field: OverlayField, match: { score_a?: number; score_b?: number; team_a?: string; team_b?: string; court_name?: string; booking_date?: string } | null): string {
  if (field.key === "score") {
    const a = String(match?.score_a ?? 0).padStart(2, "0");
    const b = String(match?.score_b ?? 0).padStart(2, "0");
    return `${a} - ${b}`;
  }
  if (field.key === "teams") return `${match?.team_a || "Tim A"} vs ${match?.team_b || "Tim B"}`;
  if (field.key === "meta") return `${match?.court_name || "Court"} · ${match?.booking_date || "-"}`;
  return "PADELBASE · PHOTOBOOTH";
}

export type PhotoAdjustment = { zoom: number; x: number; y: number };

export type PhotoRect = { x: number; y: number; width: number; height: number };

export const defaultPhotoAdjustment: PhotoAdjustment = { zoom: 1, x: 0, y: 0 };

export function normalizeAdjustment(value: unknown): PhotoAdjustment {
  const input = value && typeof value === "object" ? (value as any) : {};
  return {
    zoom: clamp(input.zoom, 1, 3, 1),
    x: clamp(input.x, -1, 1, 0),
    y: clamp(input.y, -1, 1, 0),
  };
}

export function drawAdjustedCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  rect: PhotoRect,
  adjustment?: PhotoAdjustment | null
) {
  const { zoom, x, y } = normalizeAdjustment(adjustment);
  ctx.fillStyle = "#0B1F3A";
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  const scale = Math.max(rect.width / image.width, rect.height / image.height) * zoom;
  const width = image.width * scale;
  const height = image.height * scale;
  const maxX = Math.max(0, (width - rect.width) / 2);
  const maxY = Math.max(0, (height - rect.height) / 2);
  ctx.drawImage(
    image,
    rect.x + (rect.width - width) / 2 + x * maxX,
    rect.y + (rect.height - height) / 2 + y * maxY,
    width,
    height
  );
}
