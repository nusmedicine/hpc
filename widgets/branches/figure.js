/* branches/figure.js — the figure of widget 17: the loop's code, a strip with
 * one column per time round the loop (the condition, then each predictor's
 * guess, right or wrong), the cycles each predictor has cost so far, and in the
 * One view what the predictor remembers and the instructions a guess fetched.
 *
 * Every position comes from layout(), which the widget's height() shares with
 * draw(), so the canvas is exactly as tall as what it holds. layout() needs
 * only the parameters: what the data turned out to be never moves anything.
 *
 * The animation is a counter (`anim.k` branches shown) and a clock (`anim.t`)
 * that fades the newest column in and, in the One view, moves the predictor's
 * memory from the state it guessed from to the state it learned.
 */
import { readTokens } from "../core/index.js";
import { PATTERNS, PREDICTORS, PREDICTOR_ORDER, DEPTHS, WORK, penaltyOf, lostOf, wrongOf, idxOf } from "./model.js";

export const STEP = 600;      // ms per branch for Next branch
export const RUN_STEP = 140;  // ms per branch for Run: 32 branches in under five seconds
const FADE = 220;             // ms for a column to appear
export const durOf = (anim) => (anim?.mode === "run" ? RUN_STEP : STEP);

const LH = 19;                // a line of code or of prose
const RH = 24;                // a row of the strip
const COUNTER = ["strongly N", "weakly N", "weakly T", "strongly T"];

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
const TN = (b) => (b ? "T" : "N");

export function codeOf(v) {
  const p = PATTERNS[v.pat], x = p.data ? "data[i]" : "i";
  return [`for (int i = 0; i < ${v.n}; ++i) {`, `    if (${p.cond})`, `        sum += ${x};`, "    else", `        sum -= ${x};`, "}"];
}

/* ---- what to notice, once the loop has run to the end ---- */
export function noticeOf(v, A) {
  const r = (key) => (A ? wrongOf(A.rows[key]) : 64);
  const pen = penaltyOf(+v.depth);
  if (v.show === "one") {
    if (v.pred === "none") return `Every branch waited ${pen} cycles, so ${A ? lostOf("none", A.rows.none, +v.depth) : 999} cycles were lost: the most any predictor can lose.`;
    return `${PREDICTORS[v.pred].label} guessed wrong ${r(v.pred)} times in ${v.n}, and each wrong guess cost ${pen} cycles. ${oneMore(v)}`;
  }
  switch (v.pat) {
    case "half": return `One change, half way. Last outcome and the two-bit counter are wrong only where the condition turns false; Always not taken is wrong for the whole first half (${r("static")}). The counter per pattern takes longer to learn (${r("history")} wrong) because it has four counters to fill.`;
    case "alt": return `Changing every time is not the same as unpredictable. Last outcome and the two-bit counter are wrong on every branch, but the counter per pattern learns that T comes after N and N after T, and is wrong only ${r("history")} times.`;
    case "third": return `Always not taken is wrong on every T (${r("static")}). Last outcome is wrong twice in every three (${r("last")}); the two-bit counter, which one surprise does not turn round, once (${r("counter")}). The counter per pattern learns the whole cycle (${r("history")}).`;
    case "random": return `No pattern to learn: every predictor that guesses is wrong about half the time (${PREDICTOR_ORDER.slice(1).map(r).join(", ")} of ${v.n}), however much it remembers. Sorting the same data first changes that.`;
    case "sorted": return `The same values, sorted: the condition is N until the data reaches 128 and T after it, a single change, so every predictor that learns is wrong only around it (${["last", "counter", "history"].map(r).join(", ")}).`;
  }
  return "";
}
function oneMore(v) {
  switch (v.pred) {
    case "static": return "It never learns, so it is wrong every time the condition is true.";
    case "last": return "It is wrong once at every change, and twice when a single outcome breaks a run.";
    case "counter": return "One surprise moves it only one step, so a single odd outcome does not turn its guess round.";
    case "history": return "Its first few wrong guesses are its four counters learning; after that it is wrong only where the pattern itself breaks.";
  }
  return "";
}

