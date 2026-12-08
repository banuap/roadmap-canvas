"use client";
import { useMemo, useState } from "react";
import { CONFIDENCE, FIB, IMPACT, KINDS, fmtScore, rice, riceValue, sorted, wsjf, wsjfValue } from "./rules";

function Chart({ rows, mode }) {
  const pts = rows.map((r) => ({ w: r.w, x: mode === "wsjf" ? r.w.data?.wsjf?.size ?? r.w.points : r.w.data?.rice?.effort, y: mode === "wsjf" ? wsjfValue(r.w) : riceValue(r.w) }))
    .filter((p) => p.x != null && p.y != null && p.x > 0);
  const W = 420, H = 260, L = 40, B = 34, T = 14, R = 14;
  if (!pts.length) return <div className="pz-chart empty">Score a few items to see them plotted by value and effort.</div>;
  const mx = Math.max(...pts.map((p) => p.x)) * 1.15, my = Math.max(...pts.map((p) => p.y)) * 1.15;
  const sx = (x) => L + (x / mx) * (W - L - R), sy = (y) => H - B - (y / my) * (H - B - T);
  return (
    <figure className="pz-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Value versus effort">
        <rect x={L} y={T} width={(W - L - R) / 2} height={(H - B - T) / 2} className="q-win" />
        <line x1={L} y1={H - B} x2={W - R} y2={H - B} className="ax" /><line x1={L} y1={T} x2={L} y2={H - B} className="ax" />
        <line x1={(L + W - R) / 2} y1={T} x2={(L + W - R) / 2} y2={H - B} className="mid" /><line x1={L} y1={(T + H - B) / 2} x2={W - R} y2={(T + H - B) / 2} className="mid" />
        <text x={L + 6} y={T + 14} className="ql">Quick wins</text>
        <text x={W - R - 6} y={T + 14} className="ql" textAnchor="end">Big bets</text>
        <text x={L + 6} y={H - B - 8} className="ql">Fill-ins</text>
        <text x={W - R - 6} y={H - B - 8} className="ql" textAnchor="end">Reconsider</text>
        <text x={(L + W - R) / 2} y={H - 8} className="al" textAnchor="middle">Effort ({mode === "wsjf" ? "job size" : "person-weeks"}) →</text>
        <text x={12} y={(T + H - B) / 2} className="al" textAnchor="middle" transform={`rotate(-90 12 ${(T + H - B) / 2})`}>Value →</text>
        {pts.map((p) => <circle key={p.w.id} cx={sx(p.x)} cy={sy(p.y)} r={6} className={`dot k-${p.w.kind}`}><title>{`${p.w.title}: value ${fmtScore(p.y)}, effort ${p.x}`}</title></circle>)}
      </svg>
    </figure>
  );
}

const Sel = ({ value, options, onChange, label }) => (
  <select aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}>
    <option value="">–</option>
    {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
  </select>
);

