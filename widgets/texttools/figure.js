/* texttools/figure.js — the figure of widget 15: the pipeline as a strip of
 * boxes, then one program at a time, what it reads on the left and what it
 * writes on the right, a ribbon from each line written to the lines it came
 * from, and the characters it looked at highlighted.
 *
 * Every position comes from layout(), which the widget's height() shares with
 * draw(). The animation is a clock: `anim.k` is the program shown (0 none yet)
 * and `anim.t` how far into its step; what is on the canvas at any moment is a
 * function of the clock and the run compute() made once.
 */
import { readTokens } from "../core/index.js";
import { PRESETS, runLine } from "./model.js";

/* ms: the output sliding left to become the next input, the ribbons drawing,
   each line landing, and the delay between one ribbon and the next */
const SLIDE = 450, DRAW = 900, LAND = 250, STAGGER = 35;
const ROW = 17;                            // one line of text in a panel
const GAP = 104;                           // between the two panels, for the ribbons

/* One function for compute() and height(). `rows` is the most lines any panel
   holds at any step, so the figure keeps one height through the whole run. */
export function stateOf(v) {
  const cmd = (v.cmd ?? "").trim();
  const R = runLine(cmd);
  const rows = R.kind === "run" ? Math.max(1, ...R.stages.map((s) => Math.max(s.input.length, s.out.length + s.err.length))) : 1;
  return { cmd, R, rows, n: R.kind === "run" ? R.stages.length : 0, point: PRESETS.find((p) => p.line === cmd)?.point ?? null };
}
export function durOf(state, k) {
  return (k <= 1 ? 0 : SLIDE) + DRAW + LAND + STAGGER * Math.max(0, state.rows - 1);
}

