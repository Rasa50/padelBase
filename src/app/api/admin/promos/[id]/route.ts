import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { addDays, todayWIB } from "@/lib/utils";

export const runtime = "nodejs";

const guard = async () => {
  const user = await getCurrentUser();
  return user && ["owner", "manager", "cashier"].includes(user.role) ? user : null;
};

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const id = Number((await context.params).id);
    const body = await request.json();
    const existing = db.prepare("SELECT id, start_date, end_date FROM promos WHERE id = ?").get(id) as { id: number; start_date: string; end_date: string } | undefined;
    if (!existing) return NextResponse.json({ error: "Promo tidak ditemukan." }, { status: 404 });
    const nextStart = body.startDate !== undefined ? String(body.startDate) : existing.start_date;
    const nextEnd = body.endDate !== undefined ? String(body.endDate) : existing.end_date;
    if (body.startDate !== undefined && nextStart !== existing.start_date && nextStart < todayWIB()) {
      return NextResponse.json({ error: "Tanggal mulai promo tidak boleh kurang dari hari ini." }, { status: 400 });
    }
    if ((body.startDate !== undefined || body.endDate !== undefined) && nextEnd < addDays(nextStart, 1)) {
      return NextResponse.json({ error: "Tanggal selesai promo minimal sehari setelah tanggal mulai." }, { status: 400 });
    }
    if (body.type !== undefined && !["percent", "fixed"].includes(String(body.type))) {
      return NextResponse.json({ error: "Tipe promo tidak valid." }, { status: 400 });
    }
    if (body.value !== undefined && (!Number.isFinite(Number(body.value)) || Number(body.value) < 1)) {
      return NextResponse.json({ error: "Nilai promo minimal 1." }, { status: 400 });
    }
    if (body.type === "percent" && Number(body.value) > 100) {
      return NextResponse.json({ error: "Nilai persen maksimal 100." }, { status: 400 });
    }
    if (body.minAmount !== undefined && (!Number.isFinite(Number(body.minAmount)) || Number(body.minAmount) < 0)) {
      return NextResponse.json({ error: "Min. transaksi tidak boleh negatif." }, { status: 400 });
    }
    if (body.usageLimit !== undefined && (!Number.isFinite(Number(body.usageLimit)) || Number(body.usageLimit) < 1)) {
      return NextResponse.json({ error: "Maks. pakai minimal 1 kali." }, { status: 400 });
    }
    const sets: string[] = [];
    const values: any[] = [];
    const map: Record<string, string> = {
      code: "code", label: "label", type: "type", value: "value", minAmount: "min_amount",
      startDate: "start_date", endDate: "end_date", usageLimit: "usage_limit",
    };
    for (const [key, column] of Object.entries(map)) {
      if (body[key] !== undefined) {
        sets.push(`${column} = ?`);
        values.push(key === "code" || key === "label" || key === "type" || key === "startDate" || key === "endDate"
          ? String(body[key])
          : Number(body[key]));
      }
    }
    if (body.active !== undefined) { sets.push("active = ?"); values.push(body.active ? 1 : 0); }
    if (sets.length) db.prepare(`UPDATE promos SET ${sets.join(", ")} WHERE id = ?`).run(...values, id);
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    if (String(error?.message).includes("UNIQUE")) return NextResponse.json({ error: "Kode promo sudah ada." }, { status: 409 });
    return NextResponse.json({ error: "Gagal memperbarui promo." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const id = Number((await context.params).id);
    const row = db.prepare("SELECT used FROM promos WHERE id = ?").get(id) as { used: number } | undefined;
    if (!row) return NextResponse.json({ error: "Promo tidak ditemukan." }, { status: 404 });
    if (row.used > 0) db.prepare("UPDATE promos SET active = 0 WHERE id = ?").run(id);
    else db.prepare("DELETE FROM promos WHERE id = ?").run(id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus promo." }, { status: 500 });
  }
}
