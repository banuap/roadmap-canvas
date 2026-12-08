"use client";
import { memo, useEffect, useRef, useState } from "react";

export const STICKY_COLORS = ["yellow", "pink", "mint", "sky", "lilac"];
export const CARD_COLORS = ["blue", "violet", "teal", "amber", "rose"];
export const STATUSES = ["Exploring", "Committed", "In progress", "Shipped"];

/** contentEditable text that saves on blur. */
export function Editable({ value, onSave, className, placeholder, tag = "div", multiline = false, style }) {
  const ref = useRef(null);
  const Tag = tag;
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.innerText !== (value || "")) el.innerText = value || "";
  }, [value]);
  return (
    <Tag
      ref={ref}
      className={`ed ${className || ""}`}
      style={style}
      contentEditable
      suppressContentEditableWarning
      data-ph={placeholder}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (!multiline && e.key === "Enter")) { e.preventDefault(); e.currentTarget.blur(); }
      }}
      onBlur={(e) => { const v = e.currentTarget.innerText.trim(); if (v !== (value || "")) onSave(v); }}
    />
  );
}

/** Typewriter reveal for freshly created text, shared by every viewer. */
function useReveal(active, total) {
  const [n, setN] = useState(active ? 0 : Infinity);
  useEffect(() => {
    if (!active) return;
    let c = 0;
    const iv = setInterval(() => { c += 3; setN(c); if (c >= total) { clearInterval(iv); setN(Infinity); } }, 16);
    return () => clearInterval(iv);
  }, [active, total]);
  return n;
}

function Votes({ votes, people }) {
  if (!votes?.length) return null;
  return (
    <span className="votes" title={votes.map((v) => people[v]?.name || "Teammate").join(", ")}>
      {votes.slice(0, 8).map((v) => <s key={v} style={{ background: people[v]?.color || "#999" }} />)}
      <em>{votes.length}</em>
    </span>
  );
}

function TextItem({ it, fresh, save }) {
  const t = it.data.text || "";
  const n = useReveal(fresh, t.length);
  const style = { fontSize: it.data.size || 28 };
  if (n !== Infinity) return <div className="title" style={style}>{t.slice(0, n)}</div>;
  return <Editable className="title" style={style} value={t} placeholder="Title" onSave={(v) => save({ text: v })} />;
}

function FrameItem({ it, save }) {
  return (
    <div className="b-frame">
      <div className="flabel b-flabel"><i>#</i><Editable tag="span" value={it.data.label} placeholder="Section" onSave={(v) => save({ label: v })} /></div>
    </div>
  );
}

