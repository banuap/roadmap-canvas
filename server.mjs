// Local server: Next.js app + WebSocket hub for live boards, in one process.
//   npm run dev     → development with hot reload
//   npm start       → production (run `npm run build` first)
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import next from "next";
import { WebSocketServer } from "ws";

// node:sqlite is stable enough for this app; silence its experimental notice.
const emit = process.emitWarning;
process.emitWarning = (w, ...a) => (String(w).includes("SQLite") ? undefined : emit.call(process, w, ...a));

// Load .env.local / .env before anything reads process.env
for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

if (!existsSync(".env.local") && !existsSync(".env")) {
  const near = [".env.local.example", ".env.local.txt", "env.local"].find((f) => existsSync(f));
  console.log(`\n  No .env.local found in ${process.cwd()}${near ? `. Found "${near}". Rename it to ".env.local".` : ". Copy .env.example to .env.local and add your key."}`);
}

const dev = !process.argv.includes("--production");
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";

const { userFromToken, getBoard, isMember, listItems, insertItem, updateItem, deleteItems, renameBoard, ITEM_TYPES,
  listWork, insertWork, updateWork, deleteWork, WORK_KINDS, WORK_STATUSES, POINTS,
  getItem, getBrainstorm, saveBrainstorm, endBrainstorm, listVotes, setVote } = await import("./lib/db.mjs");
import { randomUUID } from "node:crypto";

const app = next({ dev, hostname: "localhost", port });
const handle = app.getRequestHandler();
await app.prepare();
const upgradeNext = typeof app.getUpgradeHandler === "function" ? app.getUpgradeHandler() : null;

const server = createServer((req, res) => handle(req, res));
const wss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });
const rooms = new Map(); // boardId -> Set<client>

const UUID = /^[0-9a-f-]{36}$/i;
const cookieValue = (header = "", name) => header.split(";").map((s) => s.trim()).find((s) => s.startsWith(name + "="))?.slice(name.length + 1);

server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname !== "/ws") return upgradeNext ? upgradeNext(req, socket, head) : socket.destroy();
  const user = userFromToken(decodeURIComponent(cookieValue(req.headers.cookie, "rc_session") || ""));
  const boardId = url.searchParams.get("board") || "";
  if (!user || !UUID.test(boardId) || !getBoard(boardId) || !isMember(boardId, user.id)) {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n"); socket.destroy(); return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => onConnect(ws, user, boardId));
});

/* ---------- brainstorm helpers ---------- */
// What a given viewer is allowed to see of an item: silent-mode ideas stay hidden from everyone but their author.
function itemFor(row, uid, s) {
  const d = row?.data;
  if (!d?.sessionId) return row;
  let out = row;
  if (d.hidden && row.created_by !== uid) out = { ...row, data: { ...d, text: "", masked: true } };
  if (s?.anonymous && s.id === d.sessionId) out = { ...out, created_by: null };
  return out;
}
function relayItem(boardId, row, except) {
  const s = getBrainstorm(boardId);
  for (const c of rooms.get(boardId) || []) if (c !== except) sendTo(c, { t: "upsert", item: itemFor(row, c.user.id, s) });
}
function bsStateFor(boardId, uid, s = getBrainstorm(boardId), votes = s ? listVotes(s.id) : []) {
  if (!s) return { t: "bs:state", state: null, now: Date.now() };
  const mine = {}, totals = {}, voters = new Set();
  for (const v of votes) {
    voters.add(v.user_id);
    if (v.user_id === uid) mine[v.item_id] = v.n;
    totals[v.item_id] = (totals[v.item_id] || 0) + v.n;
  }
  return { t: "bs:state", state: s, myVotes: mine, totals: s.phase === "results" ? totals : null, voters: voters.size, now: Date.now() };
}
function broadcastBs(boardId) {
  const s = getBrainstorm(boardId), votes = s ? listVotes(s.id) : [];
  for (const c of rooms.get(boardId) || []) sendTo(c, bsStateFor(boardId, c.user.id, s, votes));
}
const sessionItems = (boardId, sid) => listItems(boardId).filter((i) => i.data?.sessionId === sid);

