import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth.mjs";
import { getBoard, getWork, isMember, listWork } from "@/lib/db.mjs";
import { ASSIST_SYSTEM, assistPrompt, cleanAssist } from "@/lib/ai/assist";
import { AIError, activeProvider, generateJSON } from "@/lib/ai/providers";

export const runtime = "nodejs";
export const maxDuration = 90;

const hits = new Map();
function limited(userId) {
  const max = Number(process.env.AI_REQUESTS_PER_HOUR || 30) * 3; // story helpers are small; allow more
  const now = Date.now();
  const l = (hits.get(userId) || []).filter((t) => t > now - 3600_000);
  if (l.length >= max) { hits.set(userId, l); return true; }
  l.push(now); hits.set(userId, l); return false;
}

export async function POST(request) {
  const user = getUser();
  if (!user) return NextResponse.json({ error: "Sign in to use the AI helpers." }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const action = ["write", "split", "breakdown"].includes(b.action) ? b.action : null;
  const boardId = String(b.boardId || ""), itemId = String(b.itemId || "");
  if (!action) return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  if (!/^[0-9a-f-]{36}$/i.test(boardId) || !isMember(boardId, user.id)) return NextResponse.json({ error: "You don't have access to this board." }, { status: 403 });
  const item = getWork(itemId);
  if (!item || item.board_id !== boardId) return NextResponse.json({ error: "That item no longer exists." }, { status: 404 });
  if (!activeProvider()) return NextResponse.json({ error: "The AI isn't configured yet. Add GEMINI_API_KEY to .env.local and restart the server." }, { status: 500 });
  if (limited(user.id)) return NextResponse.json({ error: "You've reached the hourly AI limit. Try again later." }, { status: 429 });

  const all = listWork(boardId);
  const epic = item.parent_id ? all.find((w) => w.id === item.parent_id) : null;
  const siblings = all.filter((w) => w.id !== item.id && (item.kind === "epic" ? w.parent_id === item.id : w.parent_id === item.parent_id)).slice(0, 15).map((w) => w.title);
  const board = getBoard(boardId);

  try {
    const raw = await generateJSON(ASSIST_SYSTEM, assistPrompt(action, item, { product: board?.title || "Untitled", epic, siblings }));
    const out = cleanAssist(action, raw);
    if (action !== "write" && !out.stories.length) return NextResponse.json({ error: "The AI didn't suggest any stories. Add more detail to the description and try again." }, { status: 422 });
    if (action === "write" && !out.description) return NextResponse.json({ error: "The AI didn't return a rewrite. Try again." }, { status: 422 });
    return NextResponse.json(out);
  } catch (e) {
    if (e instanceof AIError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("assist failed", e);
    return NextResponse.json({ error: "The AI request failed. Try again." }, { status: 502 });
  }
}
