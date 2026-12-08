import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { clearSessionCookie, destroySession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  const store = await cookies();
  destroySession(store.get("padel_session")?.value);
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
