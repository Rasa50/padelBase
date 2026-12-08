import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import db, { writeAudit } from "@/lib/db";

export const runtime = "nodejs";

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    if (name.length < 3) return NextResponse.json({ error: "Nama minimal 3 karakter." }, { status: 400 });
    db.prepare("UPDATE users SET name = ?, phone = ?, wa_enabled = ? WHERE id = ?")
      .run(name, body.phone || null, body.waEnabled ? 1 : 0, user.id);
    if (body.password) {
      if (String(body.password).length < 8) return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(bcrypt.hashSync(String(body.password), 10), user.id);
    }
    writeAudit(user.id, "PROFILE_UPDATED", "user", String(user.id), "Profil diperbarui");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan profil." }, { status: 500 });
  }
}