function DocItem({ it, fresh, save }) {
  const d = it.data;
  const sections = d.sections || [];
  const total = (d.title || "").length + sections.reduce((n, s) => n + (s.heading || "").length + (s.body || "").length + (s.bullets || []).join("").length, 0);
  const n = useReveal(fresh, total);
  if (n !== Infinity) {
    let left = n;
    const take = (s = "") => { const out = s.slice(0, Math.max(0, left)); left -= s.length; return out; };
    return (
      <div className="card doc b-doc">
        {d.tag && <span className="tagpill">{d.tag}</span>}
        <div className="h">{take(d.title)}</div>
        {sections.map((s, i) => left > 0 && (
          <div key={i} className="b-sec">
            <b>{take(s.heading)}</b>
            {s.body && <span>{take(s.body)}</span>}
            {(s.bullets || []).map((b, j) => left > 0 && <li key={j}>{take(b)}</li>)}
          </div>
        ))}
      </div>
    );
  }
  const setSec = (i, patch) => save({ sections: sections.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  return (
    <div className="card doc b-doc">
      {d.tag && <span className="tagpill">{d.tag}</span>}
      <Editable className="h" value={d.title} placeholder="Untitled doc" onSave={(v) => save({ title: v })} />
      {sections.map((s, i) => (
        <div key={i} className="b-sec">
          <Editable tag="b" value={s.heading} placeholder="Heading" onSave={(v) => setSec(i, { heading: v })} />
          {(s.body || !s.bullets?.length) && <Editable tag="span" multiline value={s.body} placeholder="Write something…" onSave={(v) => setSec(i, { body: v })} />}
          {(s.bullets || []).map((b, j) => (
            <Editable key={j} tag="li" value={b} placeholder="Point" onSave={(v) => setSec(i, { bullets: s.bullets.map((x, k) => (k === j ? v : x)).filter((x, k) => x || k !== j) })} />
          ))}
        </div>
      ))}
      <button className="b-addsec" onPointerDown={(e) => e.stopPropagation()} onClick={() => save({ sections: [...sections, { heading: "New section", body: "" }] })}>+ Section</button>
    </div>
  );
}

function StickyItem({ it, save, people, vote, onVote }) {
  const bg = { background: `var(--s-${it.data.color || "yellow"})` };
  if (it.data.masked) {
    return <div className="sticky b-sticky masked" style={bg} title="Hidden until the facilitator reveals ideas"><span className="b-masked">Idea hidden until reveal</span></div>;
  }
  return (
    <div className={`sticky b-sticky${it.data.ai ? " ai" : ""}`} style={bg}>
      {it.data.ai && <span className="b-ai-tag">✦ AI</span>}
      <Editable className="b-sticky-t" multiline value={it.data.text} placeholder="Type an idea…" onSave={(v) => save({ text: v })} />
      {vote?.phase === "vote" ? (
        <div className="bs-vote" onPointerDown={(e) => e.stopPropagation()}>
          <span className="bs-mydots" aria-label={`Your dots: ${vote.mine}`}>{Array.from({ length: vote.mine }, (_, i) => <s key={i} />)}</span>
          <button aria-label="Remove a dot" disabled={!vote.mine} onClick={() => onVote(it.id, -1)}>−</button>
          <button aria-label="Add a dot" onClick={() => onVote(it.id, 1)}>+</button>
        </div>
      ) : vote?.phase === "results" ? (
        <span className="bs-total" aria-label={`${vote.total || 0} dots`}>● {vote.total || 0}</span>
      ) : it.data.dots ? (
        <span className="bs-total small" aria-label={`${it.data.dots} dots`}>● {it.data.dots}</span>
      ) : (
        <Votes votes={it.data.votes} people={people} />
      )}
    </div>
  );
}

function CardItem({ it, save, people }) {
  const d = it.data;
  return (
    <div className="card b-card" style={{ borderTopColor: `var(--c-${d.color || "blue"})` }}>
      <div className="b-row">
        <Editable tag="span" className="b-theme" style={{ color: `var(--c-${d.color || "blue"})` }} value={d.theme} placeholder="Theme" onSave={(v) => save({ theme: v })} />
        <button className="b-pill" data-s={d.status || "Exploring"} title="Change status" onPointerDown={(e) => e.stopPropagation()}
          onClick={() => save({ status: STATUSES[(STATUSES.indexOf(d.status) + 1) % STATUSES.length] })}>{d.status || "Exploring"}</button>
      </div>
      <Editable className="b-title" value={d.title} placeholder="Untitled initiative" onSave={(v) => save({ title: v })} />
      <Editable className="b-note" multiline value={d.note} placeholder="Add the outcome…" onSave={(v) => save({ note: v })} />
      <Votes votes={d.votes} people={people} />
    </div>
  );
}

function TableItem({ it, save }) {
  const d = it.data;
  const rows = d.rows || [];
  const setCell = (r, c, v) => save({ rows: rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) });
  return (
    <div className="card b-table">
      {d.title && <Editable className="hd" value={d.title} onSave={(v) => save({ title: v })} />}
      <table>
        <thead><tr>{(d.columns || []).map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="pop" style={{ animationDelay: `${r * 90}ms` }}>
              {row.map((cell, c) => (
                <td key={c}>{/^(High|Medium|Low)$/.test(cell)
                  ? <span className={`pri ${cell}`}>{cell}</span>
                  : <Editable tag="span" value={cell} onSave={(v) => setCell(r, c, v)} />}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TimelineItem({ it }) {
  const d = it.data;
  const P = d.periods?.length || 4;
  let k = 0;
  return (
    <div className="card gantt b-gantt">
      <div className="g-head"><span className="g-count">{(d.groups || []).reduce((n, g) => n + g.rows.length, 0)} items</span>
        <div className="g-qs" style={{ gridTemplateColumns: `repeat(${P},1fr)` }}>{(d.periods || []).map((p, i) => <span key={i}>{p}</span>)}</div></div>
      <div className="g-body">
        {(d.groups || []).map((g, gi) => (
          <div key={gi}>
            <div className="g-row grp"><span className="lbl"><em style={{ background: `var(--b-${g.color})` }}>{g.name}</em></span><div className="g-track" /></div>
            {g.rows.map((r, ri) => (
              <div className="g-row" key={ri}><span className="lbl">{r.label}</span>
                <div className="g-track"><div className="bar b-bar" style={{ left: `${(r.start / P) * 100}%`, width: `${((r.end - r.start) / P) * 100}%`, background: `var(--b-${g.color})`, borderColor: `var(--b-${g.color}-e)`, animationDelay: `${(k++) * 120}ms` }}>{r.label}</div></div>
              </div>
            ))}
          </div>
        ))}
        {d.today != null && <div className="today" style={{ left: `calc(150px + (100% - 150px) * ${d.today / P})` }} />}
      </div>
    </div>
  );
}

function MatrixItem({ it }) {
  const d = it.data;
  const q = d.quadrants || ["Do now", "Big bets", "Fill-ins", "Park it"];
  return (
    <div className="card b-matrix">
      <div className="hd">{d.title || "Matrix"}</div>
      <div className="b-quads">{q.slice(0, 4).map((t, i) => <div key={i} className="quad b-quad">{t}</div>)}</div>
      {d.xAxis && <div className="axis b-x">{d.xAxis}</div>}
      {d.yAxis && <div className="axis b-y">{d.yAxis}</div>}
    </div>
  );
}

function NodeItem({ it, save }) {
  const d = it.data;
  if (d.kind === "decision") return <div className="diamond b-diamond"><Editable tag="span" value={d.title} placeholder="Decision?" onSave={(v) => save({ title: v })} /></div>;
  return (
    <div className={`node tech b-node ${d.kind === "risk" ? "risk" : ""}`} data-k={{ client: "client", service: "svc", infra: "infra", external: "ext" }[d.kind] || "step"}>
      {d.kind && d.kind !== "step" && <em>{d.kind}</em>}
      <Editable tag="span" className="b-node-t" value={d.title} placeholder="Name" onSave={(v) => save({ title: v })} />
      {(d.subtitle || d.kind !== "step") && <Editable tag="small" value={d.subtitle} placeholder="Details" onSave={(v) => save({ subtitle: v })} />}
    </div>
  );
}

function LanesItem({ it }) {
  const lanes = it.data.lanes || [];
  return (
    <div className="card b-lanes">
      {lanes.map((l, i) => <div key={i} className="plane" style={{ top: `${(i / lanes.length) * 100}%`, height: `${100 / lanes.length}%` }}><b>{l}</b></div>)}
    </div>
  );
}

function NoteItem({ it, save, people }) {
  const by = it.created_by && people[it.created_by];
  return (
    <div className="bubble b-bubble">
      <b style={{ background: it.data.ai || !by ? "var(--agent)" : by.color, color: it.data.ai || !by ? "var(--agent-ink)" : "#fff" }}>{it.data.ai || !by ? "✦" : (by.name || "?")[0]}</b>
      <Editable tag="span" multiline value={it.data.text} placeholder="Write a comment…" onSave={(v) => save({ text: v })} />
    </div>
  );
}

const RENDER = { text: TextItem, frame: FrameItem, doc: DocItem, sticky: StickyItem, card: CardItem, table: TableItem, timeline: TimelineItem, matrix: MatrixItem, node: NodeItem, lanes: LanesItem, note: NoteItem };
const FIXED_H = new Set(["frame", "matrix", "lanes", "sticky", "node", "timeline"]);

const KIND_LABEL = { epic: "Epic", story: "Story", bug: "Bug" };

export const ItemView = memo(function ItemView({ it, fresh, selected, onPointerDown, onSave, people, linked, onOpenLinked, vote, onVote }) {
  const R = RENDER[it.type];
  if (!R) return null;
  return (
    <div
      className={`b-item t-${it.type}${fresh ? " fresh" : ""}${selected ? " sel" : ""}`}
      style={{ left: it.x, top: it.y, width: it.w, [FIXED_H.has(it.type) ? "height" : "minHeight"]: it.h, zIndex: selected ? 3 : it.z ?? 1 }}
      onPointerDown={(e) => onPointerDown(e, it.id)}
      data-id={it.id}
    >
      <R it={it} fresh={fresh} save={(patch) => onSave(it.id, patch)} people={people} vote={vote} onVote={onVote} />
      {linked && (
        <button className={`wi-badge k-${linked.kind}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => onOpenLinked(linked.id)}
          title={`Open ${KIND_LABEL[linked.kind].toLowerCase()} in the backlog`}>
          {KIND_LABEL[linked.kind]}{linked.kind !== "epic" && linked.points != null ? ` · ${linked.points} pts` : ""} · {linked.status}
        </button>
      )}
    </div>
  );
});

/** Endpoints for a connector between two item rectangles. */
export function connectorPath(a, b) {
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = bc.x - ac.x, dy = bc.y - ac.y;
  let p1, p2, c1, c2;
  if (Math.abs(dx) * 0.8 > Math.abs(dy)) {
    const s = Math.sign(dx) || 1, k = Math.max(30, Math.abs(dx) / 2.2);
    p1 = { x: ac.x + (s * a.w) / 2, y: ac.y }; p2 = { x: bc.x - (s * b.w) / 2, y: bc.y };
    c1 = { x: p1.x + s * k, y: p1.y }; c2 = { x: p2.x - s * k, y: p2.y };
  } else {
    const s = Math.sign(dy) || 1, k = Math.max(30, Math.abs(dy) / 2.2);
    p1 = { x: ac.x, y: ac.y + (s * a.h) / 2 }; p2 = { x: bc.x, y: bc.y - (s * b.h) / 2 };
    c1 = { x: p1.x, y: p1.y + s * k }; c2 = { x: p2.x, y: p2.y - s * k };
  }
  return { d: `M${p1.x} ${p1.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`, mid: { x: (p1.x + 3 * c1.x + 3 * c2.x + p2.x) / 8, y: (p1.y + 3 * c1.y + 3 * c2.y + p2.y) / 8 }, start: p1 };
}
