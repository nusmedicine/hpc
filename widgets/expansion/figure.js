/* expansion/figure.js — the figure of widget 13: where everything goes, and how
 * a step is drawn while it is being made. Its own module so the motion mock
 * (`_lab/expansion-motion-mock.html`) draws with exactly the widget's code and
 * spacing, and differs only in the `motion` it asks for.
 *
 * Every position comes from layout(), which the widget's height() shares with
 * draw(). Spacing is in SP, one place, so it can be judged and changed as a set.
 */
import { readTokens } from "../core/index.js";
import { SETTING, STAGES, PRESETS, scene } from "./model.js";

export const LAST = STAGES.length + 1;     // 1..5 the steps, 6 the program runs
const MOVE = 1100, IDLE_MOVE = 300;

/* Spacing, in px. Review 2026-12-25 ("check spacing of the boxes, graphics as
   they may be too tight"): boxes were 22 tall with 6 between them and the
   "What to notice" text sat 3 px off its border. */
const SP = {
  boxH: 26, pad: 7, gap: 8,                // a word's box, its inner padding, the space between boxes
  line: 36, cont: 28,                      // a new line of boxes; the next part of one word broken across lines
  idxTop: 16, idxLine: 52,                 // the numbered boxes leave room above each for its number
  ruleGap: 14, idleH: 34,                  // below a full step; the height of a step with nothing to do
  note: 17, lead: 19,                      // a note under a step; a line of a callout
  fileRow: 15, varRow: 17,                 // the cards on the right
};

/* one function for compute() and height(), so the height reserves everything
   draw() will put on the canvas, the example's "What to notice" included */
export function stateOf(v) {
  return { ...scene(v.cmd, v.vars), point: PRESETS.find((p) => p.line === (v.cmd ?? "").trim())?.point ?? null };
}
export function durOf(state, k) {
  return k >= 1 && k <= STAGES.length && !state.E.stages[k - 1].changed ? IDLE_MOVE : MOVE;
}
function clamp(x) { return Math.max(0, Math.min(1, x)); }
function ease(x) { return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; }
function lerp(a, b, t) { return a + (b - a) * t; }
function glyph(c) { return c === "\n" ? "↵" : c; }
function plural(n, word) { return `${n} ${word}${n === 1 ? "" : "s"}`; }

