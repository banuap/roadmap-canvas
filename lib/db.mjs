// SQLite storage using Node's built-in node:sqlite (no native build needed).
// Shared by the Next.js app and the WebSocket server in one process.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const ITEM_TYPES = ["text", "frame", "doc", "sticky", "card", "table", "timeline", "matrix", "node", "lanes", "note", "connector"];
const PALETTE = ["#BF5549", "#446CA9", "#1B7C97", "#B95E04", "#994473", "#597235", "#037DAE", "#5F704C"];
const SESSION_DAYS = 30;

function open() {
  const file = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "roadmap.db");
  mkdirSync(path.dirname(file), { recursive: true });
  const d = new DatabaseSync(file);
  d.exec("pragma busy_timeout = 5000; pragma journal_mode = WAL; pragma foreign_keys = ON;");
  d.exec(`
    create table if not exists users (
      id text primary key, email text not null unique collate nocase, name text not null,
      color text not null, pass_hash text not null, created_at text not null);
    create table if not exists sessions (
      token text primary key, user_id text not null references users(id) on delete cascade, expires_at text not null);
    create table if not exists boards (
      id text primary key, title text not null, owner text not null references users(id) on delete cascade,
      created_at text not null, updated_at text not null);
    create table if not exists board_members (
      board_id text not null references boards(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      role text not null default 'editor', joined_at text not null, primary key (board_id, user_id));
    create table if not exists items (
      id text primary key, board_id text not null references boards(id) on delete cascade, type text not null,
      x real not null default 0, y real not null default 0, w real not null default 200, h real not null default 120,
      z integer not null default 1, data text not null default '{}',
      created_by text references users(id) on delete set null, created_at text not null, updated_at text not null);
    create index if not exists items_board on items(board_id);
    create index if not exists sessions_user on sessions(user_id);
  `);
  d.exec(`create table if not exists meta (k text primary key, v text)`);
  if (!d.prepare("select 1 from meta where k = 'palette_v2'").get()) {
    const map = { "#e0456b": "#BF5549", "#3b5bfd": "#446CA9", "#0f9a8a": "#1B7C97", "#d68a00": "#B95E04", "#8a4bf0": "#994473", "#c2410c": "#597235", "#0e7490": "#037DAE", "#be185d": "#5F704C" };
    const up = d.prepare("update users set color = ? where lower(color) = ?");
    for (const [a, b] of Object.entries(map)) up.run(b, a);
    d.prepare("insert into meta (k, v) values ('palette_v2', '1')").run();
  }
  return d;
}

// Opened on first use (not at import) so build workers don't race for the file.
const g = globalThis;
const conn = () => g.__roadmapDb || (g.__roadmapDb = open());
export const db = { prepare: (sql) => conn().prepare(sql), exec: (sql) => conn().exec(sql) };
const now = () => new Date().toISOString();
const plain = (r) => (r ? { ...r } : r); // node:sqlite rows have a null prototype
function tx(fn) {
  db.exec("begin");
  try { const out = fn(); db.exec("commit"); return out; }
  catch (e) { db.exec("rollback"); throw e; }
}
const uuid = () => crypto.randomUUID();

