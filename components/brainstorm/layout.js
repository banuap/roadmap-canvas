// Lay clustered stickies out as theme groups (label + 2-column grid), left to right, wrapping.
export const SW = 150, SH = 120, GAP = 14, COLS = 2, LABEL_H = 40;

export function clusterLayout(themes, area) {
  const blockW = COLS * SW + (COLS - 1) * GAP;
  const startX = area.x + 30, startY = area.y + 70;
  const maxW = Math.max(area.w - 60, blockW * 3 + 80);
  let x = startX, y = startY, rowH = 0, right = startX;
  const moves = [], labels = [];
  for (const t of themes) {
    const rows = Math.ceil(t.ids.length / COLS);
    const blockH = LABEL_H + rows * (SH + GAP);
    if (x > startX && x + blockW > startX + maxW) { x = startX; y += rowH + 36; rowH = 0; }
    labels.push({ x, y, w: blockW, h: 32, text: `${t.name} · ${t.ids.length}` });
    t.ids.forEach((id, i) => moves.push({ id, x: x + (i % COLS) * (SW + GAP), y: y + LABEL_H + Math.floor(i / COLS) * (SH + GAP), w: SW, h: SH }));
    right = Math.max(right, x + blockW);
    x += blockW + 40;
    rowH = Math.max(rowH, blockH);
  }
  return { moves, labels, size: { w: Math.max(area.w, right - area.x + 30), h: Math.max(area.h, y + rowH - area.y + 30) } };
}

/** A free-ish spot inside the session frame for a new sticky. */
export function spotIn(frame, taken) {
  for (let tries = 0; tries < 40; tries++) {
    const x = Math.round(frame.x + 30 + Math.random() * Math.max(10, frame.w - SW - 60));
    const y = Math.round(frame.y + 70 + Math.random() * Math.max(10, frame.h - SH - 100));
    if (!taken.some((t) => Math.abs(t.x - x) < SW * 0.8 && Math.abs(t.y - y) < SH * 0.8)) return { x, y };
  }
  return { x: frame.x + 30 + Math.round(Math.random() * 40), y: frame.y + 70 + Math.round(Math.random() * 40) };
}