/* kept on the function, since a module-level let is not yet initialised at first paint */
function measure() { return (measure.ctx ??= document.createElement("canvas").getContext("2d")); }
function charW(T, size) { const m = measure(); m.font = `${T[size]} ${T.mono}`; return m.measureText("M").width; }
function wrap(T, s, width, size = "fsSm") {
  const m = measure();
  m.font = `${T[size]} ${T.font}`;
  const out = [];
  let line = "";
  for (const word of s.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (m.measureText(t).width > width && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/* Words as boxes, left to right, wrapping at x1; a word too long for a line
   wraps character by character. Every character gets a place, so the motion
   can find where each one is. */
function flow(T, words, x0, x1, y0, { idx = false } = {}) {
  const cw = charW(T, "fsSm"), { pad, gap, boxH } = SP, LH = idx ? SP.idxLine : SP.line, TOP = idx ? SP.idxTop : 0;
  let x = x0, y = y0;
  const placed = [];
  const items = words.map((w, n) => {
    const chars = w.chars, need = chars.length * cw + 2 * pad;
    /* a word that fits on a fresh line goes there; one that would break
       anyway starts where it is, if a few characters fit */
    const breaks = need > x1 - x0;
    if (x > x0 && x + need > x1 && (!breaks || x1 - x - 2 * pad < 8 * cw)) { x = x0; y += LH; }
    const segs = [];
    let i = 0;
    do {
      const room = Math.max(1, Math.floor((x1 - x - 2 * pad) / cw));
      const part = chars.slice(i, i + room);
      const s = { x, y: y + TOP, w: Math.max(part.length, 1) * cw + 2 * pad, first: i === 0 };
      part.forEach((c, k) => placed.push({ c, x: x + pad + k * cw, y: y + TOP + boxH / 2, item: n }));
      segs.push(s);
      i += part.length;
      s.last = i >= chars.length;
      x += s.w + gap;
      if (i < chars.length) { x = x0; y += SP.cont; }
    } while (i < chars.length);
    return { w, n, segs };
  });
  return { items, placed, bottom: y + TOP + boxH };
}

/* Everything's place for a scene with `k` steps begun. The path runs down the
   left (you type, five steps, the program receives, it prints); what the shell
   looks in is a column on the right. Below 600 px the column is narrower and
   the label column shorter. */
export function layout(st, w, k) {
  const T = readTokens(), { E } = st, dead = E.kind === "refuse";
  const L = 12, R = w - 12, narrow = w < 600, cwX = charW(T, "fsXs");
  const EW = narrow ? Math.max(150, 19 * cwX + 24) : Math.max(196, 30 * cwX + 28);
  const ex = R - EW, PR = ex - 20, LX = L + (narrow ? 96 : 132);

  /* the column: files, then variables */
  const filesY = 30;
  const files = SETTING.files.map((f, n) => ({ f, x: ex + 12, y: filesY + 52 + n * SP.fileRow }));
  const filesH = 52 + SETTING.files.length * SP.fileRow;
  const env = k >= LAST && E.kind === "assign" ? st.after : st.before;
  const used = !dead && k >= 2 ? E.stages[1].used : [];
  const entries = Object.entries(env).map(([name, value]) => ({ name, value, set: true }));
  for (const x of used) if (!x.set && !entries.some((e) => e.name === x.name)) entries.push({ name: x.name, value: "", set: false });
  const varsY = filesY + filesH + 14;
  let vy = varsY + 38;
  /* a value too long for the card goes on its own line under its name */
  for (const e of entries) {
    const q = /\s/.test(e.value) ? 1 : 0;
    e.q = q;
    e.long = (e.name.length + 1 + e.value.length + 2 * q) * cwX > EW - 24;
    e.y = vy; e.vy = e.long ? vy + 15 : vy;
    e.vx = e.long ? ex + 20 + q * cwX : ex + 12 + (e.name.length + 1 + q) * cwX;
    vy += e.long ? 2 * SP.varRow : SP.varRow;
  }
  const varsH = vy - varsY - 2;

  /* the path */
  let y = 12;
  const typedF = dead ? null : flow(T, E.typed, LX, PR, y + 4);
  const typedY = y;
  y = (typedF ? typedF.bottom : y + 30) + SP.ruleGap + 2;
  let refusal = null;
  if (dead) { refusal = { y, lines: wrap(T, E.reason, PR - L - 28) }; y += 40 + refusal.lines.length * SP.lead + 14; }
  const rows = [];
  if (!dead) STAGES.forEach((stage, i) => {
    const s = E.stages[i], shown = i < k, full = shown && s.changed;
    const r = { i, stage, s, y, shown, full };
    if (full) {
      r.F = flow(T, s.words, LX, PR, y + 4);
      r.notes = wrap(T, [...new Set(s.notes)].join("; "), PR - LX);
      y = r.F.bottom + 8 + r.notes.length * SP.note + SP.ruleGap;
    } else y += SP.idleH;
    rows.push(r);
  });
  const fin = { y };
  if (!dead) {
    if (k >= LAST && E.kind === "cmd") {
      fin.F = flow(T, E.stages.at(-1).words.map((wd) => ({ ...wd, fresh: false, chars: wd.chars.map((c) => ({ ...c, chg: false })) })), LX, PR, y + 8, { idx: true });
      const out = E.output, lines = out.lines.slice(0, 12);
      if (out.lines.length > 12) lines.push(`… ${out.lines.length - 12} more lines`);
      fin.oy = Math.max(fin.F.bottom, y + 84) + 18; fin.lines = lines; fin.oh = lines.length ? lines.length * 18 + 16 : 0;
      fin.noteLines = out.note ? wrap(T, out.note, PR - LX, "fsXs") : [];
      y = fin.oy + Math.max(fin.oh, 20) + fin.noteLines.length * 15 + (fin.noteLines.length ? 12 : 0) + 18;
    } else if (k >= LAST && E.kind === "assign") {
      fin.assign = wrap(T, `It is now in the Variables card; later commands can use $${E.name}.`, PR - LX);
      y += 46 + fin.assign.length * SP.lead + 14;
    } else y += E.kind === "cmd" ? 144 : 92;
    if (k >= LAST && st.point) { fin.point = { y, lines: wrap(T, st.point, PR - L - 28) }; y += 40 + fin.point.lines.length * SP.lead + 14; }
  }
  const H = Math.ceil(Math.max(y, varsY + varsH) + 12);
  return { T, L, R, EW, ex, PR, LX, narrow, cwX, filesY, filesH, files, entries, varsY, varsH, used, typedY, typedF, refusal, rows, fin, H };
}

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "middle" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
function rect(ctx, x, y, w, h, r, fill, stroke, lw = 1) {
  ctx.beginPath(); ctx.roundRect(x + lw / 2, y + lw / 2, w - lw, h - lw, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function rule(ctx, x0, x1, y, stroke) {
  ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y + 0.5); ctx.lineTo(x1, y + 0.5); ctx.stroke();
}
function centre(ps) {
  if (!ps || !ps.length) return null;
  return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length };
}

/* `motion` is how a step is drawn while it is being made. The widget uses
   "words", chosen 2026-12-25 over the other three in
   `_lab/expansion-motion-mock.html` (review: "it looks a bit jarring when
   characters float around"); the others stay for that page:
     fly    every character travels from where it was: copies from the row
            above, new ones from the card or the characters they replace
     slide  the row above is copied down in place; what goes fades out, what
            stays closes up sideways, what is new fades in where it lands
     lines  the new row fades in where it is; a line runs from where each new
            piece came from, and what was replaced is underlined above
     words  whole words move as boxes, from the word they came from, or from
            the card for a value or a file name */
export function drawFigure({ ctx, colors, w, params, state, anim, motion = "words" }) {
  const k = anim ? anim.k : 0, u = anim && k >= 1 ? anim.p : 1, moving = u < 1 && k >= 1;
  const G = layout(state, w, k), { E } = state, dead = E.kind === "refuse";
  const { L, ex, EW, PR, LX, cwX } = G, hi = colors.highlight, ink1 = colors.ink1, ink2 = colors.ink2, ink3 = colors.ink3;
  const { boxH } = SP;

  const fileAt = (f, i = 0) => { const p = G.files.find((x) => x.f === f); return p && { x: p.x + i * cwX, y: p.y }; };
  const varAt = (name, i = 0) => { const e = G.entries.find((x) => x.name === name); return e && { x: e.vx + i * cwX, y: e.vy }; };

  /* ---- the column: what the shell looks in ---- */
  label(ctx, colors, "The shell looks in", ex, 16, { size: "fsXs", weight: "600", fill: ink2 });
  const filesActive = k === 4 && !dead && E.stages[3].changed;
  rect(ctx, ex, G.filesY, EW, G.filesH, 6, colors.surface2, filesActive ? hi : null, 1.5);
  label(ctx, colors, "Files", ex + 12, G.filesY + 17, { weight: "600", fill: filesActive ? hi : ink1 });
  label(ctx, colors, "…/exercise/03", ex + 12, G.filesY + 34, { size: "fsXs", mono: true, fill: ink3 });
  const globA = k === 4 && moving ? clamp(u * 3) : k >= 4 ? 1 : 0;
  const lit = globA && !dead ? new Set(E.matched) : new Set();
  for (const p of G.files) {
    const on = lit.has(p.f);
    if (on) { ctx.save(); ctx.globalAlpha = globA; rect(ctx, p.x - 5, p.y - 7.5, EW - 14, 15, 3, null, hi, 1.25); ctx.restore(); }
    label(ctx, colors, p.f, p.x, p.y, { size: "fsXs", mono: true, fill: on ? hi : lit.size ? ink3 : ink1, weight: on ? "700" : "" });
  }

  const varsActive = k === 2 && !dead && E.stages[1].changed;
  rect(ctx, ex, G.varsY, EW, G.varsH, 6, colors.surface2, varsActive ? hi : null, 1.5);
  label(ctx, colors, "Variables", ex + 12, G.varsY + 17, { weight: "600", fill: varsActive ? hi : ink1 });
  const glow = k === 2 && moving ? clamp(u * 3) : 1, usedNames = new Set(G.used.map((x) => x.name));
  const justSet = k >= LAST && E.kind === "assign" ? E.name : null;
  for (const e of G.entries) {
    const inUse = usedNames.has(e.name), fresh = justSet === e.name, arriving = fresh && moving;
    if (inUse || fresh) { ctx.save(); ctx.globalAlpha = inUse && !fresh ? glow : 1; rect(ctx, ex + 6, e.y - 8, EW - 12, e.long ? 31 : 16, 3, null, hi, 1.25); ctx.restore(); }
    const fill = inUse || fresh ? hi : usedNames.size ? ink3 : ink1, weight = inUse || fresh ? "700" : "";
    if (!e.set) {
      label(ctx, colors, e.name, ex + 12, e.y, { size: "fsXs", mono: true, fill, weight });
      label(ctx, colors, "not set", ex + EW - 12, e.y, { size: "fsXs", fill: ink3, align: "right" });
      continue;
    }
    const q = e.q ? '"' : "";
    label(ctx, colors, `${e.name}=${e.long ? "" : q}`, ex + 12, e.y, { size: "fsXs", mono: true, fill, weight });
    ctx.save(); ctx.globalAlpha = arriving ? (u > 0.9 ? 1 : 0) : 1;
    label(ctx, colors, (e.long ? q : "") + e.value + q, e.long ? ex + 20 : e.vx, e.vy, { size: "fsXs", mono: true, fill, weight });
    ctx.restore();
  }

  /* ---- the path ---- */
  const rowLabel = (y, s, sub, dim = false) => {
    label(ctx, colors, s, L, y + 4 + boxH / 2, { weight: "600", fill: dim ? ink3 : ink1 });
    if (sub) label(ctx, colors, sub, L, y + 4 + boxH / 2 + 17, { size: "fsXs", fill: ink3 });
  };
  rowLabel(G.typedY, "You type", dead ? "" : plural(E.typed.length, "word"));
  if (dead) label(ctx, colors, params.cmd, LX, G.typedY + 4 + boxH / 2, { mono: true });
  else drawRow(G.typedF);

  if (G.refusal) {
    const r = G.refusal;
    rect(ctx, L, r.y, PR - L, 40 + r.lines.length * SP.lead, 6, colors.surface3, null);
    label(ctx, colors, "Not shown in this figure", L + 14, r.y + 18, { weight: "600" });
    r.lines.forEach((s, n) => label(ctx, colors, s, L + 14, r.y + 40 + n * SP.lead, { fill: ink2 }));
  }

  const newest = !dead && k >= 1 && k <= STAGES.length ? G.rows[k - 1] : null;
  const fullAbove = (i) => G.rows.filter((r) => r.full && r.i < i).at(-1)?.F.placed ?? G.typedF?.placed ?? [];
  const playing = anim && !anim.done && anim.mode === "run";
  for (const r of G.rows) {
    rule(ctx, L, PR, r.y - 7, colors.grid);
    const isNew = r === newest && moving;
    const name = `${r.i + 1}  ${r.stage.label}`;
    const mid = r.y + 4 + boxH / 2;
    if (!r.shown) {
      /* not made yet: what it will do, so the whole process is visible up front */
      rowLabel(r.y, name, "", true);
      label(ctx, colors, r.stage.detail, LX, mid, { size: "fsXs", fill: ink3 });
      if (!playing && r.i === k) label(ctx, colors, "next", PR, mid, { size: "fsXs", fill: ink2, align: "right", weight: "600" });
      continue;
    }
    ctx.save(); ctx.globalAlpha = isNew ? clamp(u * 3) : 1;
    if (!r.full) {
      rowLabel(r.y, name, "", true);
      label(ctx, colors, r.s.notes[0] === "not done for an assignment" ? "not done for an assignment" : "nothing to do", LX, mid, { fill: ink3 });
      ctx.restore();
      continue;
    }
    rowLabel(r.y, name, plural(r.s.words.length, "word"));
    ctx.restore();
    if (isNew) drawMoving(r.F, fullAbove(r.i));
    else drawRow(r.F);
    ctx.save(); ctx.globalAlpha = isNew ? clamp((u - 0.6) / 0.4) : 1;
    r.notes.forEach((s, n) => label(ctx, colors, s, LX, r.F.bottom + 8 + SP.note / 2 + n * SP.note, { fill: ink2 }));
    ctx.restore();
  }

  /* the end: what the program receives and prints, or the value going into the card */
  if (!dead) {
    const F = G.fin, isNew = k === LAST && moving, a = isNew ? clamp((u - 0.5) / 0.5) : 1;
    rule(ctx, L, PR, F.y - 7, ink2);
    if (k < LAST) {
      /* the question, asked before anything moves, and where the answer will be */
      const prog = E.typed[0] ? E.typed[0].chars.filter((c) => !c.mark).map((c) => c.c).join("") : "";
      const plain = /^[a-z]+$/.test(prog) && E.kind === "cmd";
      label(ctx, colors, plain ? `${prog} receives` : "The program receives", L, F.y + 26, { weight: "600", fill: ink3 });
      label(ctx, colors, E.kind === "assign" ? "?" : "? arguments", L, F.y + 52, { size: "fsFig", weight: "700", fill: ink3 });
      label(ctx, colors, "How many? Predict, then step through.", L, F.y + 76, { size: "fsXs", fill: ink3 });
      if (E.kind === "cmd") {
        label(ctx, colors, "It prints", L, F.y + 111, { weight: "600", fill: ink3 });
        ctx.save(); ctx.setLineDash([4, 3]); rect(ctx, LX, F.y + 96, PR - LX, 30, 5, null, colors.grid, 1); ctx.restore();
        label(ctx, colors, `appears once ${plain ? prog : "the program"} runs, after the fifth step`, LX + 10, F.y + 111, { size: "fsXs", fill: ink3 });
      }
    } else if (F.assign) {
      ctx.save(); ctx.globalAlpha = a;
      label(ctx, colors, "No program runs", L, F.y + 26, { weight: "600" });
      label(ctx, colors, `The shell stores ${E.name}.`, LX, F.y + 26);
      F.assign.forEach((s, n) => label(ctx, colors, s, LX, F.y + 26 + (n + 1) * SP.lead, { fill: ink2 }));
      ctx.restore();
      if (isNew) {
        /* the value's characters leave the last row for the card */
        const last = G.rows.filter((r) => r.full).at(-1)?.F.placed ?? G.typedF.placed;
        const eq = last.findIndex((p) => p.c.c === "=" && !p.c.mark);
        last.slice(eq + 1).filter((p) => !p.c.mark).forEach((p, i) => {
          const d = varAt(E.name, i); if (!d) return;
          const t = ease(clamp(u / 0.9));
          label(ctx, colors, glyph(p.c.c), lerp(p.x, d.x, t), lerp(p.y, d.y, t), { mono: true, fill: hi, weight: "700" });
        });
      }
    } else {
      const n = E.argv.length - 1;
      ctx.save(); ctx.globalAlpha = a;
      label(ctx, colors, `${E.argv[0]} receives`, L, F.y + 26, { weight: "600" });
      label(ctx, colors, plural(n, "argument"), L, F.y + 52, { size: "fsFig", weight: "700" });
      label(ctx, colors, "0 is its own name", L, F.y + 74, { size: "fsXs", fill: ink3 });
      ctx.restore();
      if (isNew) drawMoving(F.F, fullAbove(99), true);
      else drawRow(F.F, { idx: true });
      ctx.save(); ctx.globalAlpha = isNew ? clamp((u - 0.75) / 0.25) : 1;
      label(ctx, colors, "It prints", L, F.oy + 15, { weight: "600" });
      if (F.oh) {
        rect(ctx, LX, F.oy, PR - LX, F.oh, 5, colors.surface3, null);
        F.lines.forEach((s, i) => label(ctx, colors, s, LX + 10, F.oy + 17 + i * 18, { size: "fsXs", mono: true }));
      }
      F.noteLines.forEach((s, i) => label(ctx, colors, s, LX, F.oy + (F.oh ? F.oh + 16 : 15) + i * 15, { size: "fsXs", fill: ink2 }));
      ctx.restore();
    }
    if (F.point) {
      ctx.save(); ctx.globalAlpha = isNew ? clamp((u - 0.8) / 0.2) : 1;
      rect(ctx, L, F.point.y, PR - L, 40 + F.point.lines.length * SP.lead, 6, null, hi, 1.25);
      label(ctx, colors, "What to notice", L + 14, F.point.y + 18, { weight: "700", fill: hi });
      F.point.lines.forEach((s, i) => label(ctx, colors, s, L + 14, F.point.y + 40 + i * SP.lead));
      ctx.restore();
    }
  }

  /* ---- rows ---- */
  function drawBoxes(F, { alpha = 1, idx = false, only = null, dx = 0, dy = 0 } = {}) {
    ctx.save(); ctx.globalAlpha = alpha;
    for (const it of F.items) {
      if (only !== null && it.n !== only) continue;
      for (const s0 of it.segs) {
        const s = { ...s0, x: s0.x + dx, y: s0.y + dy };
        segment(s, colors.surface2, it.w.fresh ? hi : colors.grid, it.w.fresh ? 1.5 : 1);
        if (idx && s.first) label(ctx, colors, String(it.n), s.x + 2, s.y - 5, { size: "fsXs", fill: ink3, base: "alphabetic" });
      }
    }
    ctx.restore();
  }
  /* One box per word. A word too long for the line is one box broken across
     lines, open where it breaks, or the part that wraps would read as a word
     of its own, in a figure whose question is how many words there are. */
  function segment(s, fill, stroke, lw) {
    if (s.first && s.last) { rect(ctx, s.x, s.y, s.w, boxH, 5, fill, stroke, lw); return; }
    const x0 = s.x + lw / 2, x1 = s.x + s.w - lw / 2, y0 = s.y + lw / 2, y1 = s.y + boxH - lw / 2;
    ctx.fillStyle = fill; ctx.fillRect(s.x, s.y, s.w, boxH);
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.beginPath();
    if (s.first) { ctx.moveTo(x1 + 6, y0); ctx.lineTo(x0, y0); ctx.lineTo(x0, y1); ctx.lineTo(x1 + 6, y1); }
    else if (s.last) { ctx.moveTo(x0 - 6, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y1); ctx.lineTo(x0 - 6, y1); }
    else { ctx.moveTo(x0 - 6, y0); ctx.lineTo(x1 + 6, y0); ctx.moveTo(x0 - 6, y1); ctx.lineTo(x1 + 6, y1); }
    ctx.stroke();
  }
  function colourOf(c) { return c.chg ? hi : c.mark || c.c === "\n" ? ink3 : ink1; }
  function char(c, x, y, alpha = 1, fill = colourOf(c), bold = c.chg) {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha = alpha;
    label(ctx, colors, glyph(c.c), x, y, { mono: true, fill, weight: bold ? "700" : "" });
    ctx.restore();
  }
  function drawRow(F, opts = {}) {
    drawBoxes(F, opts);
    for (const p of F.placed) char(p.c, p.x, p.y);
  }
  /* where a character the step created came from */
  function sourceOf(c, was) {
    if (!c.from) return null;
    return c.from.var ? varAt(c.from.var, c.from.k) : c.from.file ? fileAt(c.from.file, c.from.k) : centre(c.from.ids?.map((id) => was.get(id)).filter(Boolean));
  }

  /* a row being made, drawn as `motion` says */
  function drawMoving(F, prev, idx = false) {
    const was = new Map();
    for (const p of prev) if (!was.has(p.c.id)) was.set(p.c.id, p);
    const keep = new Set(F.placed.map((p) => p.c.id));
    if (motion === "slide") return slide(F, prev, was, keep, idx);
    if (motion === "lines") return lines(F, prev, was, keep, idx);
    if (motion === "words") return words(F, prev, was, idx);
    return fly(F, prev, was, keep, idx);
  }

  function fly(F, prev, was, keep, idx) {
    const rowY = F.placed[0]?.y ?? 0;
    drawBoxes(F, { alpha: clamp((u - 0.55) / 0.45), idx });
    /* what this step removes fades on the way down */
    for (const p of prev) {
      if (keep.has(p.c.id)) continue;
      char(p.c, p.x, lerp(p.y, rowY, 0.5 * ease(clamp(u / 0.55))), 1 - clamp(u / 0.55), hi, true);
    }
    for (const p of F.placed) {
      const c = p.c;
      let src = was.get(c.id), t = ease(u);
      if (!src && c.from) {
        src = sourceOf(c, was);
        /* matched files leave the list one after another, in the order the program will get them */
        const n = c.from.file ? E.matched.indexOf(c.from.file) : -1, m = Math.max(1, E.matched.length - 1);
        const start = n >= 0 ? 0.1 + (0.35 * n) / m : 0.15;
        t = ease(clamp((u - start) / (0.95 - start)));
      }
      char(c, src ? lerp(src.x, p.x, t) : p.x, src ? lerp(src.y, p.y, t) : p.y, src ? 1 : clamp(u * 1.5));
    }
  }

  function slide(F, prev, was, keep, idx) {
    /* the copy lands where the new row starts, so it moves down as a block */
    const dy = (F.placed[0]?.y ?? 0) - (prev[0]?.y ?? 0);
    const appear = clamp(u / 0.25);
    for (const p of prev) {
      if (keep.has(p.c.id)) continue;
      /* what goes is marked, then fades */
      char(p.c, p.x, p.y + dy, Math.min(appear, 1 - clamp((u - 0.3) / 0.25)), u > 0.15 ? hi : colourOf(p.c), u > 0.15);
    }
    const t = ease(clamp((u - 0.35) / 0.4));
    for (const p of F.placed) {
      const src = was.get(p.c.id);
      if (src) char(p.c, lerp(src.x, p.x, t), lerp(src.y + dy, p.y, t), appear);
      else char(p.c, p.x, p.y, clamp((u - 0.6) / 0.3));
    }
    drawBoxes(F, { alpha: clamp((u - 0.7) / 0.3), idx });
  }

  function lines(F, prev, was, keep, idx) {
    const a = clamp(u / 0.35), fade = 1 - clamp((u - 0.8) / 0.2);
    /* what is replaced, underlined in the row above */
    ctx.save(); ctx.globalAlpha = clamp(u / 0.15) * fade; ctx.strokeStyle = hi; ctx.lineWidth = 2;
    for (const p of prev) if (!keep.has(p.c.id)) { ctx.beginPath(); ctx.moveTo(p.x - 0.5, p.y + 9); ctx.lineTo(p.x + cwX * 1.1, p.y + 9); ctx.stroke(); }
    ctx.restore();
    drawBoxes(F, { alpha: a, idx });
    for (const p of F.placed) char(p.c, p.x, p.y, a);
    /* one line for each run of new characters with one source */
    const runs = [];
    for (const p of F.placed) {
      if (was.has(p.c.id) || !p.c.from) continue;
      const f = p.c.from, key = f.var ? `v:${f.var}` : f.file ? `f:${f.file}` : `i:${(f.ids ?? []).join(",")}`;
      const last = runs.at(-1);
      if (last && last.key === key && last.item === p.item) last.ps.push(p); else runs.push({ key, item: p.item, ps: [p] });
    }
    const t = clamp((u - 0.15) / 0.4);
    ctx.save(); ctx.globalAlpha = fade; ctx.strokeStyle = hi; ctx.fillStyle = hi; ctx.lineWidth = 1.25;
    runs.forEach((run, n) => {
      const s = sourceOf(run.ps[0].c, was); if (!s) return;
      /* from the characters replaced, straight down; from a card, from the left
         of its entry to the right end of the run, with a slight bow */
      const xs = run.ps.map((p) => p.x), above = run.key.startsWith("i:");
      const to = above ? { x: (Math.min(...xs) + Math.max(...xs) + cwX) / 2, y: run.ps[0].y - boxH / 2 } : { x: Math.max(...xs) + cwX + SP.pad + 2, y: run.ps[0].y };
      const from = above ? { x: s.x, y: s.y + 9 } : { x: s.x - 8, y: s.y };
      const tn = clamp(t * 1.4 - 0.4 * (n / Math.max(1, runs.length - 1)));
      if (tn <= 0) return;
      const c = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - (above ? 0 : 14) };
      ctx.beginPath(); ctx.arc(from.x, from.y, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(from.x, from.y);
      const N = 24;
      for (let i = 1; i <= N * tn; i++) {
        const q = i / N, x = (1 - q) ** 2 * from.x + 2 * (1 - q) * q * c.x + q * q * to.x, y = (1 - q) ** 2 * from.y + 2 * (1 - q) * q * c.y + q * q * to.y;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    ctx.restore();
  }

  function words(F, prev, was, idx) {
    const N = F.items.length;
    for (const it of F.items) {
      const ps = F.placed.filter((p) => p.item === it.n);
      /* the word moves as one piece, from where a character of it was */
      let d = null, fromCard = false;
      for (const p of ps) { const s = was.get(p.c.id); if (s) { d = { x: s.x - p.x, y: s.y - p.y }; break; } }
      if (!d) for (const p of ps) { const s = sourceOf(p.c, was); if (s) { d = { x: s.x - p.x, y: s.y - p.y }; fromCard = !!(p.c.from.var || p.c.from.file); break; } }
      const st = N > 1 ? (0.3 * it.n) / (N - 1) : 0, t = ease(clamp((u - st) / (0.7))), dx = d ? d.x * (1 - t) : 0, dy = d ? d.y * (1 - t) : 0;
      const a = d ? (fromCard ? clamp(t * 3) : 1) : clamp(u * 2);
      drawBoxes(F, { alpha: a, idx, only: it.n, dx, dy });
      for (const p of ps) char(p.c, p.x + dx, p.y + dy, a);
    }
  }
}
