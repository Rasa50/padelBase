import { NextResponse } from "next/server";
import db from "@/lib/db";
import { normalizeOverlay } from "@/lib/photobooth";

export const runtime = "nodejs";

const colors: Record<string, string> = {
  lime: "#C6F432",
  blue: "#1E6BFF",
  orange: "#FF6B2C",
};

function parseOverlay(raw: unknown) {
  try {
    return normalizeOverlay(raw ? JSON.parse(String(raw)) : null);
  } catch {
    return normalizeOverlay(null);
  }
}

export async function GET() {
  const rows = db.prepare("SELECT id, name, theme, image, overlay_config FROM frames WHERE active = 1 ORDER BY id").all() as {
    id: number;
    name: string;
    theme: string;
    image: string | null;
    overlay_config: string | null;
  }[];

  return NextResponse.json({
    frames: rows.map((row) => ({
      id: row.id,
      name: row.name,
      color: colors[row.theme] || colors.lime,
      image: row.image,
      overlay: parseOverlay(row.overlay_config),
    })),
  });
}
