import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getReceipt } from "@/lib/receipt";
import { buildReceiptPdf } from "@/lib/receipt-pdf";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Masuk terlebih dahulu." }, { status: 401 });
  const isStaff = ["owner", "manager", "cashier", "super_admin"].includes(user.role);
  if (!isStaff) return NextResponse.json({ error: "Unduh struk hanya untuk admin." }, { status: 403 });
  const receipt = getReceipt(Number(id), user.id, isStaff);
  if (!receipt) return NextResponse.json({ error: "Struk tidak tersedia." }, { status: 404 });
  const origin = new URL(request.url).origin;
  const pdf = await buildReceiptPdf(receipt, origin);
  return new NextResponse(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="E-Ticket-${receipt.ticketId}.pdf"`,
    },
  });
}
