import { NextResponse } from "next/server";
import { applyPromo } from "@/lib/booking";
import { todayWIB } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = String(searchParams.get("code") || "").toUpperCase().trim();
  const subtotal = Math.round(Number(searchParams.get("subtotal") || 0));
  const date = searchParams.get("date") || todayWIB();

  if (!code) return NextResponse.json({ error: "Masukkan kode promo." }, { status: 400 });
  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    return NextResponse.json({ error: "Pilih slot terlebih dahulu." }, { status: 400 });
  }

  const { discount, promo } = applyPromo(code, subtotal, date);
  if (!promo || discount <= 0) {
    return NextResponse.json({ error: "Kode promo tidak valid atau tidak memenuhi syarat." }, { status: 404 });
  }

  return NextResponse.json({ promo, discount });
}