/* ---- layout: every y, from the parameters alone ---- */
export function layout(v, w, T = readTokens()) {
  const L = 12, R = w - 12;
  const G = { L, R, w };
  G.fCode = `${T.fsSm} ${T.mono}`;
  G.fXs = `${T.fsXs} ${T.font}`; G.fXsB = `600 ${G.fXs}`; G.mXs = `${T.fsXs} ${T.mono}`;
  G.fSm = `${T.fsSm} ${T.font}`;
  const one = v.show === "one", data = !!PATTERNS[v.pat].data;
  G.one = one; G.data = data;

  /* the code, and beside it (below it when narrow) what this branch did */
  const code = codeOf(v);
  G.codeY = 12;
  G.codeW = Math.max(...code.map((s) => textW(G.fCode, s))) + 20;
  const memW = one ? memWidth(v, G) : 0;
  G.side = R - (L + G.codeW) >= Math.max(240, memW);
  G.sx = G.side ? L + G.codeW + 10 : L;
  let sy = G.side ? G.codeY : G.codeY + code.length * LH + 10;
  G.statusY = sy;
  sy += 2 * LH + 6;
  if (one) { G.memY = sy; sy += memHeight(v); }
  const codeBottom = G.codeY + code.length * LH;
  let y = Math.max(codeBottom, sy) + 14;

  /* the strip */
  G.narrow = w < 600;
  G.labelW = one ? 76 : G.narrow ? 112 : 132;
  G.countW = G.narrow ? 0 : 124;
  G.cw = Math.max(3, Math.min(26, Math.floor((R - L - G.labelW - G.countW) / v.n)));
  G.x0 = L + G.labelW;
  G.letters = G.cw >= 14;
  G.tickY = y; y += 16;
  if (data) { G.dataY = y; G.dataH = 36; y += G.dataH + 8; }
  G.condY = y; y += RH + 10;
  G.rows = (one ? [v.pred] : PREDICTOR_ORDER).map((key) => {
    const row = { key, y };
    y += RH + (G.narrow ? 20 : 6);
    return row;
  });
  y += 6;

  /* One: the instructions fetched behind this branch */
  if (one) {
    G.flightY = y;
    G.flightLead = (s) => wrap(G.fXs, s, R - L);
    /* room for the longest thing it can say */
    G.flightLines = G.flightLead(`Guessed T and kept fetching. It was N, so the ${penaltyOf(+v.depth)} instructions behind it are thrown away and fetching starts again.`).length;
    G.flightBoxY = y + 20 + G.flightLines * 15 + 4;
    y = G.flightBoxY + 34;
  }

  /* the cycles */
  G.costHead = wrap(G.fXs, costHead(v), R - L);
  G.costY = y; y += G.costHead.length * 15 + 8;
  G.barW = Math.max(60, R - G.x0 - 120);
  G.bars = (one ? [v.pred] : PREDICTOR_ORDER).map((key) => { const b = { key, y }; y += 19; return b; });

  /* what to notice: room for it reserved, its numbers as wide as they can be */
  y += 10;
  G.noticeY = y;
  y += wrap(G.fSm, noticeOf(v, null), R - L).length * LH;
  G.H = Math.ceil(y + 12);
  return G;
}

function costHead(v) {
  const pen = penaltyOf(+v.depth);
  const per = v.show === "all" ? "wrong guess, or per wait" : v.pred === "none" ? "wait" : "wrong guess";
  return `Cycles so far: ${WORK} of work each time round the loop, plus ${pen} lost per ${per} (${DEPTHS[v.depth].label}).`;
}
function memWidth(v, G) {
  if (v.pred === "counter") return 4 * 66;
  if (v.pred === "history") return 34 + 4 * 66;
  return textW(G.fXs, "Nothing: the guess is always N.") + 20;
}
function memHeight(v) {
  return 20 + (v.pred === "history" ? 18 + 4 * 25 : 26);
}

