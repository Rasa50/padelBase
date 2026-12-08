import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { addDays, todayWIB } from "@/lib/utils";

export const runtime = "nodejs";

const guard = async () => {
  const user = await getCurrentUser();
  return user && ["owner", "manager", "cashier"].includes(user.role) ? user : null;
};

export async function GET() {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  return NextResponse.json({ promos: db.prepare("SELECT * FROM promos ORDER BY id DESC").all() });
}

export async function POST(request: Request) {
  const user = await guard();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const body = await request.json();
    const code = String(body.code || "").toUpperCase().trim();
    const label = String(body.label || "").trim();
    const type = String(body.type || "percent");
    const value = Number(body.value);
    const minAmount = Number(body.minAmount ?? 0);
    const usageLimit = Number(body.usageLimit ?? 100);
    const startDate = String(body.startDate || todayWIB());
    const endDate = String(body.endDate || addDays(startDate, 1));
    if (!code || !label) return NextResponse.json({ error: "Lengkapi kode dan label promo." }, { status: 400 });
    if (!["percent", "fixed"].includes(type)) return NextResponse.json({ error: "Tipe promo tidak valid." }, { status: 400 });
    if (!Number.isFinite(value) || value < 1) return NextResponse.json({ error: "Nilai promo minimal 1." }, { status: 400 });
    if (!Number.isFinite(minAmount) || minAmount < 0) return NextResponse.json({ error: "Min. transaksi tidak boleh negatif." }, { status: 400 });
    if (!Number.isFinite(usageLimit) || usageLimit < 1) return NextResponse.json({ error: "Maks. pakai minimal 1 kali." }, { status: 400 });
    if (type === "percent" && value > 100) return NextResponse.json({ error: "Nilai persen maksimal 100." }, { status: 400 });
    if (startDate < todayWIB()) return NextResponse.json({ error: "Tanggal mulai promo tidak boleh kurang dari hari ini." }, { status: 400 });
    if (endDate < addDays(startDate, 1)) return NextResponse.json({ error: "Tanggal selesai promo minimal sehari setelah tanggal mulai." }, { status: 400 });
    db.prepare(`
      INSERT INTO promos (code, label, type, value, min_amount, start_date, end_date, usage_limit)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(code, label, type, value, minAmount, startDate,
      endDate, usageLimit);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error: any) {
    if (String(error?.message).includes("UNIQUE")) return NextResponse.json({ error: "Kode promo sudah ada." }, { status: 409 });
    return NextResponse.json({ error: "Gagal menyimpan promo." }, { status: 500 });
  }
}
