import { NextResponse } from "next/server";
import { createSession, verifyUser } from "@/lib/db.mjs";
import { sessionCookie } from "@/lib/auth.mjs";

export async function POST(request) {
  const b = await request.json().catch(() => ({}));
  const user = verifyUser(String(b.email || ""), String(b.password || ""));
  if (!user) return NextResponse.json({ error: "That email and password don't match." }, { status: 401 });
  const { token, maxAge } = createSession(user.id);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookie(token, maxAge));
  return res;
}