/* ---------- users & sessions ---------- */
function hash(password, salt = crypto.randomBytes(16).toString("hex")) {
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString("hex")}`;
}
function verify(password, stored) {
  const [salt, h] = stored.split(":");
  const a = Buffer.from(h, "hex"), b = crypto.scryptSync(password, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const publicUser = (u) => u && { id: u.id, email: u.email, name: u.name, color: u.color };

export function createUser({ email, name, password }) {
  const id = uuid();
  const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
  db.prepare("insert into users (id,email,name,color,pass_hash,created_at) values (?,?,?,?,?,?)").run(id, email.trim(), name.trim(), color, hash(password), now());
  return publicUser({ id, email, name, color });
}
export function verifyUser(email, password) {
  const u = db.prepare("select * from users where email = ?").get(email.trim());
  return u && verify(password, u.pass_hash) ? publicUser(plain(u)) : null;
}
export function emailTaken(email) { return !!db.prepare("select 1 from users where email = ?").get(email.trim()); }
export function createSession(userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  const exp = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  db.prepare("insert into sessions (token,user_id,expires_at) values (?,?,?)").run(token, userId, exp);
  return { token, maxAge: SESSION_DAYS * 86400 };
}
export function userFromToken(token) {
  if (!token) return null;
  return publicUser(db.prepare("select u.* from sessions s join users u on u.id = s.user_id where s.token = ? and s.expires_at > ?").get(token, now()));
}
export function deleteSession(token) { db.prepare("delete from sessions where token = ?").run(token); }

/* ---------- boards ---------- */
export function listBoards(userId) {
  return db.prepare(`select b.id, b.title, b.owner, b.updated_at from boards b
    join board_members m on m.board_id = b.id and m.user_id = ? order by b.updated_at desc`).all(userId).map(plain);
}
export function createBoard(userId, title = "Untitled board") {
  const id = uuid(), t = now();
  tx(() => {
    db.prepare("insert into boards (id,title,owner,created_at,updated_at) values (?,?,?,?,?)").run(id, title, userId, t, t);
    db.prepare("insert into board_members (board_id,user_id,role,joined_at) values (?,?,'owner',?)").run(id, userId, t);
  });
  return id;
}
export function getBoard(id) { return plain(db.prepare("select * from boards where id = ?").get(id)); }
/** Anyone signed in who has the link joins as an editor. */
export function joinBoard(boardId, userId) {
  db.prepare("insert or ignore into board_members (board_id,user_id,role,joined_at) values (?,?,'editor',?)").run(boardId, userId, now());
}
export function isMember(boardId, userId) {
  return !!db.prepare("select 1 from board_members where board_id = ? and user_id = ?").get(boardId, userId);
}
export function renameBoard(id, title) { db.prepare("update boards set title = ?, updated_at = ? where id = ?").run(title, now(), id); }
export function boardMembers(id) {
  return db.prepare("select u.id, u.name, u.color from board_members m join users u on u.id = m.user_id where m.board_id = ?").all(id).map(plain);
}
const touch = (boardId) => db.prepare("update boards set updated_at = ? where id = ?").run(now(), boardId);

/* ---------- items ---------- */
const rowOut = (r) => r && { ...r, data: JSON.parse(r.data || "{}") };
const ITEM_COLS = ["x", "y", "w", "h", "z", "data"];
export function listItems(boardId) { return db.prepare("select * from items where board_id = ?").all(boardId).map(rowOut); }
export function insertItem(it) {
  const t = now();
  db.prepare(`insert into items (id,board_id,type,x,y,w,h,z,data,created_by,created_at,updated_at)
    values (?,?,?,?,?,?,?,?,?,?,?,?)`).run(it.id, it.board_id, it.type, it.x, it.y, it.w, it.h, it.z, JSON.stringify(it.data || {}), it.created_by ?? null, t, t);
  touch(it.board_id);
  return rowOut(db.prepare("select * from items where id = ?").get(it.id));
}
export function updateItem(boardId, id, patch) {
  const cols = ITEM_COLS.filter((k) => k in patch); // fixed whitelist, safe to interpolate
  if (!cols.length) return null;
  const vals = cols.map((k) => (k === "data" ? JSON.stringify(patch.data) : patch[k]));
  const res = db.prepare(`update items set ${cols.map((k) => `${k} = ?`).join(", ")}, updated_at = ? where id = ? and board_id = ?`)
    .run(...vals, now(), id, boardId);
  if (!res.changes) return null;
  touch(boardId);
  return rowOut(db.prepare("select * from items where id = ?").get(id));
}
export function deleteItems(boardId, ids) {
  const del = db.prepare("delete from items where id = ? and board_id = ?");
  tx(() => ids.forEach((id) => del.run(id, boardId)));
  touch(boardId);
}

/* ---------- work items (Scrum backlog) ---------- */
export const WORK_KINDS = ["epic", "story", "bug"];
export const WORK_STATUSES = ["New", "Refining", "Ready", "In sprint", "Done"];
export const POINTS = [0, 1, 2, 3, 5, 8, 13, 20, 40, 100];

let workReady = false;
function ensureWork() {
  if (workReady) return;
  db.exec(`
    create table if not exists work_items (
      id text primary key, board_id text not null references boards(id) on delete cascade,
      kind text not null, parent_id text, rank real not null default 0, status text not null default 'New',
      title text not null default '', points integer, canvas_item_id text, data text not null default '{}',
      created_by text references users(id) on delete set null, created_at text not null, updated_at text not null);
    create index if not exists work_board on work_items(board_id);
  `);
  workReady = true;
}
const workOut = (r) => r && { ...r, data: JSON.parse(r.data || "{}") };
export function listWork(boardId) {
  ensureWork();
  return db.prepare("select * from work_items where board_id = ? order by rank").all(boardId).map(workOut);
}
export function getWork(id) { ensureWork(); return workOut(db.prepare("select * from work_items where id = ?").get(id)); }
export function insertWork(w) {
  ensureWork();
  const t = now();
  db.prepare(`insert into work_items (id,board_id,kind,parent_id,rank,status,title,points,canvas_item_id,data,created_by,created_at,updated_at)
    values (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(w.id, w.board_id, w.kind, w.parent_id ?? null, w.rank, w.status, w.title, w.points ?? null,
    w.canvas_item_id ?? null, JSON.stringify(w.data || {}), w.created_by ?? null, t, t);
  touch(w.board_id);
  return getWork(w.id);
}
const WORK_COLS = ["kind", "parent_id", "rank", "status", "title", "points", "canvas_item_id", "data"];
export function updateWork(boardId, id, patch) {
  ensureWork();
  const cols = WORK_COLS.filter((k) => k in patch); // fixed whitelist
  if (!cols.length) return null;
  const vals = cols.map((k) => (k === "data" ? JSON.stringify(patch.data) : patch[k]));
  const res = db.prepare(`update work_items set ${cols.map((k) => `${k} = ?`).join(", ")}, updated_at = ? where id = ? and board_id = ?`)
    .run(...vals, now(), id, boardId);
  if (!res.changes) return null;
  touch(boardId);
  return getWork(id);
}
/** Deletes items; children of deleted epics are kept and detached. Returns detached child rows. */
export function deleteWork(boardId, ids) {
  ensureWork();
  const detached = [];
  tx(() => {
    for (const id of ids) {
      const kids = db.prepare("select id from work_items where parent_id = ? and board_id = ?").all(id, boardId);
      db.prepare("update work_items set parent_id = null, updated_at = ? where parent_id = ? and board_id = ?").run(now(), id, boardId);
      kids.forEach((k) => detached.push(k.id));
      db.prepare("delete from work_items where id = ? and board_id = ?").run(id, boardId);
    }
  });
  touch(boardId);
  return detached.filter((id) => !ids.includes(id)).map(getWork).filter(Boolean);
}

