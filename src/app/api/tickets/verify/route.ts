import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readTicket } from "@/lib/ticket";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || !["owner", "manager", "cashier", "super_admin"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token") || "";
  const result = readTicket(token, searchParams.get("event") || undefined);
  return NextResponse.json({ ok: Boolean(result.ticket), ticket: result.ticket, message: result.message });
}
