"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * One WebSocket per open board: item sync (with acks), presence, live cursors,
 * live drags and the AI agent's cursor.
 */
export function useRoom(boardId, me, initialItems, handlers) {
  const [items, setItems] = useState(() => Object.fromEntries(initialItems.map((i) => [i.id, i])));
  const itemsRef = useRef(items); itemsRef.current = items;
  const [work, setWork] = useState(() => Object.fromEntries((handlers.initialWork || []).map((w) => [w.id, w])));
  const workRef = useRef(work); workRef.current = work;
  const [bs, setBs] = useState({ state: null, myVotes: {}, totals: null, voters: 0, offset: 0 });
  const [online, setOnline] = useState([{ uid: me.id, name: me.name, color: me.color }]);
  const [cursors, setCursors] = useState({});
  const [connected, setConnected] = useState(false);
  const [error, setErrorState] = useState("");
  const fresh = useRef(new Map());
  const dragging = useRef(new Set());
  const wsRef = useRef(null), queue = useRef([]), pending = useRef(new Map()), rid = useRef(0), last = useRef({});
  const h = useRef(handlers); h.current = handlers;

  const setError = useCallback((msg) => { setErrorState(msg); setTimeout(() => setErrorState(""), 5000); }, []);

  useEffect(() => {
    let closed = false, retry = 0, timer;
    const connect = () => {
      const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws?board=${boardId}`);
      wsRef.current = ws;
      ws.onopen = () => { retry = 0; setConnected(true); queue.current.splice(0).forEach((m) => ws.send(m)); };
      ws.onclose = () => {
        setConnected(false);
        if (closed) return;
        timer = setTimeout(connect, Math.min(10000, 800 * 2 ** retry++));
      };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        switch (m.t) {
          case "snapshot":
            setItems((s) => {
              const n = Object.fromEntries(m.items.map((i) => [i.id, i]));
              for (const id of dragging.current) if (s[id]) n[id] = s[id];
              return n;
            });
            if (m.work) setWork(Object.fromEntries(m.work.map((w) => [w.id, w])));
            break;
          case "wi:upsert": setWork((s) => ({ ...s, [m.item.id]: m.item })); break;
          case "wi:delete": setWork((s) => { const n = { ...s }; m.ids.forEach((id) => delete n[id]); return n; }); break;
          case "upsert":
            if (dragging.current.has(m.item.id)) break;
            if (!itemsRef.current[m.item.id]) fresh.current.set(m.item.id, Date.now());
            setItems((s) => ({ ...s, [m.item.id]: m.item }));
            break;
          case "delete":
            setItems((s) => { const n = { ...s }; m.ids.forEach((id) => delete n[id]); return n; });
            break;
          case "ack": {
            const res = pending.current.get(m.rid);
            if (res) { pending.current.delete(m.rid); res(m); }
            break;
          }
          case "presence": setOnline(m.online); break;
          case "bs:state": setBs({ state: m.state, myVotes: m.myVotes || {}, totals: m.totals, voters: m.voters || 0, offset: (m.now || Date.now()) - Date.now() }); break;
          case "bs:voters": setBs((b) => ({ ...b, voters: m.voters })); break;
          case "cursor": setCursors((c) => ({ ...c, [m.uid]: { ...m, t: Date.now() } })); break;
          case "drag": h.current.onDrag?.(m); break;
          case "agent": h.current.onAgent?.(m); break;
          case "title": h.current.onTitle?.(m.title); break;
        }
      };
    };
    connect();
    const iv = setInterval(() => setCursors((c) => {
      const t = Date.now(); let ch = false; const n = {};
      for (const [k, v] of Object.entries(c)) { if (t - v.t < 20000) n[k] = v; else ch = true; }
      return ch ? n : c;
    }), 5000);
    return () => { closed = true; clearTimeout(timer); clearInterval(iv); wsRef.current?.close(); };
  }, [boardId]);

  const raw = useCallback((obj) => {
    const s = JSON.stringify(obj), ws = wsRef.current;
    if (ws?.readyState === 1) ws.send(s); else if (obj.rid) queue.current.push(s);
  }, []);
  const request = useCallback((obj) => new Promise((resolve) => {
    const id = ++rid.current;
    pending.current.set(id, resolve);
    raw({ ...obj, rid: id });
    setTimeout(() => { if (pending.current.has(id)) { pending.current.delete(id); resolve({ ok: false, error: "timeout" }); } }, 12000);
  }), [raw]);

  /** Broadcast-only messages (cursor, drag, agent). */
  const send = useCallback((event, payload, throttleMs = 0) => {
    if (throttleMs) {
      const t = Date.now();
      if (t - (last.current[event] || 0) < throttleMs) return;
      last.current[event] = t;
    }
    raw({ t: event, ...payload });
  }, [raw]);

  const create = useCallback(async (row) => {
    const full = { z: 1, data: {}, ...row, created_by: me.id, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    fresh.current.set(full.id, Date.now());
    setItems((s) => ({ ...s, [full.id]: full }));
    const r = await request({ t: "create", item: full });
    if (!r.ok) {
      setItems((s) => { const n = { ...s }; delete n[full.id]; return n; });
      setError("Couldn't add that item. Check your connection and try again.");
      return false;
    }
    return true;
  }, [request, me.id, setError]);

  const update = useCallback(async (id, patch) => {
    setItems((s) => (s[id] ? { ...s, [id]: { ...s[id], ...patch } } : s));
    const r = await request({ t: "update", id, patch });
    if (!r.ok) setError("Couldn't save that change.");
  }, [request, setError]);

  const updateData = useCallback((id, patch) => {
    const cur = itemsRef.current[id];
    if (cur) return update(id, { data: { ...cur.data, ...patch } });
  }, [update]);

  const remove = useCallback(async (id) => {
    const ids = [id, ...Object.values(itemsRef.current).filter((i) => i.type === "connector" && (i.data.from === id || i.data.to === id)).map((i) => i.id)];
    setItems((s) => { const n = { ...s }; ids.forEach((k) => delete n[k]); return n; });
    const r = await request({ t: "delete", ids });
    if (!r.ok) setError("Couldn't delete that item.");
  }, [request, setError]);

  const setLocal = useCallback((id, patch) => setItems((s) => (s[id] ? { ...s, [id]: { ...s[id], ...patch } } : s)), []);
  /* ---------- work items ---------- */
  const createWork = useCallback(async (w) => {
    const full = { status: "New", title: "", points: null, parent_id: null, canvas_item_id: null, data: {}, ...w, updated_at: new Date().toISOString() };
    setWork((s) => ({ ...s, [full.id]: full }));
    const r = await request({ t: "wi:create", item: full });
    if (!r.ok) { setWork((s) => { const n = { ...s }; delete n[full.id]; return n; }); setError("Couldn't add that work item."); return null; }
    setWork((s) => ({ ...s, [full.id]: r.item }));
    return r.item;
  }, [request, setError]);
  const updateWork = useCallback(async (id, patch) => {
    setWork((s) => (s[id] ? { ...s, [id]: { ...s[id], ...patch } } : s));
    const r = await request({ t: "wi:update", id, patch });
    if (!r.ok) setError("Couldn't save that change to the backlog.");
    else setWork((s) => ({ ...s, [id]: r.item }));
    return r.ok;
  }, [request, setError]);
  const updateWorkData = useCallback((id, patch) => {
    const cur = workRef.current[id];
    if (cur) return updateWork(id, { data: { ...cur.data, ...patch } });
  }, [updateWork]);
  const removeWork = useCallback(async (ids) => {
    setWork((s) => {
      const n = { ...s };
      ids.forEach((id) => delete n[id]);
      for (const w of Object.values(n)) if (ids.includes(w.parent_id)) n[w.id] = { ...w, parent_id: null };
      return n;
    });
    const r = await request({ t: "wi:delete", ids });
    if (!r.ok) setError("Couldn't delete that work item.");
  }, [request, setError]);

  /** Brainstorm controls: start, phase, time, end, vote. Resolves the server ack. */
  const bsSend = useCallback((t, payload = {}) => request({ t, ...payload }), [request]);

  const rename = useCallback((title) => request({ t: "title", title }), [request]);

  return { bs, bsSend, work, workRef, createWork, updateWork, updateWorkData, removeWork, items, itemsRef, create, update, updateData, remove, setLocal, rename, fresh, dragging, error, setError, online, cursors, send, connected };
}
