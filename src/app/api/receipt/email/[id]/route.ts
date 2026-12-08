import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Masuk terlebih dahulu." }, { status: 401 });
  const row = db.prepare("SELECT * FROM receipt_emails WHERE id = ?").get(id) as any;
  if (!row || !row.pdf_data || (row.email !== user.email && !["owner", "manager", "cashier", "super_admin"].includes(user.role))) {
    return NextResponse.json({ error: "Lampiran tidak tersedia." }, { status: 404 });
  }
  const pdf = Buffer.from(row.pdf_data, "base64");
  return new NextResponse(pdf, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${row.pdf_name}"` },
  });
}
