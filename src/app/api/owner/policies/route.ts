import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db, { getLatestPolicies, writeAudit } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  return NextResponse.json({ policies: getLatestPolicies(), history: db.prepare("SELECT version, effective_from FROM policies ORDER BY version DESC").all() });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "owner") return NextResponse.json({ error: "Hanya Owner." }, { status: 403 });
  try {
    const body = await request.json();
    const current = getLatestPolicies();
    const data = { ...current.data, ...body.data };
    db.prepare("INSERT INTO policies (version, data, effective_from) VALUES (?, ?, date('now'))")
      .run(current.version + 1, JSON.stringify(data));
    writeAudit(user.id, "POLICY_UPDATED", "policy", String(current.version + 1), "Kebijakan bisnis diperbarui");
    return NextResponse.json({ ok: true, version: current.version + 1 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan kebijakan." }, { status: 500 });
  }
}
