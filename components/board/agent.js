import { uid } from "./uid";
// Plays an AI board plan: the agent cursor moves to each spot and places items one by one.
// Items are written to the database as they're placed, so teammates watch the board build live.

const sleep = (ms, signal) => new Promise((res, rej) => {
  const t = setTimeout(res, ms);
  signal?.addEventListener("abort", () => { clearTimeout(t); rej(new Error("aborted")); }, { once: true });
});

export const BG_TYPES = new Set(["frame", "lanes", "matrix"]);

export function bounds(list) {
  if (!list.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x1 = Math.min(...list.map((i) => i.x)), y1 = Math.min(...list.map((i) => i.y));
  const x2 = Math.max(...list.map((i) => i.x + i.w)), y2 = Math.max(...list.map((i) => i.y + i.h));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

const textLength = (it) => {
  const d = it.data || {};
  if (it.type === "doc") return (d.title || "").length + (d.sections || []).reduce((n, s) => n + (s.heading || "").length + (s.body || "").length + (s.bullets || []).join("").length, 0);
  return (d.text || d.title || "").length;
};

export async function playPlan({ plan, boardId, existing, create, say, fitTo, signal }) {
  const shapes = plan.items.filter((i) => i.type !== "connector");
  const pb = bounds(shapes);
  const eb = bounds(existing.filter((i) => i.type !== "connector"));
  const ox = existing.length ? eb.x + eb.w + 240 - pb.x : -pb.x;
  const oy = existing.length ? eb.y - pb.y : -pb.y;
  fitTo({ x: pb.x + ox, y: pb.y + oy - 60, w: pb.w, h: pb.h + 60 });

  const ids = Object.fromEntries(plan.items.map((i) => [i.key, uid()]));
  const placed = {};
  say({ visible: true, busy: true, status: "Building your board", x: pb.x + ox + pb.w / 2, y: pb.y + oy + pb.h / 2 });
  await sleep(900, signal);

  for (const it of plan.items) {
    let x = it.x + ox, y = it.y + oy, target;
    if (it.type === "connector") {
      const b = placed[it.data.to];
      if (!b) continue;
      target = { x: b.x - 8, y: b.y + b.h / 2 };
    } else {
      target = { x: x + Math.min(it.w, 240) - 16, y: y + 14 };
    }
    say({ x: target.x, y: target.y, status: it.type === "connector" ? "Connecting the pieces" : `Adding ${labelFor(it)}` });
    await sleep(520, signal);
    const row = {
      id: ids[it.key], board_id: boardId, type: it.type,
      x: it.type === "connector" ? 0 : x, y: it.type === "connector" ? 0 : y,
      w: it.w, h: it.h, z: BG_TYPES.has(it.type) ? 0 : 1,
      data: it.type === "connector" ? { ...it.data, from: ids[it.data.from], to: ids[it.data.to] } : it.data,
    };
    const ok = await create(row);
    if (!ok) throw new Error("write-failed");
    placed[it.key] = { x, y, w: it.w, h: it.h };
    const reveal = it.type === "doc" || it.type === "text" ? Math.min(3200, textLength(it) * 6) : 0;
    await sleep(Math.max(it.type === "timeline" ? 1000 : 260, reveal), signal);
  }
  say({ busy: false, status: plan.done_status });
  await sleep(2200, signal);
  say({ visible: false, status: "" });
}

function labelFor(it) {
  const d = it.data || {};
  const name = d.title || d.label || d.text || "";
  const kind = { text: "the title", frame: "a section", doc: "a doc", sticky: "a sticky", card: "a card", table: "a table", timeline: "the timeline", matrix: "a matrix", node: "a box", lanes: "swimlanes", note: "a note" }[it.type] || "an item";
  return name ? `${kind}: ${name.slice(0, 32)}` : kind;
}
