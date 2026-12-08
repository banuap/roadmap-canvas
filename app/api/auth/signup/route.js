import { NextResponse } from "next/server";
import { createSession, createUser, emailTaken } from "@/lib/db.mjs";
import { sessionCookie } from "@/lib/auth.mjs";

export async function POST(request) {
  const b = await request.json().catch(() => ({}));
  const email = String(b.email || "").trim(), name = String(b.name || "").trim().slice(0, 60), password = String(b.password || "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (!name) return NextResponse.json({ error: "Enter your name so teammates know who's who." }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "Use a password of at least 8 characters." }, { status: 400 });
  if (emailTaken(email)) return NextResponse.json({ error: "That email already has an account. Sign in instead." }, { status: 409 });
  const user = createUser({ email, name, password });
  const { token, maxAge } = createSession(user.id);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookie(token, maxAge));
  return res;
}
