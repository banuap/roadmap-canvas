"use client";
import { useMemo, useRef, useState } from "react";
import { KINDS, STATUSES, between, nextRank, readiness, sorted } from "./rules";
import { uid } from "../board/uid";

export default function BacklogView({ work, onOpen, createWork, updateWork }) {
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("open");
  const [newKind, setNewKind] = useState("story");
  const [newTitle, setNewTitle] = useState("");
  const [dragId, setDragId] = useState(null);
  const [overIdx, setOverIdx] = useState(null);
  const listRef = useRef(null);

  const all = useMemo(() => sorted(work), [work]);
  const visible = all.filter((w) => (kind === "all" || w.kind === kind) && (status === "all" || (status === "open" ? w.status !== "Done" : w.status === status)));
  const stories = all.filter((w) => w.kind !== "epic" && w.status !== "Done");
  const readyPts = stories.filter((w) => w.status === "Ready").reduce((n, w) => n + (w.points || 0), 0);
  const unestimated = stories.filter((w) => w.points == null).length;
  const readyCount = stories.filter((w) => readiness(w, work).level === "ready").length;

  const add = async (e) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    setNewTitle("");
    const created = await createWork({ id: uid(), kind: newKind, title, rank: nextRank(work), data: { description: "", acceptance: [] } });
    if (created) setTimeout(() => listRef.current?.querySelector(`[data-wid="${created.id}"]`)?.scrollIntoView({ block: "nearest" }), 50);
  };

  const moveTo = (id, idx) => {
    const rest = visible.filter((w) => w.id !== id);
    const r = between(rest[idx - 1]?.rank, rest[idx]?.rank);
    updateWork(id, { rank: r });
  };

  return (
    <div className="wb-panel">
      <div className="wb-head">
        <div>
          <h2>Product backlog</h2>
          <p className="wb-sub">{stories.length} open stories and bugs · {readyPts} points ready · {readyCount} meet the Definition of Ready{unestimated ? ` · ${unestimated} not estimated` : ""}</p>
        </div>
        <form className="wb-add" onSubmit={add}>
          <select value={newKind} onChange={(e) => setNewKind(e.target.value)} aria-label="Type">
            {Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Add an item and press Enter" aria-label="New item title" />
          <button className="btn primary sm" disabled={!newTitle.trim()}>Add</button>
        </form>
      </div>

      <div className="wb-filters">
        {[["all", "All"], ["epic", "Epics"], ["story", "Stories"], ["bug", "Bugs"]].map(([k, l]) => (
          <button key={k} className="wb-chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>
        ))}
        <span className="sep" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
          <option value="open">Not done</option>
          <option value="all">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <span className="wb-hint">Drag rows to rank. Top of the list = highest priority.</span>
      </div>

      {visible.length === 0 ? (
        <div className="wb-empty">
          <b>{all.length ? "Nothing matches these filters" : "Your backlog is empty"}</b>
          <p>{all.length ? "Change the filters above." : "Add an epic or story above, or select a card on the canvas and choose Make story."}</p>
        </div>
      ) : (
        <ol className="wb-list" ref={listRef} onDragOver={(e) => e.preventDefault()}>
          {visible.map((w, i) => {
            const rd = w.kind === "epic" ? null : readiness(w, work);
            const parent = w.parent_id && work[w.parent_id];
            const kids = w.kind === "epic" ? Object.values(work).filter((x) => x.parent_id === w.id) : [];
            return (
              <li key={w.id} data-wid={w.id} tabIndex={0}
                className={`wb-row k-${w.kind}${dragId === w.id ? " dragging" : ""}${overIdx === i && dragId && dragId !== w.id ? " over" : ""}${w.status === "Done" ? " done" : ""}`}
                draggable onDragStart={(e) => { setDragId(w.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", w.id); }}
                onDragEnter={() => setOverIdx(i)} onDragEnd={() => { setDragId(null); setOverIdx(null); }}
                onDrop={(e) => { e.preventDefault(); if (dragId && dragId !== w.id) moveTo(dragId, i); setDragId(null); setOverIdx(null); }}
                onClick={() => onOpen(w.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onOpen(w.id);
                  if (e.altKey && e.key === "ArrowUp" && i > 0) { e.preventDefault(); moveTo(w.id, i - 1); }
                  if (e.altKey && e.key === "ArrowDown" && i < visible.length - 1) { e.preventDefault(); moveTo(w.id, i + 1); }
                }}>
                <span className="wb-grip" aria-hidden="true">⋮⋮</span>
                <span className="wb-pos">{i + 1}</span>
                <span className={`wb-kind k-${w.kind}`}>{KINDS[w.kind]}</span>
                <span className="wb-title">
                  {w.title || "Untitled"}
                  {parent && <em className="wb-epic">{parent.title}</em>}
                  {w.kind === "epic" && <em className="wb-epic plain">{kids.length} stories · {kids.reduce((n, k) => n + (k.points || 0), 0)} pts</em>}
                </span>
                {w.canvas_item_id && <span className="wb-linked" title="Linked to a canvas card">◫</span>}
                {rd && <span className={`wb-ready r-${rd.level}`} title={`Definition of Ready: ${rd.passed} of ${rd.total}`}>{rd.passed}/{rd.total}</span>}
                <span className="wb-status" data-s={w.status}>{w.status}</span>
                <span className="wb-pts">{w.kind === "epic" ? "" : w.points ?? "–"}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
