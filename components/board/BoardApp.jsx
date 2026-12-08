"use client";
import { uid } from "./uid";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRoom } from "./useRoom";
import { ItemView, Editable, connectorPath, STICKY_COLORS, CARD_COLORS } from "./Items";
import { playPlan, bounds, BG_TYPES } from "./agent";
import BacklogView from "../work/BacklogView";
import PrioritizeView from "../work/PrioritizeView";
import StoryEditor from "../work/StoryEditor";
import { KINDS, nextRank } from "../work/rules";
import BrainstormPanel, { BrainstormBanner } from "../brainstorm/BrainstormPanel";
import { clusterLayout, spotIn } from "../brainstorm/layout";

const hashStr = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0) >>> 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const SCENARIOS = [
  ["Roadmap planning", "Build a 2027 product roadmap: a discovery brief, an impact vs effort matrix with our top ideas as stickies, a customer requests table and a quarterly timeline grouped by theme, with connectors between them."],
  ["Concept review", "Set up a concept review: three design variations as cards with pros and cons in a frame, a decision doc, and an interview guide for testing the winner."],
  ["Technical design", "Draft a technical design: architecture boxes for clients, services, infrastructure and external systems with labelled connectors, plus a doc with key decisions and open questions."],
  ["Process mapping", "Map our request-to-release process as swimlanes for Customer, Product, Engineering and Release, with step boxes, one decision, connectors, and a note calling out the bottleneck."],
  ["Backlog triage", "Cluster the stickies on this board into themes inside labelled frames and add a ranked table of themes with scores and a recommendation."],
  ["Release review", "Create a release review: frames for Building, In review and Shipped with cards, draft release notes as a doc, and an impact table."],
  ["Dependency mapping", "Map dependencies between our initiatives with boxes and connectors, and flag the critical path with a risk box and a note."],
];

const DEFAULTS = {
  sticky: { w: 150, h: 120, data: { text: "", color: "yellow", votes: [] } },
  card: { w: 260, h: 130, data: { title: "", note: "", status: "Exploring", theme: "", color: "blue", votes: [] } },
  text: { w: 360, h: 44, data: { text: "Title", size: 28 } },
  doc: { w: 300, h: 300, data: { title: "", sections: [{ heading: "Summary", body: "" }] } },
  node: { w: 170, h: 64, data: { title: "", subtitle: "", kind: "step" } },
  frame: { w: 640, h: 420, z: 0, data: { label: "Section" } },
  note: { w: 260, h: 40, data: { text: "" } },
};
const TOOLS = [["sticky", "Sticky", "▢"], ["card", "Card", "▭"], ["text", "Text", "T"], ["doc", "Doc", "▤"], ["node", "Box", "◻"], ["frame", "Frame", "#"], ["note", "Comment", "◌"]];

const Arrow = ({ c }) => (
  <svg viewBox="0 0 17 17"><path d="M2 1l12.5 6.6-5.6 1.6L6 15z" fill={c} stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" /></svg>
);

