import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { todayWIB } from "@/lib/utils";

export const runtime = "nodejs";

const guard = async () => {
  const user = await getCurrentUser();
  return user && ["owner", "manager", "cashier"].includes(user.role) ? user : null;
};

export async function GET() {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  return NextResponse.json({ expenses: db.prepare("SELECT * FROM expenses ORDER BY expense_date DESC LIMIT 100").all() });
}

export async function POST(request: Request) {
  const user = await guard();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const body = await request.json();
    const category = String(body.category || "").trim();
    const amount = Number(body.amount);
    if (!category || !amount || amount <= 0) {
      return NextResponse.json({ error: "Kategori dan nominal wajib diisi." }, { status: 400 });
    }
    db.prepare("INSERT INTO expenses (category, amount, note, expense_date, created_by) VALUES (?, ?, ?, ?, ?)")
      .run(category, amount, body.note || null, body.date || todayWIB(), user.id);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan biaya." }, { status: 500 });
  }
}
