import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import db, { type Role, type UserRow } from "@/lib/db";

const COOKIE_NAME = "padel_session";
const SESSION_DAYS = 7;

export function verifyPassword(plain: string, hash: string) {
  return bcrypt.compareSync(plain, hash);
}

export function createSession(userId: number) {
  const token = randomUUID();
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    token,
    userId,
    expires.toISOString()
  );
  return { token, expires };
}

export function destroySession(token: string | undefined) {
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export async function setSessionCookie(token: string, expires: Date) {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<UserRow | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = db.prepare("SELECT * FROM sessions WHERE token = ? AND expires_at > ?").get(
    token,
    new Date().toISOString()
  ) as { user_id: number } | undefined;
  if (!session) return null;
  return (db.prepare("SELECT * FROM users WHERE id = ?").get(session.user_id) as UserRow) ?? null;
}

export function hasRole(user: UserRow | null, roles: Role[]) {
  return !!user && roles.includes(user.role);
}


export { roleHome } from "@/lib/roles";