/* ---- drawing ---- */
export function drawFigure({ ctx, colors: T, w, params: v, state: A, anim }) {
  const G = layout(v, w, T);
  const k = anim ? anim.k : 0, cur = k - 1;
  const dur = durOf(anim), t = anim ? anim.t : 0;
  const fade = Math.min(1, t / Math.min(FADE, dur));
  const learned = !anim || t >= dur / 2;     // the One view's memory: before the guess, then after
  const p = PATTERNS[v.pat], { L, R } = G, pen = penaltyOf(+v.depth);

  const text = (s, x, y, { font = G.fXs, fill = T.ink1, align = "left" } = {}) => {
    ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = "alphabetic"; ctx.fillText(s, x, y);
  };
  const rect = (x, y, rw, rh, { fill = null, stroke = null, lw = 1, dash = null, r = 3 } = {}) => {
    ctx.beginPath(); ctx.roundRect(x, y, rw, rh, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.setLineDash(dash ?? []); ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); ctx.setLineDash([]); }
  };
  const alpha = (a) => { ctx.globalAlpha = a; };

  /* the code, the if line marked once the loop has started */
  codeOf(v).forEach((s, j) => {
    const y = G.codeY + j * LH;
    if (j === 1 && k > 0) rect(L - 4, y - 1, G.codeW - 8, LH, { fill: T.surface3 });
    text(s, L, y + 14, { font: G.fCode, fill: j === 1 ? T.ink1 : T.ink2 });
  });

  /* what this branch did */
  if (k > 0) {
    const taken = A.outs[cur];
    text(`i = ${cur}`, G.sx, G.statusY + 14, { font: `600 ${G.fCode}` });
    if (p.data) text(`data[${cur}] = ${A.data[cur]}`, G.sx + textW(`600 ${G.fCode}`, `i = ${cur}`) + 24, G.statusY + 14, { font: G.fCode, fill: T.ink2 });
    text(`${p.cond} is ${taken ? "true: taken" : "false: not taken"}`, G.sx, G.statusY + 14 + LH, { font: G.fCode });
  } else {
    text("Press Next branch, or Run.", G.sx, G.statusY + 14, { font: G.fSm, fill: T.ink2 });
  }
  if (G.one) drawMemory();

  /* the strip: index ticks */
  const step = v.n > 40 ? 8 : 4;
  text("i", L, G.tickY + 10, { font: G.mXs, fill: T.ink3 });
  for (let i = 0; i < v.n; i += step) text(String(i), G.x0 + i * G.cw + G.cw / 2, G.tickY + 10, { font: G.mXs, fill: T.ink3, align: "center" });
  const cellW = Math.max(1, G.cw - 2);

  /* the data, as bars over the line at 128 */
  if (G.data) {
    const { dataY: y, dataH: bh } = G, at = y + bh - (128 / 255) * bh;
    text("data[i]", L, y + bh / 2 + 4, { font: G.mXs, fill: T.ink2 });
    for (let i = 0; i < v.n; i += 1) {
      const h = Math.max(1, (A.data[i] / 255) * bh);
      alpha(i < k ? (i === cur ? 0.35 + 0.65 * fade : 1) : 0.35);
      rect(G.x0 + i * G.cw, y + bh - h, cellW, h, { fill: A.data[i] >= 128 ? T.ink2 : T.ink3, r: 1 });
    }
    alpha(1);
    ctx.setLineDash([4, 3]); ctx.strokeStyle = T.reference; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(G.x0 - 4, at); ctx.lineTo(G.x0 + v.n * G.cw, at); ctx.stroke(); ctx.setLineDash([]);
    text("128", G.x0 + v.n * G.cw + 4, at + 4, { font: G.mXs, fill: T.reference });
  }

  /* the condition */
  text("condition", L, G.condY + RH / 2 + 4, { font: G.fXsB, fill: T.ink2 });
  for (let i = 0; i < v.n; i += 1) {
    const x = G.x0 + i * G.cw;
    if (i >= k) { rect(x, G.condY, cellW, RH, { stroke: T.grid }); continue; }
    alpha(i === cur ? fade : 1);
    const taken = A.outs[i];
    rect(x, G.condY, cellW, RH, taken ? { fill: T.ink2 } : { stroke: T.ink2, lw: 1.5 });
    if (G.letters) text(TN(taken), x + cellW / 2, G.condY + RH / 2 + 5, { font: `600 ${G.fCode}`, fill: taken ? T.surface : T.ink1, align: "center" });
    alpha(1);
  }

  /* a row per predictor */
  for (const row of G.rows) {
    const steps = A.rows[row.key], y = row.y;
    text(G.one ? "guess" : PREDICTORS[row.key].label, L, y + RH / 2 + 4, { font: G.fXsB });
    for (let i = 0; i < v.n; i += 1) {
      const x = G.x0 + i * G.cw;
      if (i >= k) { rect(x, y, cellW, RH, { stroke: T.grid }); continue; }
      alpha(i === cur ? fade : 1);
      const s = steps[i];
      if (s.guess === null) {
        rect(x, y, cellW, RH, { fill: T.surface3 });
        if (G.letters) text("·", x + cellW / 2, y + RH / 2 + 5, { font: G.fCode, fill: T.ink3, align: "center" });
      } else {
        rect(x, y, cellW, RH, { fill: s.right ? T.guessRight : T.guessWrong });
        if (G.letters) text(TN(s.guess), x + cellW / 2, y + RH / 2 + 5, { font: `600 ${G.fCode}`, fill: T.surface, align: "center" });
      }
      alpha(1);
    }
    const lost = lostOf(row.key, steps, +v.depth, k);
    const said = row.key === "none" ? `waited ${k}` : `wrong ${wrongOf(steps, k)} of ${k}`;
    if (G.narrow) {
      text(`${said}, ${lost} cycles lost`, G.x0, y + RH + 13, { font: G.mXs, fill: lost ? T.ink1 : T.ink3 });
    } else {
      const cx = G.x0 + v.n * G.cw + 10;
      text(said, cx, y + 10, { font: G.mXs });
      text(`${lost} cycles lost`, cx, y + 22, { font: G.mXs, fill: lost ? T.guessWrong : T.ink3 });
    }
  }

  /* One: the instructions fetched behind this branch */
  if (G.one) drawFlight();

  /* the cycles */
  G.costHead.forEach((s, j) => text(s, L, G.costY + 12 + j * 15, { fill: T.ink2 }));
  const maxC = v.n * (WORK + pen);
  for (const b of G.bars) {
    const work = k * WORK, lost = lostOf(b.key, A.rows[b.key], +v.depth, k);
    text(G.one ? "cycles" : PREDICTORS[b.key].label, L, b.y + 12);
    const ww = (work / maxC) * G.barW, lw = (lost / maxC) * G.barW;
    if (work) rect(G.x0, b.y + 2, ww, 13, { fill: T.ink3, r: 2 });
    if (lost) rect(G.x0 + ww, b.y + 2, lw, 13, { fill: T.guessWrong, r: 2 });
    text(`${work} + ${lost} = ${work + lost}`, G.x0 + ww + lw + 6, b.y + 13, { font: G.mXs });
  }

  /* what to notice */
  if (k >= v.n) wrap(G.fSm, noticeOf(v, A), R - L).forEach((s, j) => text(s, L, G.noticeY + 13 + j * LH, { font: G.fSm }));

  /* what the predictor remembers: the state it guessed from, then what it learned */
  function drawMemory() {
    const x = G.sx;
    let y = G.memY;
    const s = k > 0 ? A.rows[v.pred][cur] : null;
    const st = s ? (learned ? s.after : s.before) : null;
    text(s ? (learned ? "What it remembers now" : "What it guessed from") : "What it remembers", x, y + 12, { font: G.fXsB, fill: T.ink2 });
    y += 20;
    const counter = (cy, c, hi, label) => {
      const cw = 66, ox = x + (label ? 34 : 0);
      if (label) text(label, x, cy + 15, { font: G.mXs, fill: hi ? T.ink1 : T.ink3 });
      for (let j = 0; j < 4; j += 1) {
        const on = j === c;
        rect(ox + j * cw, cy, cw - 4, 22, on ? { fill: hi ? T.highlight : T.ink3 } : { stroke: T.grid });
        text(COUNTER[j], ox + j * cw + (cw - 4) / 2, cy + 15, { fill: on ? T.surface : T.ink3, align: "center" });
      }
    };
    switch (v.pred) {
      case "none": text("Nothing: it does not guess.", x, y + 15, { font: G.fSm, fill: T.ink2 }); break;
      case "static": text("Nothing: the guess is always N.", x, y + 15, { font: G.fSm, fill: T.ink2 }); break;
      case "last": {
        const was = st ? st.last : false;
        text("last time:", x, y + 15, { fill: T.ink2 });
        const bx = x + textW(G.fXs, "last time:") + 8;
        rect(bx, y, 26, 22, was ? { fill: T.highlight } : { stroke: T.highlight, lw: 1.5 });
        text(TN(was), bx + 13, y + 15, { font: `600 ${G.fCode}`, fill: was ? T.surface : T.ink1, align: "center" });
        text("the next guess is the same", bx + 38, y + 15, { fill: T.ink3 });
        break;
      }
      case "counter": counter(y, st ? st.c : 1, true, null); break;
      case "history": {
        /* the counter this guess came from stays marked through both halves,
           so its one step is what moves */
        const h = st ? st.h : [false, false], c = st ? st.c : [1, 1, 1, 1];
        const used = s ? idxOf(s.before.h) : idxOf(h);
        text(`last two: ${TN(h[0])}${TN(h[1])}`, x, y + 12, { font: G.mXs });
        y += 18;
        ["NN", "NT", "TN", "TT"].forEach((lab, j) => counter(y + j * 25, c[j], j === used, lab));
        break;
      }
    }
  }

  /* the instructions a guess fetched behind the branch, kept or thrown away */
  function drawFlight() {
    const y0 = G.flightY;
    text("Behind this branch", L, y0 + 12, { font: G.fXsB, fill: T.ink2 });
    if (k === 0) return;
    const s = A.rows[v.pred][cur], x = p.data ? "data[i]" : "i";
    const lead = s.guess === null
      ? `No guess: fetching waits ${pen} cycles until the branch is decided.`
      : s.right
        ? `Guessed ${TN(s.guess)} and kept fetching. It was ${TN(s.taken)}, so the ${pen} instructions behind it are kept.`
        : `Guessed ${TN(s.guess)} and kept fetching. It was ${TN(s.taken)}, so the ${pen} instructions behind it are thrown away and fetching starts again.`;
    G.flightLead(lead).forEach((line, j) => text(line, L, y0 + 30 + j * 15, { fill: T.ink1 }));
    const path = [s.guess ? `sum += ${x}` : `sum -= ${x}`, "++i", `i < ${v.n}`, "if"];
    const by = G.flightBoxY;
    const bw = pen <= 4 ? 96 : Math.max(8, Math.floor((R - L) / pen) - 4);
    alpha(fade);
    for (let j = 0; j < pen; j += 1) {
      const bx = L + j * (bw + 4);
      if (s.guess === null) {
        rect(bx, by, bw, 24, { stroke: T.ink3, dash: [3, 3] });
        if (bw > 40) text("wait", bx + bw / 2, by + 16, { fill: T.ink3, align: "center" });
        continue;
      }
      rect(bx, by, bw, 24, { fill: T.fetch });
      if (bw > 70) text(path[j % path.length], bx + bw / 2, by + 16, { font: G.mXs, fill: T.surface, align: "center" });
      if (!s.right) {
        ctx.strokeStyle = T.guessWrong; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(bx + 3, by + 3); ctx.lineTo(bx + bw - 3, by + 21); ctx.moveTo(bx + bw - 3, by + 3); ctx.lineTo(bx + 3, by + 21); ctx.stroke();
      }
    }
    alpha(1);
  }
}