export default function BoardApp({ board, initialItems, initialWork = [], me, members }) {
  const handlers = useRef({ initialWork });
  const B = useRoom(board.id, me, initialItems, handlers.current);
  const presence = B;
  const { items } = B;
  const Bref = useRef(B); Bref.current = B;

  const [title, setTitle] = useState(board.title);
  const [tab, setTab] = useState("canvas");
  const [openWork, setOpenWork] = useState(null);
  const [bsOpen, setBsOpen] = useState(false);
  const [bsBusy, setBsBusy] = useState(false);
  const [bsErr, setBsErr] = useState("");
  const [arranging, setArranging] = useState(false);
  const fittedSession = useRef(null);
  const [view, setView] = useState({ x: 0, y: 0, s: 1 });
  const viewRef = useRef(view); viewRef.current = view;
  const [animCam, setAnimCam] = useState(false);
  const [selected, setSelected] = useState(null);
  const [agent, setAgent] = useState(null);
  const agentRef = useRef({});
  const [remoteAgents, setRemoteAgents] = useState({});
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [copied, setCopied] = useState(false);
  const [, setTick] = useState(0);
  const vpRef = useRef(null), promptRef = useRef(null), abortRef = useRef(null), drag = useRef(null), pan = useRef(null);

  handlers.current.onDrag = ({ id, x, y, children }) => {
    Bref.current.setLocal(id, { x, y });
    children?.forEach((c) => Bref.current.setLocal(c.id, { x: c.x, y: c.y }));
  };
  handlers.current.onAgent = (a) => setRemoteAgents((s) => ({ ...s, [a.uid]: { ...a, t: Date.now() } }));
  handlers.current.onTitle = (t) => setTitle(t);
  const presenceRef = useRef(presence); presenceRef.current = presence;

  const people = useMemo(() => {
    const m = {};
    members.forEach((p) => (m[p.id] = p));
    presence.online.forEach((o) => (m[o.uid] = { id: o.uid, name: o.name, color: o.color }));
    m[me.id] = me;
    return m;
  }, [members, presence.online, me]);

  // Re-render once a second so "fresh" entrance effects expire; drop stale remote agents.
  useEffect(() => {
    const iv = setInterval(() => {
      setTick((t) => t + 1);
      setRemoteAgents((s) => {
        const n = {}; let ch = false;
        for (const [k, v] of Object.entries(s)) { if (v.visible && Date.now() - v.t < 30000) n[k] = v; else ch = true; }
        return ch ? n : s;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  /* ---------- camera ---------- */
  const toWorld = useCallback((cx, cy) => {
    const r = vpRef.current.getBoundingClientRect(), v = viewRef.current;
    return { x: (cx - r.left - v.x) / v.s, y: (cy - r.top - v.y) / v.s };
  }, []);
  const center = useCallback(() => {
    const vp = vpRef.current, v = viewRef.current;
    return { x: (vp.clientWidth / 2 - v.x) / v.s, y: (vp.clientHeight / 2 - 40 - v.y) / v.s };
  }, []);
  const fitTo = useCallback((r, animate = true) => {
    const vp = vpRef.current; if (!vp) return;
    const W = vp.clientWidth, H = vp.clientHeight, pad = 80, bottom = 150;
    const s = Math.min(1.1, Math.max(0.12, Math.min((W - pad * 2) / Math.max(r.w, 1), (H - pad - bottom) / Math.max(r.h, 1))));
    setAnimCam(animate);
    setView({ s, x: (W - r.w * s) / 2 - r.x * s, y: Math.max(pad, (H - bottom - r.h * s) / 2 + 20) - r.y * s });
    if (animate) setTimeout(() => setAnimCam(false), 1300);
  }, []);
  const fitAll = useCallback((animate = true) => {
    const shapes = Object.values(Bref.current.itemsRef.current).filter((i) => i.type !== "connector");
    if (shapes.length) fitTo(bounds(shapes), animate);
    else { const vp = vpRef.current; setView({ s: 1, x: vp.clientWidth / 2 - 300, y: vp.clientHeight / 2 - 200 }); }
  }, [fitTo]);
  useEffect(() => { fitAll(false); }, [fitAll]);
  const zoomBy = (f, cx, cy) => setView((v) => {
    const s = Math.min(2.5, Math.max(0.12, v.s * f));
    const wx = (cx - v.x) / v.s, wy = (cy - v.y) / v.s;
    return { s, x: cx - wx * s, y: cy - wy * s };
  });

  useEffect(() => {
    const vp = vpRef.current;
    const onWheel = (e) => {
      if (e.target.closest(".b-ui")) return;
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, []);

  /* ---------- pointer: pan, drag, cursors ---------- */
  const onItemDown = useCallback((e, id) => {
    if (e.button !== 0) return;
    const t = e.target;
    if (t.closest("button")) return;
    if (t.isContentEditable && document.activeElement === t) return;
    e.stopPropagation();
    setSelected(id);
    const it = Bref.current.itemsRef.current[id];
    if (!it) return;
    const p = toWorld(e.clientX, e.clientY);
    let children = [];
    if (BG_TYPES.has(it.type)) {
      children = Object.values(Bref.current.itemsRef.current)
        .filter((o) => o.id !== id && o.type !== "connector" && !BG_TYPES.has(o.type) && o.x >= it.x && o.y >= it.y && o.x + o.w <= it.x + it.w + 1 && o.y + o.h <= it.y + it.h + 1)
        .map((o) => ({ id: o.id, dx: o.x - it.x, dy: o.y - it.y }));
    }
    drag.current = { id, ox: p.x - it.x, oy: p.y - it.y, sx: e.clientX, sy: e.clientY, moved: false, children };
  }, [toWorld]);

  const onCanvasDown = (e) => {
    if (e.button !== 0 || e.target.closest(".b-item") || e.target.closest(".b-ui") || e.target.closest(".b-hit")) return;
    setSelected(null);
    document.activeElement?.blur?.();
    pan.current = { sx: e.clientX, sy: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y };
    vpRef.current.classList.add("panning");
  };

  useEffect(() => {
    const move = (e) => {
      const w = toWorld(e.clientX, e.clientY);
      presenceRef.current.send("cursor", { uid: me.id, name: me.name, color: me.color, x: Math.round(w.x), y: Math.round(w.y) }, 50);
      if (pan.current) {
        const p = pan.current;
        setView((v) => ({ ...v, x: p.vx + e.clientX - p.sx, y: p.vy + e.clientY - p.sy }));
        return;
      }
      const d = drag.current;
      if (!d) return;
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
        d.moved = true;
        document.activeElement?.blur?.();
        Bref.current.dragging.current.add(d.id);
        d.children.forEach((c) => Bref.current.dragging.current.add(c.id));
      }
      const x = Math.round(w.x - d.ox), y = Math.round(w.y - d.oy);
      d.x = x; d.y = y;
      Bref.current.setLocal(d.id, { x, y });
      const kids = d.children.map((c) => ({ id: c.id, x: x + c.dx, y: y + c.dy }));
      kids.forEach((c) => Bref.current.setLocal(c.id, { x: c.x, y: c.y }));
      presenceRef.current.send("drag", { id: d.id, x, y, children: kids }, 40);
    };
    const up = () => {
      if (pan.current) { pan.current = null; vpRef.current?.classList.remove("panning"); }
      const d = drag.current;
      drag.current = null;
      if (!d?.moved) return;
      const BB = Bref.current;
      BB.update(d.id, { x: d.x, y: d.y });
      d.children.forEach((c) => BB.update(c.id, { x: d.x + c.dx, y: d.y + c.dy }));
      presenceRef.current.send("drag", { id: d.id, x: d.x, y: d.y, children: d.children.map((c) => ({ id: c.id, x: d.x + c.dx, y: d.y + c.dy })) });
      setTimeout(() => { BB.dragging.current.delete(d.id); d.children.forEach((c) => BB.dragging.current.delete(c.id)); }, 800);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [toWorld, me.id, me.name, me.color]);

  useEffect(() => {
    const key = (e) => {
      if (tab !== "canvas" || document.activeElement?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selected) { e.preventDefault(); B.remove(selected); setSelected(null); }
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [selected, B, tab]);

  /* ---------- editing ---------- */
  const onSave = useCallback((id, patch) => {
    const BB = Bref.current;
    BB.updateData(id, patch);
    // Keep a linked backlog item's title in step with its canvas card
    const wid = BB.itemsRef.current[id]?.data?.workItemId, t = patch.title ?? patch.text ?? patch.label;
    const w = wid && BB.workRef.current[wid];
    if (w && t != null && t && w.title !== t) BB.updateWork(wid, { title: t });
  }, []);
  const openLinked = useCallback((wid) => setOpenWork(wid), []);
  const makeWork = async (it, kind) => {
    const d = it.data || {};
    const w = await B.createWork({ id: uid(), kind, title: String(d.title || d.text || d.label || "Untitled").slice(0, 300), rank: nextRank(B.workRef.current),
      canvas_item_id: it.id, data: { description: d.note || d.subtitle || "", acceptance: [] } });
    if (w) { B.updateData(it.id, { workItemId: w.id }); setOpenWork(w.id); }
  };
  const syncCanvasTitle = (w, t) => {
    const c = w.canvas_item_id && B.itemsRef.current[w.canvas_item_id];
    if (!c) return;
    const field = ["sticky", "text", "note"].includes(c.type) ? "text" : c.type === "frame" ? "label" : "title";
    B.updateData(c.id, { [field]: t });
  };
  const showOnCanvas = (cid) => {
    const it = B.itemsRef.current[cid];
    setTab("canvas");
    if (!it) return;
    setSelected(cid);
    setTimeout(() => fitTo({ x: it.x - 240, y: it.y - 160, w: it.w + 480, h: it.h + 320 }), 40);
  };
  const addItem = async (type) => {
    const c = center(), d = DEFAULTS[type], id = uid();
    await B.create({ id, type, x: Math.round(c.x - d.w / 2 + Math.random() * 30), y: Math.round(c.y - d.h / 2 + Math.random() * 30), w: d.w, h: d.h, z: d.z ?? 1, data: structuredClone(d.data) });
    setSelected(id);
    setTimeout(() => document.querySelector(`[data-id="${id}"] .ed`)?.focus(), 80);
  };
  const toggleVote = (it) => {
    const v = new Set(it.data.votes || []);
    v.has(me.id) ? v.delete(me.id) : v.add(me.id);
    B.updateData(it.id, { votes: [...v] });
  };

  /* ---------- AI ---------- */
  const say = useCallback((patch) => {
    agentRef.current = { ...agentRef.current, ...patch };
    setAgent(agentRef.current);
    presenceRef.current.send("agent", { uid: me.id, by: me.name, ...agentRef.current });
  }, [me.id, me.name]);

  const runAI = async (text) => {
    const p = (text ?? prompt).trim();
    if (!p || busy) return;
    setBusy(true); setAiError("");
    const c = center();
    say({ visible: true, busy: true, status: "Thinking…", x: c.x, y: c.y });
    try {
      const res = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ boardId: board.id, prompt: p }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "The AI request failed. Try again.");
      setPrompt("");
      const ac = new AbortController(); abortRef.current = ac;
      await playPlan({ plan: json, boardId: board.id, existing: Object.values(B.itemsRef.current), create: B.create, say, fitTo, signal: ac.signal });
    } catch (e) {
      if (e.message !== "aborted") setAiError(e.message === "write-failed" ? "Some items couldn't be saved. Check your connection." : e.message);
      say({ visible: false, busy: false, status: "" });
    } finally { setBusy(false); abortRef.current = null; }
  };

  const saveTitle = async (v) => {
    const t = v || "Untitled board";
    setTitle(t);
    const r = await B.rename(t);
    if (!r.ok) B.setError("Couldn't rename the board.");
  };
  /* ---------- brainstorm ---------- */
  const st = B.bs.state;
  const bsFail = (msg) => { setBsErr(msg); setTimeout(() => setBsErr(""), 6000); };
  const sessionStickies = st ? Object.values(items).filter((i) => i.type === "sticky" && i.data?.sessionId === st.id) : [];
  const dotsLeft = st ? st.votesPer - Object.values(B.bs.myVotes).reduce((n, v) => n + v, 0) : 0;
  const isFacilitator = !!st && (st.facilitator === me.id || board.owner === me.id);
  const looseStickies = Object.values(items).filter((i) => i.type === "sticky" && !i.data?.sessionId && (i.data?.text || "").trim());
  const results = sessionStickies.map((it) => ({ it, total: B.bs.totals?.[it.id] || 0, linked: !!(it.data.workItemId && B.work[it.data.workItemId]) }))
    .sort((a, b) => b.total - a.total);
  const sessionFrame = st?.frameId ? items[st.frameId] : null;

  useEffect(() => {
    if (!st || fittedSession.current === st.id || !sessionFrame) return;
    fittedSession.current = st.id;
    setTab("canvas"); setBsOpen(true);
    fitTo({ x: sessionFrame.x, y: sessionFrame.y - 60, w: sessionFrame.w + 380, h: sessionFrame.h + 60 });
  }, [st?.id, !!sessionFrame]); // eslint-disable-line react-hooks/exhaustive-deps

  const startBrainstorm = async (form) => {
    setBsBusy(true); setBsErr("");
    const shapes = Object.values(B.itemsRef.current).filter((i) => i.type !== "connector");
    const b = bounds(shapes);
    const fid = uid();
    const ok = await B.create({ id: fid, type: "frame", x: shapes.length ? b.x + b.w + 200 : 0, y: shapes.length ? b.y : 0, w: 1240, h: 720, z: 0,
      data: { label: `Brainstorm · ${form.question}`.slice(0, 80) } });
    if (ok) { const r = await B.bsSend("bs:start", { ...form, frameId: fid }); if (!r.ok) bsFail(r.error || "Couldn't start the brainstorm."); }
    setBsBusy(false);
  };
  const bsControl = async (t, payload) => { const r = await B.bsSend(t, payload); if (!r.ok) bsFail(r.error || "That didn't work. Try again."); };
  const addIdea = async (text = "", extra = {}) => {
    if (!st) return null;
    const f = sessionFrame || { ...center(), w: 600, h: 400 };
    const taken = Object.values(B.itemsRef.current).filter((i) => i.type === "sticky" && i.data?.sessionId === st.id);
    const p = spotIn(f, taken), id = uid();
    const color = st.anonymous ? "yellow" : STICKY_COLORS[hashStr(me.id) % STICKY_COLORS.length];
    await B.create({ id, type: "sticky", x: p.x, y: p.y, w: 150, h: 120, z: 1, data: { text, color, votes: [], sessionId: st.id, ...extra } });
    if (!text) { setSelected(id); setTimeout(() => document.querySelector(`[data-id="${id}"] .ed`)?.focus(), 80); }
    return { id, ...p };
  };
  const aiIdeas = async () => {
    setBsBusy(true); setBsErr("");
    try {
      const res = await fetch("/api/brainstorm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ boardId: board.id, action: "ideas", count: 8 }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "The AI request failed.");
      say({ visible: true, busy: true, status: "Adding ideas" });
      for (const idea of json.ideas) {
        const placed = await addIdea(idea, { ai: true, color: "lilac" });
        if (placed) { say({ x: placed.x + 130, y: placed.y + 12 }); await wait(380); }
      }
      say({ busy: false, status: `Added ${json.ideas.length} AI ideas` });
      setTimeout(() => say({ visible: false, status: "" }), 1800);
    } catch (e) { bsFail(e.message); say({ visible: false, busy: false, status: "" }); }
    setBsBusy(false);
  };
  const cluster = async (stickies, sid, frame) => {
    setBsBusy(true); setBsErr("");
    try {
      const res = await fetch("/api/brainstorm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ boardId: board.id, action: "cluster", ids: stickies.map((i) => i.id) }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "The AI request failed.");
      const area = frame ? { x: frame.x, y: frame.y, w: frame.w, h: frame.h } : (() => { const b = bounds(stickies); return { x: b.x - 30, y: b.y - 70, w: b.w + 60, h: b.h + 100 }; })();
      const { moves, labels, size } = clusterLayout(json.themes, area);
      setArranging(true);
      const old = Object.values(B.itemsRef.current).filter((i) => i.data?.themeLabel && (sid ? i.data.sessionId === sid : !i.data.sessionId));
      for (const o of old) B.remove(o.id);
      await Promise.all(moves.map((m) => B.update(m.id, { x: m.x, y: m.y, w: m.w, h: m.h })));
      for (const l of labels) await B.create({ id: uid(), type: "text", x: l.x, y: l.y, w: l.w, h: l.h, z: 1, data: { text: l.text, size: 17, themeLabel: true, ...(sid ? { sessionId: sid } : {}) } });
      if (frame) await B.update(frame.id, { w: size.w, h: size.h });
      setTimeout(() => setArranging(false), 1200);
      fitTo({ x: area.x, y: area.y - 60, w: size.w + (bsOpen ? 380 : 0), h: size.h + 60 });
    } catch (e) { bsFail(e.message); }
    setBsBusy(false);
  };
  const onVote = useCallback(async (itemId, delta) => {
    const r = await Bref.current.bsSend("bs:vote", { itemId, delta });
    if (!r.ok) Bref.current.setError(r.error || "Couldn't place that dot.");
  }, []);
  const focusItem = (id) => {
    const it = items[id]; if (!it) return;
    setTab("canvas"); setSelected(id);
    fitTo({ x: it.x - 300, y: it.y - 200, w: it.w + 600, h: it.h + 400 });
  };
  const voteFor = (it) => (st && it.type === "sticky" && it.data?.sessionId === st.id && (st.phase === "vote" || st.phase === "results")
    ? { phase: st.phase, mine: B.bs.myVotes[it.id] || 0, total: B.bs.totals?.[it.id] || 0 } : null);

  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { window.prompt("Copy this link", window.location.href); }
  };

  /* ---------- render ---------- */
  const list = Object.values(items);
  const shapes = list.filter((i) => i.type !== "connector").sort((a, b) => (a.z ?? 1) - (b.z ?? 1));
  const connectors = list.filter((i) => i.type === "connector");
  const isFresh = (id) => { const t = B.fresh.current.get(id); return !!t && Date.now() - t < 6000; };
  const sel = selected && items[selected];
  const remote = Object.values(remoteAgents).filter((a) => a.visible && a.uid !== me.id);
  const statusAgent = agent?.visible ? { ...agent, by: null } : remote[0];

  let selPos = null;
  if (sel) {
    if (sel.type === "connector") {
      const a = items[sel.data.from], b = items[sel.data.to];
      if (a && b) { const m = connectorPath(a, b).mid; selPos = { x: view.x + m.x * view.s, y: view.y + m.y * view.s - 18 }; }
    } else selPos = { x: view.x + (sel.x + sel.w / 2) * view.s, y: view.y + sel.y * view.s - 14 };
  }
  const selTitle = sel ? sel.data.title || sel.data.text || sel.data.label || "this item" : "";

  return (
    <div className="board-page">
      <div className="b-top b-ui">
        <Link href="/boards" className="b-back" aria-label="Back to boards">←</Link>
        <Editable className="b-boardtitle" value={title} placeholder="Untitled board" onSave={saveTitle} />
        <nav className="b-tabs" role="tablist" aria-label="Views">
          {[["canvas", "Canvas"], ["backlog", "Backlog"], ["prioritize", "Prioritize"]].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{k === "backlog" && Object.keys(B.work).length ? <em>{Object.values(B.work).filter((w) => w.status !== "Done").length}</em> : null}</button>
          ))}
        </nav>
        <div className="b-spacer" />
        {!B.connected && <span className="b-offline">Reconnecting…</span>}
        <div className="faces">
          {presence.online.slice(0, 6).map((o) => <span key={o.uid} className="face" style={{ background: o.color }} title={o.uid === me.id ? `${o.name} (you)` : o.name}>{(o.name || "?")[0]}</span>)}
        </div>
        <button className="btn primary sm" onClick={share}>{copied ? "Link copied" : "Share"}</button>
      </div>

      <div className="b-main">
      <div className={`b-viewport${st ? " has-bs" : ""}`} ref={vpRef} onPointerDown={onCanvasDown}
        style={{ backgroundSize: `${24 * view.s}px ${24 * view.s}px`, backgroundPosition: `${view.x}px ${view.y}px` }}>
        <div className={`b-world${animCam ? " cam" : ""}${arranging ? " arranging" : ""}`} style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.s})` }}>
          {shapes.filter((i) => BG_TYPES.has(i.type)).map((it) => (
            <ItemView key={it.id} it={it} fresh={isFresh(it.id)} selected={selected === it.id} onPointerDown={onItemDown} onSave={onSave} people={people} linked={it.data?.workItemId ? B.work[it.data.workItemId] : null} onOpenLinked={openLinked} vote={voteFor(it)} onVote={onVote} />
          ))}
          <svg className="b-links" width="1" height="1">
            <defs><marker id="bah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style={{ fill: "var(--accent)" }} /></marker></defs>
            {connectors.map((c) => {
              const a = items[c.data.from], b = items[c.data.to];
              if (!a || !b) return null;
              const { d } = connectorPath(a, b);
              return (
                <g key={c.id}>
                  <path d={d} className={`b-line${isFresh(c.id) ? " fresh" : ""}${selected === c.id ? " sel" : ""}`} pathLength="1" markerEnd="url(#bah)" />
                  <path d={d} className="b-hit" onPointerDown={(e) => { e.stopPropagation(); setSelected(c.id); }} />
                </g>
              );
            })}
          </svg>
          {connectors.map((c) => {
            const a = items[c.data.from], b = items[c.data.to];
            if (!a || !b || !c.data.label) return null;
            const m = connectorPath(a, b).mid;
            return <span key={c.id} className="elabel b-elabel" style={{ left: m.x, top: m.y }}>{c.data.label}</span>;
          })}
          {shapes.filter((i) => !BG_TYPES.has(i.type)).map((it) => (
            <ItemView key={it.id} it={it} fresh={isFresh(it.id)} selected={selected === it.id} onPointerDown={onItemDown} onSave={onSave} people={people} linked={it.data?.workItemId ? B.work[it.data.workItemId] : null} onOpenLinked={openLinked} vote={voteFor(it)} onVote={onVote} />
          ))}

          {Object.values(presence.cursors).filter((c) => c.uid !== me.id && presence.online.some((o) => o.uid === c.uid)).map((c) => (
            <div key={c.uid} className="cur b-cur" style={{ transform: `translate(${c.x}px,${c.y}px) scale(${1 / view.s})` }}>
              <Arrow c={c.color} /><span style={{ background: c.color, color: "#fff" }}>{c.name}</span>
            </div>
          ))}
          {[...(agent?.visible ? [{ ...agent, uid: me.id, mine: true }] : []), ...remote].map((a) => (
            <div key={`ag-${a.uid}`} className="cur agent b-cur b-agent" style={{ transform: `translate(${a.x}px,${a.y}px) scale(${1 / view.s})` }}>
              <Arrow c="#02375A" /><span>✦ AI{a.mine ? "" : ` · for ${a.by}`}</span>
            </div>
          ))}
        </div>

        {!shapes.length && !busy && (
          <div className="b-empty b-ui">
            <b>This board is empty</b>
            <p>Pick a starting point below and the AI will build a first draft while your team watches. Or add stickies and cards from the toolbar.</p>
          </div>
        )}

        <BrainstormBanner bs={B.bs} ideaCount={sessionStickies.length} dotsLeft={dotsLeft} onAddIdea={() => addIdea()} onOpen={() => setBsOpen(true)} />
        {statusAgent?.status && (
          <div className={`status b-status b-ui${statusAgent.busy ? "" : " done"}`}><i />{statusAgent.by ? `${statusAgent.by}'s request · ` : ""}{statusAgent.status}</div>
        )}
        {B.error && <div className="b-toast b-ui" role="alert">{B.error}</div>}

        {sel && selPos && (
          <div className="b-selbar b-ui" style={{ left: selPos.x, top: selPos.y }}>
            {sel.type === "sticky" && STICKY_COLORS.map((c) => <button key={c} className="swatch" aria-label={c} aria-pressed={sel.data.color === c} style={{ background: `var(--s-${c})` }} onClick={() => B.updateData(sel.id, { color: c })} />)}
            {sel.type === "card" && CARD_COLORS.map((c) => <button key={c} className="swatch" aria-label={c} aria-pressed={sel.data.color === c} style={{ background: `var(--c-${c})` }} onClick={() => B.updateData(sel.id, { color: c })} />)}
            {(sel.type === "sticky" || sel.type === "card") && <><span className="sep" /><button className="sbtn" aria-pressed={(sel.data.votes || []).includes(me.id)} onClick={() => toggleVote(sel)}>{(sel.data.votes || []).includes(me.id) ? "Voted" : "+1 Vote"}</button></>}
            {["card", "sticky", "node", "note", "doc", "text"].includes(sel.type) && (sel.data.workItemId && B.work[sel.data.workItemId]
              ? <button className="sbtn" onClick={() => setOpenWork(sel.data.workItemId)}>Open {KINDS[B.work[sel.data.workItemId].kind].toLowerCase()}</button>
              : <><span className="sep" /><button className="sbtn" onClick={() => makeWork(sel, "story")}>Make story</button><button className="sbtn" onClick={() => makeWork(sel, "epic")}>Make epic</button></>)}
            {sel.type !== "connector" && <button className="sbtn" onClick={() => { setPrompt(`Expand on "${selTitle.slice(0, 60)}": add related items right next to it.`); promptRef.current?.focus(); }}>✦ Expand with AI</button>}
            <span className="sep" />
            <button className="sbtn danger" onClick={() => { B.remove(sel.id); setSelected(null); }}>Delete</button>
          </div>
        )}

        <div className="b-rail b-ui" role="toolbar" aria-label="Add to board">
          {TOOLS.map(([t, label, ic]) => <button key={t} className="b-tool" onClick={() => addItem(t)} title={label}><span>{ic}</span><small>{label}</small></button>)}
          <button className={`b-tool${bsOpen || st ? " on" : ""}`} onClick={() => setBsOpen((o) => !o)} title="Brainstorm"><span>✦</span><small>Brainstorm</small></button>
          <span className="b-rsep" />
          <button className="b-tool" onClick={() => zoomBy(1.2, vpRef.current.clientWidth / 2, vpRef.current.clientHeight / 2)} title="Zoom in"><span>+</span></button>
          <small className="b-zoom">{Math.round(view.s * 100)}%</small>
          <button className="b-tool" onClick={() => zoomBy(1 / 1.2, vpRef.current.clientWidth / 2, vpRef.current.clientHeight / 2)} title="Zoom out"><span>−</span></button>
          <button className="b-tool" onClick={() => fitAll(true)} title="Fit board"><span>⤢</span><small>Fit</small></button>
        </div>

        <form className="b-prompt b-ui" onSubmit={(e) => { e.preventDefault(); runAI(); }}>
          <div className="b-chips">
            {SCENARIOS.map(([name, text]) => <button type="button" key={name} className="ai-chip" disabled={busy} onClick={() => { setPrompt(text); promptRef.current?.focus(); }}>{name}</button>)}
          </div>
          <div className="b-askrow">
            <span className="b-spark">✦</span>
            <textarea ref={promptRef} id="ai-prompt" rows={1} value={prompt} disabled={busy} aria-label="Ask the AI to build something"
              placeholder="Ask the AI to build something on this board…"
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); runAI(); } }} />
            {busy
              ? <button type="button" className="btn ghost sm" onClick={() => abortRef.current?.abort()} disabled={!abortRef.current}>Stop</button>
              : <button className="btn primary sm" disabled={!prompt.trim()}>Build</button>}
          </div>
          {aiError && <p className="err">{aiError}</p>}
        </form>
      </div>
      {tab === "backlog" && <div className="wb-overlay b-ui"><BacklogView work={B.work} onOpen={setOpenWork} createWork={B.createWork} updateWork={B.updateWork} /></div>}
      {tab === "prioritize" && <div className="wb-overlay b-ui"><PrioritizeView work={B.work} onOpen={setOpenWork} updateWork={B.updateWork} /></div>}
      {bsOpen && tab === "canvas" && (
        <BrainstormPanel bs={B.bs} me={me} isFacilitator={isFacilitator} ideaCount={sessionStickies.length} dotsLeft={dotsLeft} results={results}
          busy={bsBusy} error={bsErr} looseStickies={looseStickies.length} onClose={() => setBsOpen(false)}
          onStart={startBrainstorm} onPhase={(phase) => bsControl("bs:phase", { phase })} onTime={(minutes) => bsControl("bs:time", { minutes })}
          onEnd={() => bsControl("bs:end")} onAddIdea={() => addIdea()} onAIIdeas={aiIdeas}
          onCluster={() => cluster(sessionStickies.filter((i) => !i.data.masked && (i.data.text || "").trim()), st.id, sessionFrame)}
          onClusterAll={() => cluster(looseStickies, null, null)} onMakeWork={makeWork} onFocus={focusItem} />
      )}
      {openWork && B.work[openWork] && (
        <StoryEditor item={B.work[openWork]} work={B.work} boardId={board.id} onClose={() => setOpenWork(null)} onOpen={setOpenWork}
          updateWork={B.updateWork} createWork={B.createWork} removeWork={B.removeWork}
          canvasLinked={!!(B.work[openWork].canvas_item_id && items[B.work[openWork].canvas_item_id])}
          onShowCanvas={showOnCanvas} onTitleChange={syncCanvasTitle} />
      )}
      </div>
    </div>
  );
}
