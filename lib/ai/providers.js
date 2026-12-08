// AI providers. Each returns the raw (unvalidated) board plan object; the route sanitizes it.
import { BUILD_TOOL, PLAN_FORMAT, SYSTEM_PROMPT } from "./plan";

export class AIError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

export function activeProvider() {
  const p = (process.env.AI_PROVIDER || "").toLowerCase();
  if (p === "gemini" || p === "anthropic") return p;
  return process.env.GEMINI_API_KEY ? "gemini" : process.env.ANTHROPIC_API_KEY ? "anthropic" : null;
}

/** Pull the first JSON object out of model text (handles ```json fences). */
export function parseJsonText(text) {
  const t = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try { return JSON.parse(t); } catch { /* fall through */ }
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { /* fall through */ } }
  throw new AIError("The AI returned something that wasn't a board. Try again or rephrase.");
}

async function gemini(userText, system = `${SYSTEM_PROMPT}\n\n${PLAN_FORMAT}`) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError("The AI isn't configured yet. Add GEMINI_API_KEY to .env.local.", 500);
  const model = process.env.GEMINI_MODEL || "gemini-3.6-flash";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: userText }] }],
      generationConfig: { responseMimeType: "application/json", maxOutputTokens: 32000 },
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`Gemini ${res.status}: ${detail.slice(0, 500)}`);
    if (res.status === 401 || res.status === 403) throw new AIError("Gemini rejected the API key. Check GEMINI_API_KEY in .env.local (the whole key, no spaces or quotes).", 502);
    if (res.status === 404) throw new AIError(`Gemini doesn't recognize the model "${model}". Check GEMINI_MODEL in .env.local.`, 502);
    if (res.status === 429) throw new AIError("Gemini is rate-limiting requests. Try again in a minute.", 429);
    throw new AIError("The Gemini request failed. Try again.", 502);
  }
  const json = await res.json();
  const cand = json.candidates?.[0];
  const text = (cand?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join("");
  if (!text) {
    const why = cand?.finishReason || json.promptFeedback?.blockReason || "empty response";
    throw new AIError(why === "MAX_TOKENS" ? "The board was too big for one request. Ask for a smaller first draft." : `Gemini didn't return a board (${why}). Try rephrasing.`);
  }
  return parseJsonText(text);
}

const JSON_TOOL = { name: "respond", description: "Return the answer as JSON.", input_schema: { type: "object", additionalProperties: true } };

async function anthropic(userText, system = SYSTEM_PROMPT, tool = BUILD_TOOL) {
  if (!process.env.ANTHROPIC_API_KEY) throw new AIError("The AI isn't configured yet. Add ANTHROPIC_API_KEY to .env.local.", 500);
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  try {
    const msg = await new Anthropic().messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      max_tokens: 12000,
      system,
      tools: [tool],
      tool_choice: { type: "tool", name: tool.name },
      messages: [{ role: "user", content: userText }],
    });
    const call = msg.content.find((c) => c.type === "tool_use");
    if (!call) throw new AIError("The AI didn't return a board. Try rephrasing.");
    return call.input;
  } catch (e) {
    if (e instanceof AIError) throw e;
    throw new AIError(e?.status === 429 ? "The AI is busy. Try again in a minute." : "The AI request failed. Try again.", e?.status === 429 ? 429 : 502);
  }
}

export async function generatePlan(userText) {
  const p = activeProvider();
  if (!p) throw new AIError("The AI isn't configured yet. Add GEMINI_API_KEY to .env.local.", 500);
  return p === "gemini" ? gemini(userText) : anthropic(userText);
}

/** Generic JSON call for smaller AI tasks (story writing, splitting). */
export async function generateJSON(system, userText) {
  const p = activeProvider();
  if (!p) throw new AIError("The AI isn't configured yet. Add GEMINI_API_KEY to .env.local.", 500);
  return p === "gemini" ? gemini(userText, system) : anthropic(userText, system, JSON_TOOL);
}