function sendTo(client, msg) { if (client.ws.readyState === 1) client.ws.send(JSON.stringify(msg)); }
function relay(boardId, msg, except) {
  const s = JSON.stringify(msg);
  for (const c of rooms.get(boardId) || []) if (c !== except && c.ws.readyState === 1) c.ws.send(s);
}
function presence(boardId) {
  const seen = new Map();
  for (const c of rooms.get(boardId) || []) seen.set(c.user.id, { uid: c.user.id, name: c.user.name, color: c.user.color });
  relay(boardId, { t: "presence", online: [...seen.values()] });
}

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Math.max(-1e6, Math.min(1e6, Number(v))) : d);
function cleanItem(it) {
  if (!it || !UUID.test(String(it.id)) || !ITEM_TYPES.includes(it.type)) return null;
  const data = it.data && typeof it.data === "object" ? it.data : {};
  if (JSON.stringify(data).length > 100_000) return null;
  return { id: it.id, type: it.type, x: num(it.x), y: num(it.y), w: Math.max(10, num(it.w, 200)), h: Math.max(10, num(it.h, 120)), z: Math.round(num(it.z, 1)), data };
}
function cleanPatch(p = {}) {
  const out = {};
  for (const k of ["x", "y", "w", "h", "z"]) if (k in p) out[k] = num(p[k]);
  if (p.data && typeof p.data === "object" && JSON.stringify(p.data).length <= 100_000) out.data = p.data;
  return out;
}

const str = (v, n) => String(v ?? "").slice(0, n);
const optId = (v) => (v == null || v === "" ? null : UUID.test(String(v)) ? String(v) : undefined);
function cleanWorkData(d = {}) {
  const n = (v, lo, hi) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Math.max(lo, Math.min(hi, Number(v))));
  const w = d.wsjf || {}, r = d.rice || {};
  return {
    description: str(d.description, 8000),
    acceptance: (Array.isArray(d.acceptance) ? d.acceptance : []).slice(0, 30).map((a) => str(a, 600)),
    notes: str(d.notes, 4000),
    wsjf: { bv: n(w.bv, 0, 100), tc: n(w.tc, 0, 100), rr: n(w.rr, 0, 100), size: n(w.size, 0, 100) },
    rice: { reach: n(r.reach, 0, 1e9), impact: n(r.impact, 0, 3), confidence: n(r.confidence, 0, 100), effort: n(r.effort, 0, 1e4) },
  };
}
function cleanWork(p, partial) {
  const out = {};
  if ("kind" in p) { if (!WORK_KINDS.includes(p.kind)) return null; out.kind = p.kind; }
  if ("status" in p) { if (!WORK_STATUSES.includes(p.status)) return null; out.status = p.status; }
  if ("title" in p) out.title = str(p.title, 300);
  if ("points" in p) { if (p.points != null && !POINTS.includes(Number(p.points))) return null; out.points = p.points == null ? null : Number(p.points); }
  if ("rank" in p) out.rank = num(p.rank);
  for (const k of ["parent_id", "canvas_item_id"]) if (k in p) { const v = optId(p[k]); if (v === undefined) return null; out[k] = v; }
  if ("data" in p) out.data = cleanWorkData(p.data);
  if (!partial && (!out.kind || !UUID.test(String(p.id)))) return null;
  if (!partial) return { status: "New", title: "", points: null, rank: 0, data: cleanWorkData({}), ...out, id: p.id };
  return out;
}

