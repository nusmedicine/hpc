/* strings/figure.js — the figure of widget 18: the two lines a script writes
 * (the assignment and RESULT=${…}), the pattern as named pieces, the value as
 * a row of numbered characters, a bracket under every prefix, suffix or place
 * the pattern matches, and the result, the kept characters moving down to it.
 *
 * Every position comes from layout(), which the widget's height() shares with
 * draw(), so the canvas is exactly as tall as what it holds. layout() takes
 * the evaluated state, which is a pure function of the parameters (stateOf),
 * so room is reserved for every step before the first is shown and nothing
 * moves as the steps arrive.
 *
 * The animation is a counter (`anim.k` steps begun) and a clock (`anim.t`) that
 * fades the newest step in, or for the last step slides the result into place.
 */
import { readTokens } from "../core/index.js";
import { OP_INFO, PRESETS, evaluate, sayToken, elsewhere } from "./model.js";

export const STEP = 650;       // ms for a step to arrive
export const RESULT = 850;     // ms for the result: the characters move
const FADE = 300;
const SLIDE = 700;
export const durOf = (S, k) => (k <= 0 ? 0 : k >= stepsOf(S) ? RESULT : STEP);

const LH = 20;                 // a line of the two script lines or of prose
const SH = 16;                 // a line of small print
const BR = 20;                 // a row of brackets
const MAX_BRACKETS = 7;        // more than this: the first three, a gap, the last three

/** The state of record for one set of parameters: the evaluation, and which example it is. */
export function stateOf(v) {
  const r = evaluate(v.assign ?? "", v.exp ?? "");
  const i = PRESETS.findIndex((p) => p.assign === v.assign && p.exp === v.exp);
  if (r.error) return { ok: false, error: r.error, where: r.where, n: 0 };
  const S = { ok: true, ...r, preset: i };
  S.n = stepsOf(S);
  S.point = i >= 0 ? PRESETS[i].point : autoPoint(S);
  return S;
}
export function stepsOf(S) {
  if (!S.ok) return 0;
  return S.R.kind === "slice" ? 3 : S.R.kind === "none" ? 1 : 4;
}

const WHAT = { prefix: ["prefix", "prefixes"], suffix: ["suffix", "suffixes"] };
/** The matches a step-2 bracket is drawn for. */
export function matchesOf(S) {
  const { R, E } = S;
  if (R.kind === "replace") {
    const all = R.tries.filter((t) => t.ok && t.end > t.start);
    return E.op === "/" ? all.slice(0, 1) : all;
  }
  return R.tries.filter((t) => t.ok);
}

/** What to notice, for a line typed by the student, in the examples' plain style. */
function autoPoint(S) {
  const { A, E, R } = S;
  if (R.kind === "none") return "With no operation, the expansion is the value itself.";
  if (R.kind === "slice") {
    if (R.past) return `The value has ${A.value.length} characters, so index ${E.off} is past the end and the result is empty.`;
    return `${R.end - R.start} character${R.end - R.start === 1 ? "" : "s"}, from index ${R.start}.`;
  }
  const m = matchesOf(S).length;
  if (R.kind === "replace") {
    if (!m) return "The pattern matches nowhere in the value, so nothing is replaced.";
    return E.op === "/" ? "One / replaces the first match only." : `Two // replace every match: ${m} here.`;
  }
  const [one, many] = WHAT[R.kind], info = OP_INFO[E.op];
  if (!m) return `No ${one} of the value matches the pattern, so nothing is removed.`;
  if (m === 1) return `Only one ${one} matches, so ${E.op} and ${pairOf(E.op)} give the same result.`;
  return `${m} ${many} match. ${E.op} takes the ${info.which}.`;
}
const pairOf = (op) => ({ "#": "##", "##": "#", "%": "%%", "%%": "%" })[op];

/** The words for step k. */
export function stepWords(S, k) {
  const { R, E } = S;
  if (R.kind === "none") return "The value, unchanged";
  if (R.kind === "slice") return ["", "Find the start", "Count the length", "The result"][k];
  const info = OP_INFO[E.op];
  if (k === 1) return "Read the pattern";
  if (k === 2) return R.kind === "replace" ? "Find where it matches, left to right" : `Try every ${WHAT[R.kind][0]}, and keep those the pattern matches`;
  if (k === 3) {
    if (R.kind === "replace") return E.op === "/" ? "Replace the first match" : "Replace every match";
    return `Use the ${info.which}`;
  }
  return "The result";
}