/* ---------- brainstorm sessions ---------- */
let bsReady = false;
function ensureBs() {
  if (bsReady) return;
  db.exec(`
    create table if not exists brainstorms (board_id text primary key references boards(id) on delete cascade, state text not null);
    create table if not exists brainstorm_votes (
      session_id text not null, user_id text not null, item_id text not null, n integer not null,
      primary key (session_id, user_id, item_id));
  `);
  bsReady = true;
}
export function getItem(id) { return rowOut(db.prepare("select * from items where id = ?").get(id)); }
export function getBrainstorm(boardId) {
  ensureBs();
  const r = db.prepare("select state from brainstorms where board_id = ?").get(boardId);
  return r ? JSON.parse(r.state) : null;
}
export function saveBrainstorm(boardId, s) {
  ensureBs();
  db.prepare("insert into brainstorms (board_id, state) values (?, ?) on conflict(board_id) do update set state = excluded.state").run(boardId, JSON.stringify(s));
}
export function endBrainstorm(boardId, sessionId) {
  ensureBs();
  tx(() => {
    db.prepare("delete from brainstorms where board_id = ?").run(boardId);
    db.prepare("delete from brainstorm_votes where session_id = ?").run(sessionId);
  });
}
export function listVotes(sessionId) {
  ensureBs();
  return db.prepare("select user_id, item_id, n from brainstorm_votes where session_id = ?").all(sessionId).map(plain);
}
export function setVote(sessionId, userId, itemId, n) {
  ensureBs();
  if (n <= 0) db.prepare("delete from brainstorm_votes where session_id = ? and user_id = ? and item_id = ?").run(sessionId, userId, itemId);
  else db.prepare(`insert into brainstorm_votes (session_id, user_id, item_id, n) values (?, ?, ?, ?)
    on conflict(session_id, user_id, item_id) do update set n = excluded.n`).run(sessionId, userId, itemId, n);
}
