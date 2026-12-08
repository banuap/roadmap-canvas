import { NextResponse } from "next/server";
import { createBoard } from "@/lib/db.mjs";
import { getUser } from "@/lib/auth.mjs";

export async function POST(request) {
  const user = getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const id = createBoard(user.id, String(b.title || "Untitled board").slice(0, 120));
  return NextResponse.json({ id });
}
