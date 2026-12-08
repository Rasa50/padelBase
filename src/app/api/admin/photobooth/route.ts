import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { normalizeOverlay } from "@/lib/photobooth";

export const runtime = "nodejs";

const guard = async () => {
  const user = await getCurrentUser();
  return user && ["owner", "manager", "cashier", "super_admin"].includes(user.role) ? user : null;
};

const themes = ["lime", "blue", "orange"];

function readImage(value: unknown) {
  if (value === null || value === "") return null;
  if (typeof value === "string" && value.startsWith("data:image/") && value.length <= 6_000_000) return value;
  return undefined;
}

function parsedOverlay(raw: unknown) {
  try {
    return normalizeOverlay(raw ? JSON.parse(String(raw)) : null);
  } catch {
    return normalizeOverlay(null);
  }
}

function listFrames() {
  const rows = db.prepare("SELECT * FROM frames ORDER BY id").all() as any[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    theme: row.theme,
    image: row.image,
    active: Boolean(row.active),
    overlay: parsedOverlay(row.overlay_config),
  }));
}

export async function GET() {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  return NextResponse.json({ frames: listFrames() });
}

export async function POST(request: Request) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    if (!name) return NextResponse.json({ error: "Nama frame wajib diisi." }, { status: 400 });
    const image = readImage(body.image);
    if (image === undefined) return NextResponse.json({ error: "Template harus berupa gambar PNG/JPG/WebP maksimal 4 MB." }, { status: 400 });
    const overlay = normalizeOverlay(body.overlay);
    db.prepare("INSERT INTO frames (name, theme, image, active, overlay_config) VALUES (?, ?, ?, ?, ?)")
      .run(name, themes.includes(body.theme) ? body.theme : "lime", image, body.active === false ? 0 : 1, JSON.stringify(overlay));
    return NextResponse.json({ frames: listFrames() }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menambah frame." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "Frame tidak ditemukan." }, { status: 404 });
    const existing = db.prepare("SELECT id FROM frames WHERE id = ?").get(id);
    if (!existing) return NextResponse.json({ error: "Frame tidak ditemukan." }, { status: 404 });

    const sets: string[] = [];
    const values: any[] = [];
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) return NextResponse.json({ error: "Nama frame wajib diisi." }, { status: 400 });
      sets.push("name = ?"); values.push(name);
    }
    if (body.theme !== undefined) {
      sets.push("theme = ?"); values.push(themes.includes(body.theme) ? body.theme : "lime");
    }
    if (body.image !== undefined) {
      const image = readImage(body.image);
      if (image === undefined) return NextResponse.json({ error: "Template harus berupa gambar PNG/JPG/WebP maksimal 4 MB." }, { status: 400 });
      sets.push("image = ?"); values.push(image);
    }
    if (body.active !== undefined) {
      sets.push("active = ?"); values.push(body.active ? 1 : 0);
    }
    if (body.overlay !== undefined) {
      sets.push("overlay_config = ?"); values.push(JSON.stringify(normalizeOverlay(body.overlay)));
    }
    if (sets.length) {
      db.prepare(`UPDATE frames SET ${sets.join(", ")} WHERE id = ?`).run(...values, id);
    }
    return NextResponse.json({ frames: listFrames() });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui frame." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const body = await request.json().catch(() => ({}));
    const id = Number(body.id || new URL(request.url).searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Frame tidak ditemukan." }, { status: 404 });
    db.prepare("UPDATE photobooth_sessions SET frame_id = NULL WHERE frame_id = ?").run(id);
    db.prepare("DELETE FROM frames WHERE id = ?").run(id);
    return NextResponse.json({ frames: listFrames() });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus frame." }, { status: 500 });
  }
}
