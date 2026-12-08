// Scrum backlog rules: scoring and Definition of Ready.

export const KINDS = { epic: "Epic", story: "Story", bug: "Bug" };
export const STATUSES = ["New", "Refining", "Ready", "In sprint", "Done"];
export const POINTS = [1, 2, 3, 5, 8, 13, 20, 40, 100];
export const FIB = [1, 2, 3, 5, 8, 13, 20];
export const IMPACT = [[3, "Massive (3)"], [2, "High (2)"], [1, "Medium (1)"], [0.5, "Low (0.5)"], [0.25, "Minimal (0.25)"]];
export const CONFIDENCE = [[100, "High (100%)"], [80, "Medium (80%)"], [50, "Low (50%)"]];

export const sorted = (work) => Object.values(work).sort((a, b) => a.rank - b.rank);
export const nextRank = (work) => Object.values(work).reduce((m, w) => Math.max(m, w.rank), 0) + 1;

/** Rank between two neighbours (either may be missing). */
export function between(prev, next) {
  if (prev == null && next == null) return 1;
  if (prev == null) return next - 1;
  if (next == null) return prev + 1;
  return (prev + next) / 2;
}

export function wsjf(w) {
  const d = w.data?.wsjf || {};
  const size = d.size ?? w.points;
  if (d.bv == null || d.tc == null || d.rr == null || !size) return null;
  return (d.bv + d.tc + d.rr) / size;
}
export function wsjfValue(w) { const d = w.data?.wsjf || {}; return d.bv == null || d.tc == null || d.rr == null ? null : d.bv + d.tc + d.rr; }
export function rice(w) {
  const r = w.data?.rice || {};
  if ([r.reach, r.impact, r.confidence, r.effort].some((v) => v == null) || !r.effort) return null;
  return (r.reach * r.impact * (r.confidence / 100)) / r.effort;
}
export function riceValue(w) { const r = w.data?.rice || {}; return [r.reach, r.impact, r.confidence].some((v) => v == null) ? null : r.reach * r.impact * (r.confidence / 100); }
export const fmtScore = (n) => (n == null ? "—" : n >= 100 ? Math.round(n).toLocaleString() : n.toFixed(1));

const STORY_RE = /\bas an?\b[\s\S]+\bi want\b[\s\S]+\bso that\b/i;

/** Definition of Ready checks for one item. */
export function readiness(w, work) {
  const desc = w.data?.description || "";
  const ac = (w.data?.acceptance || []).filter((a) => a.trim());
  let checks;
  if (w.kind === "epic") {
    const kids = Object.values(work).filter((x) => x.parent_id === w.id);
    checks = [
      { label: "Has a goal or description", ok: desc.trim().length >= 20 },
      { label: "Broken into stories", ok: kids.length > 0 },
      { label: "Every story is estimated", ok: kids.length > 0 && kids.every((k) => k.points != null) },
    ];
  } else {
    checks = [
      w.kind === "bug"
        ? { label: "Steps to reproduce, expected and actual described", ok: desc.trim().length >= 40 }
        : { label: "Written as a user story (As a… I want… so that…)", ok: STORY_RE.test(desc) },
      { label: "At least 2 acceptance criteria", ok: ac.length >= 2 },
      { label: "Estimated in story points", ok: w.points != null },
      { label: "Small enough for one sprint (8 points or less)", ok: w.points != null && w.points <= 8 },
      { label: "Linked to an epic", ok: !!w.parent_id && !!work[w.parent_id] },
    ];
  }
  const passed = checks.filter((c) => c.ok).length;
  return { checks, passed, total: checks.length, level: passed === checks.length ? "ready" : passed >= checks.length - 1 ? "close" : "not" };
}
