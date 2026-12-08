import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";

export const runtime = "nodejs";

const guard = async () => {
  const user = await getCurrentUser();
  return user && ["owner", "manager"].includes(user.role) ? user : null;
};

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const id = Number((await context.params).id);
    const body = await request.json();
    const existing = db.prepare("SELECT id FROM pricing_rules WHERE id = ?").get(id);
    if (!existing) return NextResponse.json({ error: "Aturan harga tidak ditemukan." }, { status: 404 });
    const sets: string[] = [];
    const values: any[] = [];
    const map: Record<string, string> = {
      label: "label", dayType: "day_type", startTime: "start_time", endTime: "end_time", price: "price",
    };
    for (const [key, column] of Object.entries(map)) {
      if (body[key] !== undefined) {
        sets.push(`${column} = ?`);
        values.push(key === "price" ? Number(body[key]) : String(body[key]));
      }
    }
    if (body.active !== undefined) { sets.push("active = ?"); values.push(body.active ? 1 : 0); }
    if (sets.length) db.prepare(`UPDATE pricing_rules SET ${sets.join(", ")} WHERE id = ?`).run(...values, id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui harga." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const id = Number((await context.params).id);
    db.prepare("DELETE FROM pricing_rules WHERE id = ?").run(id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus harga." }, { status: 500 });
  }
}
