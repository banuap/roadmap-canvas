"use client";
import { useEffect, useState } from "react";
import { KINDS, POINTS, STATUSES, between, readiness, sorted } from "./rules";
import { uid } from "../board/uid";

const PLACEHOLDER = {
  story: "As a <type of user>, I want <goal> so that <benefit>.",
  bug: "Steps to reproduce:\n1. …\n\nExpected:\n…\n\nActual:\n…",
  epic: "What outcome does this epic deliver, for whom, and how will we measure it?",
};

export default function StoryEditor({ item, work, boardId, onClose, onOpen, updateWork, createWork, removeWork, onShowCanvas, canvasLinked, onTitleChange }) {
  const [title, setTitle] = useState(item.title);
  const [desc, setDesc] = useState(item.data?.description || "");
  const [notes, setNotes] = useState(item.data?.notes || "");
  const [ac, setAc] = useState(item.data?.acceptance || []);
  const [ai, setAi] = useState(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [childTitle, setChildTitle] = useState("");

  useEffect(() => { setTitle(item.title); }, [item.id, item.title]);
  useEffect(() => { setDesc(item.data?.description || ""); setNotes(item.data?.notes || ""); }, [item.id, item.data?.description, item.data?.notes]);
  const acKey = JSON.stringify(item.data?.acceptance || []);
  useEffect(() => { setAc(item.data?.acceptance || []); }, [item.id, acKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setAi(null); setConfirmDel(false); }, [item.id]);

  const epics = sorted(work).filter((w) => w.kind === "epic" && w.id !== item.id);
  const kids = sorted(work).filter((w) => w.parent_id === item.id);
  const rd = readiness({ ...item, title, data: { ...item.data, description: desc, acceptance: ac } }, work);

  const saveData = (patch) => updateWork(item.id, { data: { ...item.data, description: desc, notes, acceptance: ac, ...patch } });
  const saveTitle = () => { const t = title.trim() || "Untitled"; if (t !== item.title) { updateWork(item.id, { title: t }); onTitleChange?.(item, t); } };
  const saveAll = async () => {
    const t = title.trim() || "Untitled";
    await updateWork(item.id, { title: t, data: { ...item.data, description: desc, notes, acceptance: ac.filter((a) => a.trim()) } });
    if (t !== item.title) onTitleChange?.(item, t);
  };

  const runAI = async (action) => {
    await saveAll();
    setAi({ action, loading: true });
    try {
      const res = await fetch("/api/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ boardId, itemId: item.id, action }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "The AI request failed. Try again.");
      setAi({ action, result: json });
    } catch (e) { setAi({ action, error: e.message }); }
  };

  const applyWrite = async (r) => {
    const t = r.title || item.title;
    const qs = (r.questions || []).filter(Boolean);
    const newNotes = qs.length ? `${notes ? notes + "\n\n" : ""}Open questions:\n${qs.map((q) => `- ${q}`).join("\n")}` : notes;
    await updateWork(item.id, {
      title: t,
      points: POINTS.includes(r.points) ? r.points : item.points,
      data: { ...item.data, description: r.description || desc, acceptance: r.acceptance?.length ? r.acceptance : ac, notes: newNotes },
    });
    if (t !== item.title) onTitleChange?.(item, t);
    setAi(null);
  };
  const applyStories = async (stories, replace) => {
    const list = sorted(work);
    const idx = list.findIndex((w) => w.id === item.id);
    let prev = item.rank;
    const next = list[idx + 1]?.rank;
    const parent = ai.action === "breakdown" ? item.id : item.parent_id;
    for (const s of stories) {
      const rank = between(prev, next); prev = rank;
      await createWork({ id: uid(), kind: "story", title: s.title, parent_id: parent || null, rank,
        points: POINTS.includes(s.points) ? s.points : null, data: { description: s.description || "", acceptance: s.acceptance || [] } });
    }
    setAi(null);
    if (replace) { await removeWork([item.id]); onClose(); }
  };

  const addChild = async (e) => {
    e.preventDefault();
    const t = childTitle.trim(); if (!t) return;
    setChildTitle("");
    const last = kids[kids.length - 1];
    const list = sorted(work);
    const after = last || item;
    const i = list.findIndex((w) => w.id === after.id);
    await createWork({ id: uid(), kind: "story", title: t, parent_id: item.id, rank: between(after.rank, list[i + 1]?.rank), data: { description: "", acceptance: [] } });
  };

  return (
    <aside className="se b-ui" aria-label={`${KINDS[item.kind]} details`}>
      <div className="se-top">
        <span className={`wb-kind k-${item.kind}`}>{KINDS[item.kind]}</span>
        <span className="se-spacer" />
        {canvasLinked && <button className="btn ghost sm" onClick={() => onShowCanvas(item.canvas_item_id)}>Show on canvas</button>}
        <button className="se-x" onClick={onClose} aria-label="Close">×</button>
      </div>

      <div className="se-body">
        <textarea className="se-title" rows={1} value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} aria-label="Title" placeholder="Title" />

        <div className="se-grid">
          <label className="se-field"><span>Type</span>
            <select value={item.kind} onChange={(e) => updateWork(item.id, { kind: e.target.value, ...(e.target.value === "epic" ? { parent_id: null } : {}) })}>
              {Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select></label>
          <label className="se-field"><span>Status</span>
            <select value={item.status} onChange={(e) => updateWork(item.id, { status: e.target.value })}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select></label>
          {item.kind !== "epic" && <>
            <label className="se-field"><span>Story points</span>
              <select value={item.points ?? ""} onChange={(e) => updateWork(item.id, { points: e.target.value === "" ? null : Number(e.target.value) })}>
                <option value="">Not estimated</option>
                {POINTS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select></label>
            <label className="se-field"><span>Epic</span>
              <select value={item.parent_id || ""} onChange={(e) => updateWork(item.id, { parent_id: e.target.value || null })}>
                <option value="">No epic</option>
                {epics.map((ep) => <option key={ep.id} value={ep.id}>{ep.title || "Untitled epic"}</option>)}
              </select></label>
          </>}
        </div>
        {item.status === "Ready" && rd.level !== "ready" && <p className="se-warn">Marked Ready, but {rd.total - rd.passed} Definition of Ready {rd.total - rd.passed === 1 ? "check isn't" : "checks aren't"} met yet.</p>}

        <div className="se-ai">
          {item.kind === "epic"
            ? <button className="se-aibtn" disabled={ai?.loading} onClick={() => runAI("breakdown")}>✦ Break into stories</button>
            : <>
                <button className="se-aibtn" disabled={ai?.loading} onClick={() => runAI("write")}>✦ Write {item.kind === "bug" ? "bug report" : "story"} and criteria</button>
                {item.kind === "story" && <button className="se-aibtn" disabled={ai?.loading} onClick={() => runAI("split")}>✦ Split into smaller stories</button>}
              </>}
        </div>

        {ai && (
          <div className="se-airesult" aria-live="polite">
            {ai.loading && <p className="muted">Thinking…</p>}
            {ai.error && <p className="err">{ai.error}</p>}
            {ai.result && ai.action === "write" && (
              <>
                <b>Suggested rewrite</b>
                {ai.result.title && <p className="se-r-title">{ai.result.title}</p>}
                <p className="se-r-desc">{ai.result.description}</p>
                {ai.result.acceptance?.length > 0 && <ul>{ai.result.acceptance.map((a, i) => <li key={i}>{a}</li>)}</ul>}
                {ai.result.points != null && <p className="muted">Suggested estimate: {ai.result.points} points</p>}
                {ai.result.questions?.length > 0 && <><p className="muted">Questions for the team:</p><ul className="muted">{ai.result.questions.map((q, i) => <li key={i}>{q}</li>)}</ul></>}
                <div className="se-r-acts"><button className="btn primary sm" onClick={() => applyWrite(ai.result)}>Apply</button><button className="btn ghost sm" onClick={() => setAi(null)}>Discard</button></div>
              </>
            )}
            {ai.result && ai.action !== "write" && (
              <>
                <b>{ai.result.stories.length} suggested stories</b>
                {ai.result.rationale && <p className="muted">{ai.result.rationale}</p>}
                <ol className="se-r-stories">
                  {ai.result.stories.map((s, i) => (
                    <li key={i}><b>{s.title}</b>{s.points != null && <em> · {s.points} pts</em>}<p>{s.description}</p>
                      {s.acceptance?.length > 0 && <ul>{s.acceptance.map((a, j) => <li key={j}>{a}</li>)}</ul>}</li>
                  ))}
                </ol>
                <div className="se-r-acts">
                  {ai.action === "split"
                    ? <><button className="btn primary sm" onClick={() => applyStories(ai.result.stories, true)}>Replace with these {ai.result.stories.length}</button>
                        <button className="btn ghost sm" onClick={() => applyStories(ai.result.stories, false)}>Add and keep original</button></>
                    : <button className="btn primary sm" onClick={() => applyStories(ai.result.stories, false)}>Add {ai.result.stories.length} stories to this epic</button>}
                  <button className="btn ghost sm" onClick={() => setAi(null)}>Discard</button>
                </div>
              </>
            )}
          </div>
        )}

        <label className="se-field wide"><span>{item.kind === "epic" ? "Goal" : item.kind === "bug" ? "Bug report" : "User story"}</span>
          <textarea rows={item.kind === "bug" ? 7 : 4} value={desc} placeholder={PLACEHOLDER[item.kind]} onChange={(e) => setDesc(e.target.value)} onBlur={() => saveData({ description: desc })} /></label>

        {item.kind !== "epic" && (
          <div className="se-field wide"><span>Acceptance criteria</span>
            <ol className="se-ac">
              {ac.map((a, i) => (
                <li key={i}>
                  <textarea rows={2} value={a} placeholder="Given … when … then …"
                    onChange={(e) => setAc(ac.map((x, j) => (j === i ? e.target.value : x)))}
                    onBlur={() => saveData({ acceptance: ac.filter((x) => x.trim()) })} aria-label={`Acceptance criterion ${i + 1}`} />
                  <button className="se-x sm" aria-label="Remove criterion" onClick={() => { const n = ac.filter((_, j) => j !== i); setAc(n); saveData({ acceptance: n }); }}>×</button>
                </li>
              ))}
            </ol>
            <button className="se-add" onClick={() => setAc([...ac, ""])}>+ Add criterion</button>
          </div>
        )}

        {item.kind === "epic" && (
          <div className="se-field wide"><span>Stories in this epic · {kids.reduce((n, k) => n + (k.points || 0), 0)} points</span>
            <ul className="se-kids">
              {kids.map((k) => (
                <li key={k.id}><button onClick={() => onOpen(k.id)}>{k.title || "Untitled"}</button><span className="wb-status" data-s={k.status}>{k.status}</span><span className="wb-pts">{k.points ?? "–"}</span></li>
              ))}
            </ul>
            <form className="se-addkid" onSubmit={addChild}><input value={childTitle} onChange={(e) => setChildTitle(e.target.value)} placeholder="Add a story to this epic" aria-label="New story title" /><button className="btn ghost sm" disabled={!childTitle.trim()}>Add</button></form>
          </div>
        )}

        <div className="se-field wide"><span>Definition of Ready · {rd.passed} of {rd.total}</span>
          <ul className="se-dor">{rd.checks.map((c) => <li key={c.label} className={c.ok ? "ok" : ""}><i aria-hidden="true">{c.ok ? "✓" : ""}</i>{c.label}</li>)}</ul>
        </div>

        <label className="se-field wide"><span>Notes and open questions</span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => saveData({ notes })} /></label>

        <div className="se-foot">
          {confirmDel
            ? <><span>Delete this {KINDS[item.kind].toLowerCase()}{item.kind === "epic" && kids.length ? ` (its ${kids.length} stories stay in the backlog)` : ""}?</span>
                <button className="btn sm danger-btn" onClick={async () => { await removeWork([item.id]); onClose(); }}>Delete</button>
                <button className="btn ghost sm" onClick={() => setConfirmDel(false)}>Cancel</button></>
            : <button className="se-del" onClick={() => setConfirmDel(true)}>Delete {KINDS[item.kind].toLowerCase()}</button>}
        </div>
      </div>
    </aside>
  );
}
