import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier", "super_admin"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  return NextResponse.json({
    courts: db.prepare("SELECT * FROM courts ORDER BY id").all(),
    pricing: db.prepare("SELECT * FROM pricing_rules ORDER BY id").all(),
    frames: db.prepare("SELECT * FROM frames ORDER BY id").all(),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  try {
    const body = await request.json();
    if (body.kind === "price") {
      db.prepare("INSERT INTO pricing_rules (label, day_type, start_time, end_time, price) VALUES (?, ?, ?, ?, ?)")
        .run(body.label, body.dayType, body.startTime, body.endTime, Number(body.price));
    } else if (body.kind === "frame") {
      if (!body.name || typeof body.name !== "string") {
        return NextResponse.json({ error: "Nama frame wajib diisi." }, { status: 400 });
      }
      const image = typeof body.image === "string" && body.image.startsWith("data:image/") && body.image.length <= 6_000_000
        ? body.image
        : null;
      if (body.image && !image) {
        return NextResponse.json({ error: "Template harus berupa gambar PNG/JPG/WebP maksimal 4 MB." }, { status: 400 });
      }
      db.prepare("INSERT INTO frames (name, theme, image) VALUES (?, ?, ?)").run(
        body.name.trim(),
        ["lime", "blue", "orange"].includes(body.theme) ? body.theme : "lime",
        image
      );
    } else {
      db.prepare("INSERT INTO courts (name, description, surface) VALUES (?, ?, ?)")
        .run(body.name, body.description || null, body.surface || "Sintetis");
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan data." }, { status: 500 });
  }
}
