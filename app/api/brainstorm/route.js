import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth.mjs";
import { getBrainstorm, isMember, listItems } from "@/lib/db.mjs";
import { BRAINSTORM_SYSTEM, clusterPrompt, cleanIdeas, cleanThemes, ideasPrompt } from "@/lib/ai/brainstorm";
import { AIError, activeProvider, generateJSON } from "@/lib/ai/providers";

export const runtime = "nodejs";
export const maxDuration = 90;

const hits = new Map();
function limited(userId) {
  const max = Number(process.env.AI_REQUESTS_PER_HOUR || 30) * 2;
  const now = Date.now();
  const l = (hits.get(userId) || []).filter((t) => t > now - 3600_000);
  if (l.length >= max) { hits.set(userId, l); return true; }
  l.push(now); hits.set(userId, l); return false;
}

export async function POST(request) {
  const user = getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const boardId = String(b.boardId || "");
  if (!/^[0-9a-f-]{36}$/i.test(boardId) || !isMember(boardId, user.id)) return NextResponse.json({ error: "You don't have access to this board." }, { status: 403 });
  if (!["ideas", "cluster"].includes(b.action)) return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  if (!activeProvider()) return NextResponse.json({ error: "The AI isn't configured yet. Add GEMINI_API_KEY to .env.local and restart the server." }, { status: 500 });
  if (limited(user.id)) return NextResponse.json({ error: "You've reached the hourly AI limit. Try again later." }, { status: 429 });

  const session = getBrainstorm(boardId);
  // Hidden (silent-mode) ideas are never sent to the AI, so it can't leak them.
  const stickies = listItems(boardId).filter((i) => i.type === "sticky" && !i.data?.hidden && (i.data?.text || "").trim());

  try {
    if (b.action === "ideas") {
      const question = String(b.question || session?.question || "").slice(0, 240);
      if (!question) return NextResponse.json({ error: "Add a brainstorm question first." }, { status: 400 });
      const count = Math.max(3, Math.min(12, Number(b.count) || 8));
      const existing = stickies.filter((i) => !session || i.data.sessionId === session.id).map((i) => i.data.text).slice(0, 80);
      const ideas = cleanIdeas(await generateJSON(BRAINSTORM_SYSTEM, ideasPrompt(question, existing, count)), count);
      if (!ideas.length) return NextResponse.json({ error: "The AI didn't come up with ideas. Try rewording the question." }, { status: 422 });
      return NextResponse.json({ ideas });
    }
    const wanted = new Set(Array.isArray(b.ids) ? b.ids.map(String) : []);
    const pool = stickies.filter((i) => wanted.has(i.id)).slice(0, 150);
    if (pool.length < 3) return NextResponse.json({ error: "Add at least 3 stickies with text to cluster." }, { status: 400 });
    const keyToId = Object.fromEntries(pool.map((i, n) => [`n${n + 1}`, i.id]));
    const raw = await generateJSON(BRAINSTORM_SYSTEM, clusterPrompt(session?.question || "", pool.map((i, n) => ({ key: `n${n + 1}`, text: i.data.text.slice(0, 200) }))));
    return NextResponse.json({ themes: cleanThemes(raw, keyToId) });
  } catch (e) {
    if (e instanceof AIError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("brainstorm failed", e);
    return NextResponse.json({ error: "The AI request failed. Try again." }, { status: 502 });
  }
}
