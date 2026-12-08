import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";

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
    const existing = db.prepare("SELECT id FROM expenses WHERE id = ?").get(id);
    if (!existing) return NextResponse.json({ error: "Biaya tidak ditemukan." }, { status: 404 });
    const sets: string[] = [];
    const values: any[] = [];
    if (body.category !== undefined) { sets.push("category = ?"); values.push(String(body.category)); }
    if (body.amount !== undefined) { sets.push("amount = ?"); values.push(Number(body.amount)); }
    if (body.note !== undefined) { sets.push("note = ?"); values.push(body.note || null); }
    if (body.date !== undefined) { sets.push("expense_date = ?"); values.push(String(body.date)); }
    if (sets.length) db.prepare(`UPDATE expenses SET ${sets.join(", ")} WHERE id = ?`).run(...values, id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui biaya." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  try {
    const id = Number((await context.params).id);
    db.prepare("DELETE FROM expenses WHERE id = ?").run(id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus biaya." }, { status: 500 });
  }
}
