"use client";
import { useState } from "react";

const PHASES = [["ideate", "Ideate"], ["review", "Reveal & cluster"], ["vote", "Dot vote"], ["results", "Results"]];

export function timeLeft(bs) {
  if (!bs?.state) return 0;
  return Math.max(0, Math.round((bs.state.endsAt - (Date.now() + (bs.offset || 0))) / 1000));
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Thin bar across the top of the canvas so every participant knows what's happening. */
export function BrainstormBanner({ bs, ideaCount, dotsLeft, onAddIdea, onOpen }) {
  const st = bs.state;
  if (!st) return null;
  const left = timeLeft(bs);
  return (
    <div className="bs-banner b-ui" role="status">
      <span className="bs-phase">{PHASES.find((p) => p[0] === st.phase)?.[1]}</span>
      <b className="bs-q">{st.question}</b>
      {st.phase === "ideate" && <span className={`bs-timer${left === 0 ? " up" : left < 30 ? " low" : ""}`}>{left === 0 ? "Time's up" : mmss(left)}</span>}
      {st.phase === "ideate" && <span className="bs-meta">{ideaCount} ideas{st.silent ? " · hidden until reveal" : ""}</span>}
      {st.phase === "vote" && <span className="bs-meta">You have <b>{dotsLeft}</b> of {st.votesPer} dots left · {bs.voters} voted</span>}
      {st.phase === "ideate" && <button className="btn primary sm" onClick={onAddIdea}>+ Add idea</button>}
      <button className="btn ghost sm" onClick={onOpen}>Session</button>
    </div>
  );
}

export default function BrainstormPanel({ bs, me, isFacilitator, ideaCount, dotsLeft, results, busy, error, onClose, onStart, onPhase, onTime, onEnd, onAddIdea, onAIIdeas, onCluster, onClusterAll, onMakeWork, onFocus, looseStickies }) {
  const st = bs.state;
  const [form, setForm] = useState({ question: "", minutes: 5, silent: true, anonymous: false, votesPer: 5 });
  const [confirmEnd, setConfirmEnd] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.type === "select-one" ? Number(e.target.value) : e.target.value }));

  return (
    <aside className="bs-panel b-ui" aria-label="Brainstorm">
      <div className="se-top"><b className="bs-title">✦ Brainstorm</b><span className="se-spacer" /><button className="se-x" onClick={onClose} aria-label="Close">×</button></div>
      <div className="se-body">
        {!st ? (
          <>
            <form className="bs-form" onSubmit={(e) => { e.preventDefault(); onStart({ ...form, question: form.question.trim() || "How might we…" }); }}>
              <label className="se-field wide"><span>Question</span>
                <textarea rows={2} value={form.question} onChange={set("question")} placeholder="How might we help new teams get value in their first week?" /></label>
              <div className="se-grid">
                <label className="se-field"><span>Ideation timer</span>
                  <select value={form.minutes} onChange={set("minutes")}>{[3, 5, 8, 10, 15].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></label>
                <label className="se-field"><span>Dots per person</span>
                  <select value={form.votesPer} onChange={set("votesPer")}>{[3, 5, 8, 10].map((m) => <option key={m} value={m}>{m} dots</option>)}</select></label>
              </div>
              <label className="bs-check"><input type="checkbox" checked={form.silent} onChange={set("silent")} /><span><b>Silent ideation</b> Ideas stay hidden from others until you reveal them, so nobody anchors on the first idea.</span></label>
              <label className="bs-check"><input type="checkbox" checked={form.anonymous} onChange={set("anonymous")} /><span><b>Anonymous</b> Don't show who wrote each idea. Stickies all use one color.</span></label>
              <button className="btn primary" disabled={busy}>Start brainstorm</button>
            </form>
            <div className="bs-sep" />
            <div className="se-field wide"><span>Already have stickies?</span>
              <button className="se-aibtn" disabled={busy || looseStickies < 3} onClick={onClusterAll}>✦ Cluster all {looseStickies} stickies into themes</button>
              {looseStickies < 3 && <p className="muted">Add at least 3 stickies to the canvas to cluster them.</p>}
            </div>
          </>
        ) : (
          <>
            <p className="bs-qbig">{st.question}</p>
            <ol className="bs-steps">
              {PHASES.map(([k, l], i) => {
                const cur = PHASES.findIndex((p) => p[0] === st.phase);
                return <li key={k} className={i < cur ? "done" : i === cur ? "now" : ""}><i>{i < cur ? "✓" : i + 1}</i>{l}</li>;
              })}
            </ol>
            <p className="muted">Facilitated by {st.facilitator === me.id ? "you" : st.facilitatorName}{st.silent ? " · silent" : ""}{st.anonymous ? " · anonymous" : ""}</p>

            {st.phase === "ideate" && (
              <div className="bs-block">
                <p>Everyone adds ideas with <b>+ Add idea</b>.{st.silent ? " You only see your own ideas until the facilitator reveals them." : ""} {ideaCount} so far.</p>
                <div className="bs-row">
                  <button className="btn primary sm" onClick={onAddIdea}>+ Add idea</button>
                  {isFacilitator && <><button className="btn ghost sm" onClick={() => onTime(1)}>+1 min</button>
                    <button className="se-aibtn" disabled={busy} onClick={onAIIdeas}>✦ Add AI ideas</button></>}
                </div>
                {isFacilitator && <button className="btn primary" onClick={() => onPhase("review")}>{st.silent ? "Reveal all ideas" : "Finish ideation"}</button>}
              </div>
            )}
            {st.phase === "review" && (
              <div className="bs-block">
                <p>All {ideaCount} ideas are visible. Group them into themes, tidy duplicates, then open voting.</p>
                {isFacilitator ? <>
                  <button className="se-aibtn" disabled={busy || ideaCount < 3} onClick={onCluster}>✦ Cluster into themes</button>
                  <div className="bs-row"><button className="btn primary" onClick={() => onPhase("vote")}>Start dot voting ({st.votesPer} each)</button>
                    <button className="btn ghost sm" onClick={() => onPhase("ideate")}>Back to ideating</button></div>
                </> : <p className="muted">Waiting for the facilitator to open voting.</p>}
              </div>
            )}
            {st.phase === "vote" && (
              <div className="bs-block">
                <p>Use <b>+</b> on a sticky to place a dot. You can stack several dots on one idea. Votes stay private until results. You have <b>{dotsLeft}</b> of {st.votesPer} left.</p>
                <p className="muted">{bs.voters} {bs.voters === 1 ? "person has" : "people have"} voted so far.</p>
                {isFacilitator && <button className="btn primary" onClick={() => onPhase("results")}>Show results</button>}
              </div>
            )}
            {st.phase === "results" && (
              <div className="bs-block">
                <p>Top ideas by dots. Turn the winners into backlog items.</p>
                <ol className="bs-results">
                  {results.filter((r) => r.total > 0).map((r) => (
                    <li key={r.it.id}>
                      <button className="bs-res-t" onClick={() => onFocus(r.it.id)}><span className="bs-dots">● {r.total}</span>{r.it.data.text || "Untitled idea"}</button>
                      {r.linked ? <span className="muted">In backlog</span> : <span className="bs-row"><button className="sbtn" onClick={() => onMakeWork(r.it, "epic")}>Make epic</button><button className="sbtn" onClick={() => onMakeWork(r.it, "story")}>Make story</button></span>}
                    </li>
                  ))}
                  {!results.some((r) => r.total > 0) && <li className="muted">No dots were placed.</li>}
                </ol>
                {isFacilitator && <button className="btn ghost sm" onClick={() => onPhase("vote")}>Reopen voting</button>}
              </div>
            )}

            {isFacilitator && (
              <div className="se-foot">
                {confirmEnd
                  ? <><span>End the session? Dot totals stay on the stickies.</span><button className="btn primary sm" onClick={() => { setConfirmEnd(false); onEnd(); }}>End</button><button className="btn ghost sm" onClick={() => setConfirmEnd(false)}>Cancel</button></>
                  : <button className="se-del" onClick={() => setConfirmEnd(true)}>End brainstorm</button>}
              </div>
            )}
          </>
        )}
        {error && <p className="err" role="alert">{error}</p>}
      </div>
    </aside>
  );
}