function onConnect(ws, user, boardId) {
  const client = { ws, user, alive: true };
  if (!rooms.has(boardId)) rooms.set(boardId, new Set());
  rooms.get(boardId).add(client);
  const bs = getBrainstorm(boardId);
  sendTo(client, { t: "snapshot", items: listItems(boardId).map((i) => itemFor(i, user.id, bs)), work: listWork(boardId) });
  sendTo(client, bsStateFor(boardId, user.id, bs));
  presence(boardId);

  ws.on("pong", () => (client.alive = true));
  ws.on("message", (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    const ack = (ok, extra = {}) => m.rid && sendTo(client, { t: "ack", rid: m.rid, ok, ...extra });
    try {
      switch (m.t) {
        case "create": {
          const it = cleanItem(m.item);
          if (!it) return ack(false, { error: "Invalid item" });
          const s = getBrainstorm(boardId);
          if (it.data.sessionId && it.data.sessionId !== s?.id) delete it.data.sessionId;
          // Only the server decides what's hidden: ideas added during silent ideation
          it.data.hidden = !!(s && it.data.sessionId === s.id && s.phase === "ideate" && s.silent && !it.data.ai);
          if (!it.data.hidden) delete it.data.hidden;
          const row = insertItem({ ...it, board_id: boardId, created_by: user.id });
          relayItem(boardId, row, client);
          return ack(true, { item: itemFor(row, user.id, s) });
        }
        case "update": {
          const patch = cleanPatch(m.patch);
          const cur = getItem(String(m.id));
          if (!cur || cur.board_id !== boardId) return ack(false, { error: "Item not found" });
          if (patch.data) {
            if (cur.data?.hidden && cur.created_by !== user.id) delete patch.data; // can't edit someone's hidden idea
            else {
              // keep server-owned flags
              for (const k of ["hidden", "sessionId", "dots"]) { if (k in cur.data) patch.data[k] = cur.data[k]; else delete patch.data[k]; }
            }
          }
          const row = updateItem(boardId, String(m.id), patch);
          if (!row) return ack(false, { error: "Item not found" });
          relayItem(boardId, row, client);
          return ack(true, { item: itemFor(row, user.id, getBrainstorm(boardId)) });
        }
        case "delete": {
          const ids = (Array.isArray(m.ids) ? m.ids : []).filter((x) => UUID.test(String(x))).slice(0, 500);
          deleteItems(boardId, ids);
          relay(boardId, { t: "delete", ids }, client);
          return ack(true);
        }
        case "wi:create": {
          const w = cleanWork(m.item || {}, false);
          if (!w) return ack(false, { error: "Invalid work item" });
          if (w.parent_id === w.id) w.parent_id = null;
          const row = insertWork({ ...w, board_id: boardId, created_by: user.id });
          relay(boardId, { t: "wi:upsert", item: row }, client);
          return ack(true, { item: row });
        }
        case "wi:update": {
          const patch = cleanWork(m.patch || {}, true);
          if (!patch) return ack(false, { error: "Invalid change" });
          if (patch.parent_id === m.id) patch.parent_id = null;
          const row = updateWork(boardId, String(m.id), patch);
          if (!row) return ack(false, { error: "Work item not found" });
          relay(boardId, { t: "wi:upsert", item: row }, client);
          return ack(true, { item: row });
        }
        case "wi:delete": {
          const ids = (Array.isArray(m.ids) ? m.ids : []).filter((x) => UUID.test(String(x))).slice(0, 500);
          const detached = deleteWork(boardId, ids);
          relay(boardId, { t: "wi:delete", ids }, client);
          detached.forEach((row) => relay(boardId, { t: "wi:upsert", item: row }));
          return ack(true);
        }
        case "bs:start": {
          if (getBrainstorm(boardId)) return ack(false, { error: "A brainstorm is already running on this board." });
          const clamp = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Math.round(Number(v)))) : d);
          const minutes = clamp(m.minutes, 1, 60, 5);
          const st = { id: randomUUID(), phase: "ideate", question: str(m.question, 240) || "How might we…", endsAt: Date.now() + minutes * 60000,
            minutes, silent: !!m.silent, anonymous: !!m.anonymous, votesPer: clamp(m.votesPer, 1, 20, 5), frameId: optId(m.frameId) || null,
            facilitator: user.id, facilitatorName: user.name, startedAt: Date.now() };
          saveBrainstorm(boardId, st);
          broadcastBs(boardId);
          return ack(true, { state: st });
        }
        case "bs:time": case "bs:phase": case "bs:end": {
          const st = getBrainstorm(boardId);
          if (!st) return ack(false, { error: "No brainstorm is running." });
          if (st.facilitator !== user.id && getBoard(boardId)?.owner !== user.id) return ack(false, { error: "Only the facilitator can do that." });
          if (m.t === "bs:time") {
            st.endsAt = Math.max(Date.now(), st.endsAt) + Math.max(-30, Math.min(30, Number(m.minutes) || 1)) * 60000;
            saveBrainstorm(boardId, st); broadcastBs(boardId); return ack(true);
          }
          if (m.t === "bs:phase") {
            const next = String(m.phase);
            if (!["ideate", "review", "vote", "results"].includes(next)) return ack(false, { error: "Unknown phase" });
            if (st.phase === "ideate" && next !== "ideate") {
              // Reveal everyone's ideas
              for (const it of sessionItems(boardId, st.id)) if (it.data.hidden) {
                const { hidden, ...rest } = it.data;
                const row = updateItem(boardId, it.id, { data: rest });
                if (row) relay(boardId, { t: "upsert", item: st.anonymous ? { ...row, created_by: null } : row });
              }
            }
            if (next === "ideate" && st.phase !== "ideate") st.endsAt = Date.now() + (st.minutes || 5) * 60000;
            st.phase = next; saveBrainstorm(boardId, st); broadcastBs(boardId); return ack(true);
          }
          // bs:end → keep dot totals on the stickies, then clear the session
          const totals = {};
          for (const v of listVotes(st.id)) totals[v.item_id] = (totals[v.item_id] || 0) + v.n;
          for (const it of sessionItems(boardId, st.id)) {
            const { hidden, sessionId, ...rest } = it.data;
            if (totals[it.id]) rest.dots = totals[it.id];
            const row = updateItem(boardId, it.id, { data: rest });
            if (row) relay(boardId, { t: "upsert", item: row });
          }
          endBrainstorm(boardId, st.id);
          broadcastBs(boardId);
          return ack(true);
        }
        case "bs:vote": {
          const st = getBrainstorm(boardId);
          if (!st || st.phase !== "vote") return ack(false, { error: "Voting isn't open." });
          const it = getItem(String(m.itemId));
          if (!it || it.board_id !== boardId || it.data?.sessionId !== st.id) return ack(false, { error: "You can only vote on ideas in this brainstorm." });
          const mine = listVotes(st.id).filter((v) => v.user_id === user.id);
          const used = mine.reduce((n, v) => n + v.n, 0), cur = mine.find((v) => v.item_id === it.id)?.n || 0;
          const delta = Number(m.delta) > 0 ? 1 : -1;
          if (delta > 0 && used >= st.votesPer) return ack(false, { error: `You've used all ${st.votesPer} dots.` });
          if (delta < 0 && cur <= 0) return ack(false, { error: "No dot to remove." });
          setVote(st.id, user.id, it.id, cur + delta);
          sendTo(client, bsStateFor(boardId, user.id, st));
          // others learn only how many people have voted
          const voters = new Set(listVotes(st.id).map((v) => v.user_id)).size;
          relay(boardId, { t: "bs:voters", voters }, client);
          return ack(true);
        }
        case "title": {
          const title = String(m.title || "Untitled board").slice(0, 120);
          renameBoard(boardId, title);
          relay(boardId, { t: "title", title }, client);
          return ack(true);
        }
        case "cursor":
          return relay(boardId, { t: "cursor", uid: user.id, name: user.name, color: user.color, x: num(m.x), y: num(m.y) }, client);
        case "drag":
          return relay(boardId, { t: "drag", id: String(m.id), x: num(m.x), y: num(m.y),
            children: (Array.isArray(m.children) ? m.children : []).slice(0, 300).map((c) => ({ id: String(c.id), x: num(c.x), y: num(c.y) })) }, client);
        case "agent":
          return relay(boardId, { t: "agent", uid: user.id, by: user.name, visible: !!m.visible, busy: !!m.busy, status: String(m.status || "").slice(0, 140), x: num(m.x), y: num(m.y) }, client);
      }
    } catch (e) {
      console.error("ws message failed", e);
      ack(false, { error: "Server error" });
    }
  });
  ws.on("close", () => {
    const room = rooms.get(boardId);
    room?.delete(client);
    if (room && !room.size) rooms.delete(boardId); else presence(boardId);
  });
}

// Drop dead connections
setInterval(() => {
  for (const room of rooms.values()) for (const c of room) {
    if (!c.alive) { c.ws.terminate(); continue; }
    c.alive = false; c.ws.ping();
  }
}, 30000);

server.listen(port, host, () => {
  const lan = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === "IPv4" && !i.internal)?.address;
  console.log(`\n  Roadmap Canvas ${dev ? "(dev)" : ""} running`);
  console.log(`  This computer:  http://localhost:${port}`);
  if (host === "0.0.0.0" && lan) console.log(`  Your network:   http://${lan}:${port}  (share with teammates)`);
  const provider = (process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? "gemini" : process.env.ANTHROPIC_API_KEY ? "anthropic" : "")).toLowerCase();
  const keyOk = provider === "gemini" ? process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.startsWith("paste-") : provider === "anthropic" ? process.env.ANTHROPIC_API_KEY : false;
  if (keyOk) console.log(`  AI teammate:    ${provider === "gemini" ? process.env.GEMINI_MODEL || "gemini-3.6-flash" : process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5"}`);
  else console.log("  Note: no AI key found, so the AI teammate is off. Add GEMINI_API_KEY to .env.local and restart.");
  console.log("");
});
