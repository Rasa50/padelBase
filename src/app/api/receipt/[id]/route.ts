import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getReceipt } from "@/lib/receipt";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Masuk terlebih dahulu." }, { status: 401 });
  const receipt = getReceipt(Number(id), user.id, ["owner", "manager", "cashier", "super_admin"].includes(user.role));
  if (!receipt) return NextResponse.json({ error: "Struk tidak tersedia untuk transaksi ini." }, { status: 404 });
  return NextResponse.json({ receipt });
}