/* ---- text ---- */
function measure() { return (measure.ctx ??= document.createElement("canvas").getContext("2d")); }
function textW(font, s) { const m = measure(); m.font = font; return m.measureText(s).width; }
function wrap(font, s, width) {
  const out = [];
  let line = "";
  for (const word of s.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (line && textW(font, t) > width) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
export const scriptLines = (v) => [String(v.assign ?? "").trim(), `RESULT=${String(v.exp ?? "").trim()}`];
export const noteOf = (S) => `RESULT is "${S.R.result}". ${S.A.name} still holds "${S.A.value}": an expansion makes a new string and never changes the variable.`;
function headOf(S) {
  const { R, E } = S, m = matchesOf(S).length;
  if (R.kind === "replace") return `From each place, left to right, bash tries the longest match starting there: ${m ? `${m} found` : "none found"}${E.op === "/" && m ? "; one / stops at the first" : ""}.`;
  const some = m === 0 ? "none matches" : m === 1 ? "1 of them matches" : `${m} of them match`;
  return `${R.tries.length} ${WHAT[R.kind][1]} tried, from the empty one to the whole value: ${some}.`;
}

/* ---- layout: every y, from the parameters alone ---- */
export function layout(S, w, v, T = readTokens()) {
  const L = 12, R = w - 12, G = { L, R, w };
  G.fLine = `${T.fsMd} ${T.mono}`;
  G.fXs = `${T.fsXs} ${T.font}`; G.fXsB = `600 ${G.fXs}`; G.mXs = `${T.fsXs} ${T.mono}`; G.mXsB = `600 ${G.mXs}`;
  G.fSm = `${T.fsSm} ${T.font}`; G.mSmB = `600 ${T.fsSm} ${T.mono}`;
  let y = 10;

  /* the two lines, and what the operation does beside the second (or under it) */
  const lines = scriptLines(v);
  G.line1Y = y; y += LH + 4;
  G.line2Y = y;
  G.say = S.ok ? (S.E.op === null ? "no operation: the value as it is" : OP_INFO[S.E.op].say) : "";
  const sayX = L + textW(G.fLine, lines[1]) + 14;
  G.sayBeside = sayX + textW(G.fSm, G.say) <= R;
  G.sayX = G.sayBeside ? sayX : L;
  y += LH + (G.sayBeside ? 0 : LH);
  if (!S.ok) {
    y += 8;
    G.errY = y;
    G.err = wrap(G.fSm, S.error, R - L);
    y += G.err.length * LH;
    G.H = Math.ceil(y + 12);
    return G;
  }
  const n = S.A.value.length, kind = S.R.kind;

  /* which step this is */
  y += 4;
  G.stepY = y; y += SH + 8;

  /* step 1: the pattern's pieces, or for a slice the start and the length */
  G.piecesY = y;
  G.pieces = [];
  if (kind === "slice") {
    y += LH + 4;
  } else if (kind !== "none") {
    const lead = textW(G.fXsB, "pattern") + 12;
    let x = L + lead, row = 0;
    if (!S.E.tokens.length) G.emptyPattern = true;
    for (const tok of S.E.tokens) {
      const words = sayToken(tok);
      const pw = Math.ceil(Math.max(textW(G.mSmB, tok.src) + 16, textW(G.fXs, words) + 10));
      if (x + pw > R && x > L + lead) { x = L + lead; row += 1; }
      G.pieces.push({ tok, words, x, y: y + row * 42, w: pw });
      x += pw + 8;
    }
    y += (row + 1) * 42 + 4;
  }

  /* the value, a cell per character, its index above */
  G.cw = Math.max(9, Math.min(26, Math.floor((R - L) / Math.max(1, n))));
  G.cellH = G.cw >= 16 ? 28 : 22;
  G.fCell = G.cw >= 16 ? `${T.fsMd} ${T.mono}` : G.cw >= 12 ? `${T.fsSm} ${T.mono}` : `${T.fsXs} ${T.mono}`;
  G.every = G.cw >= 18 ? 1 : G.cw >= 12 ? 2 : 5;
  G.cx = (i) => L + i * G.cw;
  G.nameY = y; y += SH;
  G.idxY = y; y += 14;
  G.valY = y; y += G.cellH + 12;

  /* step 2: the matches */
  if (kind !== "slice" && kind !== "none") {
    G.head = wrap(G.fXs, headOf(S), R - L);
    G.headY = y; y += G.head.length * SH + 6;
    const ms = matchesOf(S);
    G.rows = [];
    if (kind === "replace") {
      if (ms.length) G.rows.push({ ms, y });
    } else if (ms.length <= MAX_BRACKETS) {
      ms.forEach((m, j) => G.rows.push({ ms: [m], y: y + j * BR }));
    } else {
      [...ms.slice(0, 3), null, ...ms.slice(-3)].forEach((m, j) => G.rows.push(m ? { ms: [m], y: y + j * BR } : { gap: ms.length - 6, y: y + j * BR }));
    }
    y += Math.max(1, G.rows.length) * BR;
    G.where = ms.length ? null : elsewhere(S.A.value, S.E, S.R);
    if (G.where) { G.whereY = y; y += BR; }
    y += 6;
  }

  /* the result, its note, and what to notice */
  G.resLabelY = y; y += SH;
  G.resY = y; y += G.cellH + 12;
  G.note = wrap(G.fXs, noteOf(S), R - L);
  G.noteY = y; y += G.note.length * SH + 6;
  G.point = wrap(G.fSm, S.point, R - L);
  G.pointY = y; y += G.point.length * LH;
  G.H = Math.ceil(y + 12);
  return G;
}

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

export function drawFigure({ ctx, colors: T, w, params: v, state: S, anim }) {
  const G = layout(S, w, v, T);
  const { L, R } = G;
  const text = (s, x, y, { font = G.fXs, fill = T.ink1, align = "left" } = {}) => {
    ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = "alphabetic"; ctx.fillText(s, x, y);
  };
  const rect = (x, y, rw, rh, { fill = null, stroke = null, lw = 1, dash = null, r = 3 } = {}) => {
    ctx.beginPath(); ctx.roundRect(x, y, rw, rh, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.setLineDash(dash ?? []); ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); ctx.setLineDash([]); }
  };
  const alpha = (a) => { ctx.globalAlpha = a; };

  /* the two lines */
  const lines = scriptLines(v);
  text(lines[0], L, G.line1Y + 15, { font: G.fLine });
  text(lines[1], L, G.line2Y + 15, { font: G.fLine });
  if (G.say) text(G.say, G.sayX, G.sayBeside ? G.line2Y + 14 : G.line2Y + LH + 14, { font: G.fSm, fill: T.ink2 });
  if (!S.ok) {
    G.err.forEach((s, j) => text(s, L, G.errY + j * LH + 15, { font: G.fSm }));
    return;
  }

  const { A, E, R: Rr } = S, val = A.value, n = val.length, kind = Rr.kind;
  const k = anim ? anim.k : S.n, N = S.n;
  const t = anim ? anim.t : RESULT;
  const fadeOf = (step) => (k > step ? 1 : k === step ? Math.min(1, t / FADE) : 0);
  const { cw, cx } = G;

  /* which step */
  text(k === 0 ? "Press Next step to see what bash does, one step at a time." : `Step ${k} of ${N}: ${stepWords(S, k)}`,
    L, G.stepY + 12, { font: k === 0 ? G.fXs : G.fXsB, fill: k === 0 ? T.ink2 : T.ink1 });

  /* step 1 */
  if (kind === "slice") {
    const startSay = `Start at index ${E.off}${Rr.past ? `, past the last character (${n - 1})` : ""}`;
    alpha(fadeOf(1));
    text(`${startSay}${k >= 2 ? "," : "."}`, L, G.piecesY + 15, { font: G.fSm });
    alpha(fadeOf(2));
    const lenSay = E.len === null ? "no length: to the end." : `take ${E.len} character${E.len === 1 ? "" : "s"}${!Rr.past && E.off + E.len > n ? ` (only ${Rr.end - Rr.start} are left)` : ""}.`;
    text(lenSay, L + textW(G.fSm, `${startSay}, `), G.piecesY + 15, { font: G.fSm });
    alpha(1);
  } else if (kind !== "none") {
    alpha(fadeOf(1));
    text("pattern", L, G.piecesY + 15, { font: G.fXsB, fill: T.ink2 });
    if (G.emptyPattern) text("empty: it matches only the empty string", L + textW(G.fXsB, "pattern") + 12, G.piecesY + 15, { fill: T.ink2 });
    for (const p of G.pieces) {
      rect(p.x, p.y, p.w, 22, { stroke: T.ink2 });
      text(p.tok.src, p.x + p.w / 2, p.y + 16, { font: G.mSmB, align: "center" });
      text(p.words, p.x + p.w / 2, p.y + 36, { fill: T.ink2, align: "center" });
    }
    alpha(1);
  }

  /* the value */
  text(A.name, L, G.nameY + 11, { font: G.mXsB, fill: T.ink2 });
  for (let i = 0; i < n; i += 1) if (i % G.every === 0) text(String(i), cx(i) + cw / 2, G.idxY + 10, { font: G.mXs, fill: T.ink3, align: "center" });
  const chosenStep = kind === "slice" ? 2 : 3;
  const used = k >= chosenStep ? Rr.chosen : [];
  const inUsed = (i) => used.some((c) => i >= c.start && i < c.end);
  const tint = kind === "slice" ? T.highlight : T.matched;
  for (let i = 0; i < n; i += 1) {
    const on = inUsed(i);
    if (on) { alpha(fadeOf(chosenStep)); rect(cx(i) + 1, G.valY, cw - 2, G.cellH, { fill: tint }); alpha(1); }
    rect(cx(i) + 1, G.valY, cw - 2, G.cellH, { stroke: T.grid });
    text(val[i] === " " ? "␣" : val[i], cx(i) + cw / 2, G.valY + G.cellH * 0.68, { font: G.fCell, fill: on && fadeOf(chosenStep) > 0.5 ? T.surface : T.ink1, align: "center" });
  }
  if (kind === "slice" && k >= 1) {
    alpha(fadeOf(1));
    const sx = cx(Math.min(E.off, n));
    ctx.strokeStyle = T.highlight; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(sx, G.valY - 5); ctx.lineTo(sx, G.valY + G.cellH + 5); ctx.stroke();
    alpha(1);
  }

  /* step 2: the matches, a bracket each; step 3 marks the one used */
  if (G.head && k >= 2) {
    alpha(fadeOf(2));
    G.head.forEach((s, j) => text(s, L, G.headY + j * SH + 12, { fill: T.ink2 }));
    const isUsed = (m) => k >= 3 && Rr.chosen.some((c) => c.start === m.start && c.end === m.end);
    for (const row of G.rows) {
      if (row.gap) { text(`… ${row.gap} more`, L, row.y + 14, { fill: T.ink3 }); continue; }
      row.ms.forEach((m, j) => {
        const on = isUsed(m), by = row.y + 12;
        const stroke = on ? T.highlight : T.ink2, lw = on ? 2.5 : 1.5;
        if (m.end === m.start) {
          ctx.strokeStyle = stroke; ctx.lineWidth = lw;
          ctx.beginPath(); ctx.moveTo(cx(m.start), by - 8); ctx.lineTo(cx(m.start), by); ctx.stroke();
        } else bracket(cx(m.start) + 2, cx(m.end) - 2, by, stroke, lw);
        if (kind === "replace" && j > 0) return;
        const label = labelOf(m, on);
        placeLabel(label, m, by, on);
      });
    }
    if (G.where) {
      bracket(cx(G.where.start) + 2, cx(G.where.end) - 2, G.whereY + 12, T.ink3, 1.5, [4, 3]);
      const say = `here, but ${E.op} only tries ${WHAT[kind][1]}`;
      const x = cx(G.where.end) + 8;
      if (x + textW(G.fXs, say) <= R) text(say, x, G.whereY + 16, { fill: T.ink2 });
      else text(say, cx(G.where.start) - 8, G.whereY + 16, { fill: T.ink2, align: "right" });
    }
    alpha(1);
  }

  /* the last step: the kept characters move down into the result, a replacement fades in */
  if (k >= N) {
    const p = k === N && anim ? ease(Math.min(1, t / SLIDE)) : 1;
    text("RESULT", L, G.resLabelY + 11, { font: G.mXsB, fill: T.ink2 });
    const moves = [];
    let at = 0;
    if (kind === "slice") for (let i = Rr.start; i < Rr.end; i += 1) moves.push({ ch: val[i], from: i, to: at++ });
    else if (kind === "none") for (let i = 0; i < n; i += 1) moves.push({ ch: val[i], from: i, to: at++ });
    else {
      for (const pc of Rr.pieces) {
        if (pc.keep) for (let j = 0; j < pc.s.length; j += 1) moves.push({ ch: pc.s[j], from: pc.from + j, to: at++ });
        else if (pc.rep) for (const ch of pc.rep) moves.push({ ch, to: at++, rep: true });
      }
    }
    for (const m of moves) {
      if (m.rep) {
        alpha(p);
        rect(cx(m.to) + 1, G.resY, cw - 2, G.cellH, { fill: T.replacement });
        text(m.ch === " " ? "␣" : m.ch, cx(m.to) + cw / 2, G.resY + G.cellH * 0.68, { font: G.fCell, fill: T.surface, align: "center" });
        alpha(1);
        continue;
      }
      const x = cx(m.from) + (cx(m.to) - cx(m.from)) * p, y = G.valY + (G.resY - G.valY) * p;
      rect(x + 1, y, cw - 2, G.cellH, { fill: T.surface, stroke: T.grid });
      text(m.ch === " " ? "␣" : m.ch, x + cw / 2, y + G.cellH * 0.68, { font: G.fCell, align: "center" });
    }
    alpha(p);
    if (!moves.length) text("(empty)", L, G.resY + G.cellH * 0.68, { font: G.fCell, fill: T.ink3 });
    G.note.forEach((s, j) => text(s, L, G.noteY + j * SH + 12, { fill: T.ink2 }));
    G.point.forEach((s, j) => text(s, L, G.pointY + j * LH + 15, { font: G.fSm }));
    alpha(1);
  }

  function bracket(x0, x1, y, stroke, lw, dash = null) {
    ctx.setLineDash(dash ?? []); ctx.strokeStyle = stroke; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x0, y - 7); ctx.lineTo(x0, y); ctx.lineTo(x1, y); ctx.lineTo(x1, y - 7); ctx.stroke();
    ctx.setLineDash([]);
  }
  /* the matched text, and for the match used a tag saying why: the arrow
     points back at the bracket, whichever side the label lands on */
  function labelOf(m, on) {
    if (kind === "replace") return on ? { s: "", tag: E.op === "//" ? "replaced" : "the first: replaced" } : null;
    const s = m.end === m.start ? "the empty one" : val.slice(m.start, m.end);
    if (!on) return { s, tag: "" };
    return { s, tag: matchesOf(S).length > 1 ? OP_INFO[E.op].which : "the only match" };
  }
  function onRight({ s, tag }) { return [s, tag && `← ${tag}`].filter(Boolean).join("  "); }
  function onLeft({ s, tag }) { return [tag && `${tag} →`, s].filter(Boolean).join("  "); }
  /* beside the bracket on its open side; if it will not fit there, the other side */
  function placeLabel(label, m, by, on) {
    if (!label) return;
    const font = on ? G.mXsB : G.mXs, fill = on ? T.ink1 : T.ink2;
    const rs = onRight(label), ls = onLeft(label), rw = textW(font, rs), lw0 = textW(font, ls);
    const right = cx(m.end) + 8, left = cx(m.start) - 8;
    const preferLeft = kind === "suffix";
    if (preferLeft ? left - lw0 >= L : right + rw > R && left - lw0 >= L) text(ls, left, by + 4, { font, fill, align: "right" });
    else if (right + rw <= R) text(rs, right, by + 4, { font, fill });
    else {
      const label2 = rs, lw = rw;
      /* neither side has room: over the middle of the bracket, on a patch of background */
      const mx = Math.max(L + lw / 2, Math.min(R - lw / 2, (cx(m.start) + cx(m.end)) / 2));
      rect(mx - lw / 2 - 4, by - 9, lw + 8, 14, { fill: T.surface });
      text(label2, mx, by + 3, { font, fill, align: "center" });
    }
  }
}