/* ---- measuring, with or without the canvas being drawn on ---- */
function measure() { return (measure.ctx ??= document.createElement("canvas").getContext("2d")); }
function textW(font, s) { const m = measure(); m.font = font; return m.measureText(s).width; }
function wrap(T, s, width) {
  const m = measure();
  m.font = `${T.fsSm} ${T.font}`;
  const out = [];
  let line = "";
  for (const word of s.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (m.measureText(t).width > width && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const plural = (n, s = "line") => `${n} ${s}${n === 1 ? "" : "s"}`;

/* ---- layout: shared by the height and the drawing ---- */
export function layout(st, w, T = readTokens()) {
  const L = 12, R = w - 12, mono = `${T.fsXs} ${T.mono}`;
  const PW = (R - L - GAP) / 2;
  const G = { L, R, PW, lx: L, rx: L + PW + GAP, mono };
  if (st.R.kind !== "run") {
    G.reason = wrap(T, st.R.reason, R - L - 16);
    G.H = 24 + G.reason.length * 18 + 12;
    return G;
  }
  /* the strip: the file, each program, the screen; it wraps onto a second
     row when a long pipeline does not fit */
  const S = st.R.stages, items = [];
  if (S[0].file) items.push({ text: S[0].file, kind: "file", stage: 0 });
  S.forEach((s, i) => items.push({ text: s.label, kind: "prog", stage: i + 1 }));
  items.push({ text: "Screen", kind: "screen", stage: S.length + 1 });
  const ARROW = 26, CH = 26, ROWH = CH + 22;
  const rows = [[]];
  let used = 0;
  for (const it of items) {
    it.w = Math.min(R - L - ARROW, textW(mono, it.text) + 18);
    if (rows.at(-1).length && used + ARROW + it.w > R - L) { rows.push([]); used = 0; }
    used += (rows.at(-1).length ? ARROW : 0) + it.w;
    rows.at(-1).push(it);
  }
  rows.forEach((row, r) => {
    const total = row.reduce((a, it) => a + it.w, 0) + ARROW * (row.length - 1);
    let x = Math.max(L, (L + R - total) / 2);
    for (const it of row) { it.x = x; it.y = 14 + r * ROWH; x += it.w + ARROW; }
  });
  G.items = items; G.ARROW = ARROW; G.CH = CH;
  G.panelY = 14 + rows.length * ROWH + 12;
  G.rowsY = G.panelY + 30;
  G.panelH = 30 + st.rows * ROW + 10;
  /* what to notice: room is kept for it from the start, so nothing moves when it appears */
  G.note = st.point ? wrap(T, st.point, R - L - 136) : [];
  G.noteY = G.panelY + G.panelH + 14;
  G.H = Math.ceil(G.noteY + (G.note.length ? G.note.length * 18 + 16 : 0) + 4);
  return G;
}

/* ---- drawing ---- */
export function drawFigure({ ctx, colors: T, w, state: st, anim }) {
  const G = layout(st, w, T);
  const k = anim ? anim.k : 0, t = anim ? anim.t : 0;

  const label = (s, x, y, { size = "fsSm", mono = false, weight = "", fill = T.ink1, align = "left" } = {}) => {
    ctx.font = `${weight} ${T[size]} ${mono ? T.mono : T.font}`.trim();
    ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(s, x, y);
  };
  const rect = (x, y, rw, rh, r, fill, stroke, lw = 1, dash = null) => {
    ctx.save(); if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.roundRect(x + lw / 2, y + lw / 2, rw - lw, rh - lw, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    ctx.restore();
  };
  /* One line in monospace, a tab drawn as a faint arrow one character wide;
     `marks` are [from, to) ranges given a highlight behind them. A line too
     long for its panel ends in an ellipsis. */
  const textLine = (s, x, y, maxW, { marks = [], fill = T.ink1, alpha = 1 } = {}) => {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.font = G.mono; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    const cw = ctx.measureText("M").width, fit = Math.floor(maxW / cw);
    const chars = [...s];
    const n = chars.length > fit ? fit - 1 : chars.length;
    ctx.globalAlpha = alpha * 0.28; ctx.fillStyle = T.highlight;
    for (const [a, b] of marks) {
      const a1 = Math.min(a, n), b1 = Math.min(b, n);
      if (b1 > a1) ctx.fillRect(x + a1 * cw - 1, y - 7, (b1 - a1) * cw + 2, 14);
    }
    for (let i = 0; i < n; i++) {
      const tab = chars[i] === "\t";
      ctx.globalAlpha = alpha * (tab ? 0.55 : 1);
      ctx.fillStyle = tab ? T.ink3 : fill;
      ctx.fillText(tab ? "→" : chars[i], x + i * cw, y);
    }
    if (n < chars.length) { ctx.globalAlpha = alpha; ctx.fillStyle = T.ink3; ctx.fillText("…", x + n * cw, y); }
    ctx.restore();
  };
  const headerBox = (x, y, alpha) => {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha = alpha; rect(x - 4, y - 8, G.PW - 12, 16, 3, null, T.ink3, 1, [3, 2]); ctx.restore();
  };

  if (st.R.kind !== "run") {
    G.reason.forEach((s, i) => label(s, G.L + 8, 24 + i * 18, { fill: T.ink2 }));
    return;
  }
  const S = st.R.stages, n = S.length;
  const done = (s) => k > s || (k === s && t >= durOf(st, s));

  /* ---- the strip ---- */
  G.items.forEach((it, i) => {
    const active = it.kind === "prog" && it.stage === k;
    rect(it.x, it.y, it.w, G.CH, it.kind === "prog" ? 5 : 3, it.kind === "prog" ? T.surface2 : null,
      active ? T.highlight : T.ink3, active ? 2 : 1, it.kind === "prog" ? null : [3, 3]);
    ctx.save(); ctx.beginPath(); ctx.rect(it.x + 4, it.y, it.w - 8, G.CH); ctx.clip();
    label(it.text, it.x + it.w / 2, it.y + G.CH / 2 + 0.5, { size: "fsXs", mono: it.kind !== "screen", fill: it.kind === "screen" ? T.ink2 : T.ink1, align: "center" });
    ctx.restore();
    /* how many lines travel the arrow after it, once they have */
    const next = G.items[i + 1];
    let count = null;
    if (it.kind === "file" && k >= 1) count = S[0].input.length;
    if (it.kind === "prog" && done(it.stage)) count = S[it.stage - 1].out.length;
    if (!next) return;
    const sameRow = next.y === it.y;
    const ax = it.x + it.w + 4, ay = it.y + G.CH / 2;
    const bx = sameRow ? next.x - 4 : Math.min(G.R - 2, ax + G.ARROW - 8);
    ctx.save(); ctx.strokeStyle = T.ink3; ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(bx, ay);
    ctx.moveTo(bx - 4, ay - 3); ctx.lineTo(bx, ay); ctx.lineTo(bx - 4, ay + 3); ctx.stroke(); ctx.restore();
    if (count !== null) label(plural(count), (ax + bx) / 2, it.y + G.CH + 11, { size: "fsXs", fill: T.ink3, align: "center" });
  });

  /* ---- the two panels ---- */
  const y0 = G.panelY;
  rect(G.lx, y0, G.PW, G.panelH, 6, null, T.grid);
  rect(G.rx, y0, G.PW, G.panelH, 6, null, T.grid);
  if (k === 0) {
    label("reads", G.lx + 10, y0 + 15, { size: "fsXs", fill: T.ink3 });
    label("writes", G.rx + 10, y0 + 15, { size: "fsXs", fill: T.ink3 });
    label("Press Next program:", G.lx + 10, G.rowsY + 4, { fill: T.ink2 });
    if (S[0].file) label(`${S[0].prog} reads ${S[0].file}.`, G.lx + 10, G.rowsY + 22, { fill: T.ink2 });
    return;
  }
  const s = S[k - 1], slide = k === 1 ? 0 : SLIDE, isLast = k === n;
  /* A first program that stops on a bad option never opens its file, and may
     not have named one (`file` is then null), with no program before it to
     have read from. It reads nothing at all, and says so. */
  const reads = s.badOption && !s.input.length ? `${s.prog} stops on a bad option and reads nothing`
    : s.file ? `${s.prog} reads ${plural(s.input.length)} from ${s.file}`
      : `${s.prog} reads ${plural(s.input.length)} from ${S[k - 2].prog}`;
  label(reads, G.lx + 10, y0 + 15, { size: "fsXs", fill: T.ink2 });
  const outN = s.out.length;
  const writes = s.err.length && !outN ? "writes an error to the screen, nothing into the pipe"
    : isLast ? `writes ${plural(outN)} to the screen` : `writes ${plural(outN)} into the pipe`;
  label(writes, G.rx + 10, y0 + 15, { size: "fsXs", fill: T.ink2 });
  /* the program, in the gap between them */
  const cx = (G.lx + G.PW + G.rx) / 2;
  const pw = Math.min(GAP + 60, textW(G.mono, s.label) + 16);
  rect(cx - pw / 2, y0 + 4, pw, 22, 5, T.surface2, T.highlight, 1.5);
  ctx.save(); ctx.beginPath(); ctx.rect(cx - pw / 2 + 4, y0 + 4, pw - 8, 22); ctx.clip();
  label(s.label, cx, y0 + 15.5, { size: "fsXs", mono: true, align: "center" });
  ctx.restore();

  const rowY = (i) => G.rowsY + i * ROW + ROW / 2 - 4;
  const lineW = G.PW - 22;
  const kept = new Set(s.out.flatMap((l) => l.src));
  /* the input: the previous output sliding in from the right, or the file's lines fading in */
  const dx = k === 1 ? 0 : (1 - ease(clamp(t / SLIDE))) * (G.rx - G.lx);
  const fadeIn = k === 1 ? clamp(t / 250) : 1;
  const looked = t >= slide;
  s.input.forEach((l, i) => {
    const y = rowY(i), x = G.lx + 10 + dx;
    const dropped = !kept.has(i) && looked;
    const alpha = fadeIn * (dropped ? 1 - 0.6 * clamp((t - slide) / DRAW) : 1);
    if (l.hdr) headerBox(x, y, alpha);
    textLine(l.text, x, y, lineW, { marks: looked && s.marks ? s.marks[i] ?? [] : [], alpha });
  });
  /* uniq: a bracket beside each run of identical neighbours */
  if (s.groups && looked) {
    ctx.save(); ctx.strokeStyle = T.highlight; ctx.lineWidth = 1.5; ctx.globalAlpha = clamp((t - slide) / 300);
    for (const g of s.groups) if (g.length > 1) {
      const xb = G.lx + G.PW - 6, ya = rowY(g[0]) - 6, yb = rowY(g.at(-1)) + 6;
      ctx.beginPath(); ctx.moveTo(xb - 4, ya); ctx.lineTo(xb, ya); ctx.lineTo(xb, yb); ctx.lineTo(xb - 4, yb); ctx.stroke();
    }
    ctx.restore();
  }
  /* an error goes to the screen, not into the pipe */
  s.err.forEach((e, j) => textLine(e, G.rx + 10, rowY(j), lineW, { fill: T.stderr, alpha: clamp((t - slide) / LAND) }));
  /* each line written: its ribbons draw from left to right, then it lands */
  const ax = G.lx + G.PW + 2, bx = G.rx - 2;
  s.out.forEach((l, j) => {
    const t0 = slide + j * STAGGER, f = ease(clamp((t - t0) / DRAW));
    if (f <= 0) return;
    const y2 = rowY(s.err.length + j);
    ctx.save(); ctx.strokeStyle = T.ink3; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.4;
    for (const i of l.src) {
      const y1 = rowY(i), steps = 24;
      ctx.beginPath();
      for (let q = 0; q <= steps * f; q++) {
        const u = q / steps, v = 1 - u;
        const x = v ** 3 * ax + 3 * v * v * u * (ax + 40) + 3 * v * u * u * (bx - 40) + u ** 3 * bx;
        const y = (v ** 3 + 3 * v * v * u) * y1 + (3 * v * u * u + u ** 3) * y2;
        if (q) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    const a = clamp((t - t0 - DRAW) / LAND);
    if (a <= 0) return;
    const x = G.rx + 10;
    if (l.hdr) headerBox(x, y2, a);
    /* a line passed on unchanged keeps its highlight, so a sorted key can be read down the column */
    const src = s.input[l.src[0]];
    const marks = s.marks && l.src.length === 1 && src && src.text === l.text ? s.marks[l.src[0]] ?? [] : [];
    textLine(l.text, x, y2, lineW, { alpha: a, marks });
  });

  /* ---- what to notice, once the last program has run ---- */
  if (isLast && t >= durOf(st, k) && G.note.length) {
    label("What to notice", G.L + 8, G.noteY + 9, { weight: "600" });
    G.note.forEach((line, i) => label(line, G.L + 128, G.noteY + 9 + i * 18, { fill: T.ink2 }));
  }
}