export default function PrioritizeView({ work, updateWork, onOpen }) {
  const [mode, setMode] = useState("wsjf");
  const [scope, setScope] = useState("all");
  const [applied, setApplied] = useState(false);
  const backlog = useMemo(() => sorted(work).filter((w) => w.status !== "Done"), [work]);
  const pos = Object.fromEntries(backlog.map((w, i) => [w.id, i + 1]));
  const score = mode === "wsjf" ? wsjf : rice;
  const rows = backlog.filter((w) => scope === "all" || (scope === "epic" ? w.kind === "epic" : w.kind !== "epic"))
    .map((w) => ({ w, s: score(w) }))
    .sort((a, b) => (b.s ?? -1) - (a.s ?? -1) || a.w.rank - b.w.rank);
  const scored = rows.filter((r) => r.s != null);

  const set = (w, key, field, v) => updateWork(w.id, { data: { ...w.data, [key]: { ...(w.data?.[key] || {}), [field]: v } } });

  const apply = async () => {
    // Put scored items, in score order, into the slots the visible items currently occupy.
    const slots = rows.map((r) => r.w.rank).sort((a, b) => a - b);
    const order = [...scored, ...rows.filter((r) => r.s == null)];
    for (let i = 0; i < order.length; i++) if (order[i].w.rank !== slots[i]) await updateWork(order[i].w.id, { rank: slots[i] });
    setApplied(true); setTimeout(() => setApplied(false), 2500);
  };

  return (
    <div className="wb-panel">
      <div className="wb-head">
        <div>
          <h2>Prioritize</h2>
          <p className="wb-sub">{mode === "wsjf"
            ? "WSJF = (business value + time criticality + risk reduction) ÷ job size. Score relatively, using the Fibonacci scale."
            : "RICE = reach × impact × confidence ÷ effort. Reach is people affected per quarter; effort is person-weeks."}</p>
        </div>
        <div className="wb-seg" role="group" aria-label="Scoring model">
          <button aria-pressed={mode === "wsjf"} onClick={() => setMode("wsjf")}>WSJF</button>
          <button aria-pressed={mode === "rice"} onClick={() => setMode("rice")}>RICE</button>
        </div>
      </div>
      <div className="wb-filters">
        {[["all", "Everything"], ["epic", "Epics"], ["story", "Stories and bugs"]].map(([k, l]) => <button key={k} className="wb-chip" aria-pressed={scope === k} onClick={() => setScope(k)}>{l}</button>)}
        <span className="wb-hint">{scored.length} of {rows.length} scored</span>
        <span className="se-spacer" />
        <button className="btn primary sm" disabled={!scored.length} onClick={apply}>{applied ? "Backlog reordered" : "Apply this order to the backlog"}</button>
      </div>

      {rows.length === 0 ? (
        <div className="wb-empty"><b>Nothing to prioritize yet</b><p>Add epics or stories in the Backlog tab first.</p></div>
      ) : (
        <div className="pz-wrap">
          <div className="pz-tablewrap">
            <table className="pz">
              <thead>
                <tr><th>#</th><th>Item</th>
                  {mode === "wsjf" ? <><th>Business value</th><th>Time criticality</th><th>Risk reduction</th><th>Job size</th><th>WSJF</th></>
                    : <><th>Reach</th><th>Impact</th><th>Confidence</th><th>Effort</th><th>RICE</th></>}
                  <th>Backlog</th></tr>
              </thead>
              <tbody>
                {rows.map(({ w, s }, i) => {
                  const d = w.data?.[mode] || {};
                  const delta = s == null ? null : pos[w.id] - (i + 1);
                  return (
                    <tr key={w.id}>
                      <td className="num">{s == null ? "" : i + 1}</td>
                      <td><button className="pz-item" onClick={() => onOpen(w.id)}><span className={`wb-kind k-${w.kind}`}>{KINDS[w.kind]}</span>{w.title || "Untitled"}</button></td>
                      {mode === "wsjf" ? <>
                        <td><Sel label="Business value" value={d.bv} options={FIB} onChange={(v) => set(w, "wsjf", "bv", v)} /></td>
                        <td><Sel label="Time criticality" value={d.tc} options={FIB} onChange={(v) => set(w, "wsjf", "tc", v)} /></td>
                        <td><Sel label="Risk reduction" value={d.rr} options={FIB} onChange={(v) => set(w, "wsjf", "rr", v)} /></td>
                        <td><Sel label="Job size" value={d.size ?? w.points} options={FIB} onChange={(v) => set(w, "wsjf", "size", v)} /></td>
                      </> : <>
                        <td><input type="number" min="0" aria-label="Reach" value={d.reach ?? ""} onChange={(e) => set(w, "rice", "reach", e.target.value === "" ? null : Number(e.target.value))} /></td>
                        <td><Sel label="Impact" value={d.impact} options={IMPACT} onChange={(v) => set(w, "rice", "impact", v)} /></td>
                        <td><Sel label="Confidence" value={d.confidence} options={CONFIDENCE} onChange={(v) => set(w, "rice", "confidence", v)} /></td>
                        <td><input type="number" min="0" step="0.5" aria-label="Effort" value={d.effort ?? ""} onChange={(e) => set(w, "rice", "effort", e.target.value === "" ? null : Number(e.target.value))} /></td>
                      </>}
                      <td className="num score">{fmtScore(s)}</td>
                      <td className="num">{pos[w.id]}{delta ? <em className={delta > 0 ? "up" : "down"}>{delta > 0 ? ` ↑${delta}` : ` ↓${-delta}`}</em> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Chart rows={rows} mode={mode} />
        </div>
      )}
    </div>
  );
}
