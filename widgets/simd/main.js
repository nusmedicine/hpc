/* simd — slot 5, "SIMD: One Instruction, Many Values".
 * DRAFT 2026-12-22, for notebook 02-3 (CPU · Data Parallelism): vector
 * registers, the table of SIMD extensions by register width, and summing an
 * array one element at a time against four at once, in pseudocode.
 *
 * Two misconceptions, a page each:
 *   Lanes: SIMD is a fixed speed-up. How many values one instruction handles
 *     is the register's width over the size of a value, and the instruction
 *     count only heads for n ÷ lanes on a long array: the lanes must be added
 *     together at the end, and a short last row is done one at a time.
 *   Same answer?: vectorising cannot change the result. Each lane keeps its
 *     own partial sum, so float additions are grouped differently and round
 *     differently. Usually closer to the true total here, but different.
 *
 * Designed in `_lab/simd-mock.html`; eleven calls, every one the
 * recommendation (catalogue § Slot 5):
 *   1. the array wrapped into rows as wide as the register, a column per
 *      lane, both methods side by side on one clock (the pipelining race);
 *   2. instructions counted, not time (summing is mostly memory-bound);
 *   3. a vector add counts as one instruction, its load folded in;
 *   4. the lanes added lane by lane, L − 1 adds, as the pseudocode does;
 *   5. the leftovers shown, which the pseudocode forgets;
 *   6. 128, 256, 512 bits; 8-, 16-, 32-bit integers, 32- and 64-bit floats;
 *   7. page 2's arrays: one big value then 1s, and 0.1 repeated;
 *   8. the true total is that of the values as stored;
 *   9. integer overflow in a lane left out (values 1 to 9);
 *  10. no new colour roles;
 *  11. the title.
 * The mock's one weakness, a lane too narrow to show 16,777,216, is met by
 * writing vectorSum out in full under its boxes wherever the line fits.
 *
 * compute() runs both sums to the end (model.js); the animation is a clock,
 * `anim.c` instructions run on each side, revealing the precomputed steps.
 * Every position comes from layout(), which height() shares with draw().
 */
import { defineWidget } from "../core/index.js";
import { WIDTHS, TYPES, lanes, SAME, scalarSteps, simdSteps, exactSum, simdCount, arrayFor } from "./model.js";

const PACE_MS = 600;   // one instruction at Normal
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "an instruction every 0.6 seconds", x: 1 },
  fast: { label: "Fast", detail: "three times as fast", x: 3 },
};
const GH = 150;        // the tallest the array grid gets; rows shrink to fit
const ROW_MAX = 26;

defineWidget({
  slug: "simd",
  title: "SIMD: One Instruction, Many Values",
  subtitle:
    "A vector register holds several values side by side, and one SIMD instruction works on all of them "
    + "at once. How many fit is the register's width divided by the size of one value. Summing an array "
    + "this way keeps one partial sum in each lane; at the end the lanes are added together, and whatever "
    + "does not fill a row is added one at a time. With floats, adding in a different order can change the total.",
  layout: "side",
  status: "draft",
  height: (v) => layout(sizeOf(v), v.w ?? 760).H,

  params: {
    look: { type: "section", label: "What to look at" },
    page: {
      type: "segmented", label: "Page",
      options: [{ value: "lanes", label: "Lanes" }, { value: "same", label: "Same answer?" }],
      default: "lanes",
      detail: "lanes: how many values one instruction handles. Same answer?: whether the total changes",
    },
    width: {
      type: "segmented", label: "Register",
      options: WIDTHS.map((w) => ({ value: String(w), label: `${w} bits` })),
      default: "256",
      detail: "128 bits is SSE and NEON, 256 is AVX, 512 is AVX-512",
    },
    type: {
      type: "select", label: "Values",
      options: Object.entries(TYPES).map(([value, t]) => ({ value, label: t.label })),
      default: "i32",
      when: { param: "page", equals: "lanes" },
    },
    ftype: {
      type: "segmented", label: "Values",
      options: [{ value: "f32", label: "32-bit floats" }, { value: "f64", label: "64-bit floats" }],
      default: "f32",
      detail: "a 64-bit float keeps about 16 significant digits, a 32-bit float about 7",
      when: { param: "page", equals: "same" },
    },
    n: {
      type: "int", label: "Array length", min: 1, max: 48, default: 20,
      detail: "whole numbers from 1 to 9",
      when: { param: "page", equals: "lanes" },
    },
    arr: {
      type: "segmented", label: "Array",
      options: Object.entries(SAME).map(([value, a]) => ({ value, label: a.label, detail: a.detail })),
      default: "big",
      detail: "16,777,216 then 1s, or 0.1 forty times",
      when: { param: "page", equals: "same" },
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: instructions already run */
    shown: { type: "int", min: 0, max: 64, default: 0, hidden: true },
  },

  legend: [
    { token: "highlight", label: "The instruction just run", mark: "line" },
    { token: "data", label: "Values already added", mark: "bar" },
  ],

  compute: ({ params }) => {
    const { type, L, n } = sizeOf(params);
    const values = arrayFor(params.page, n, params.arr, type);
    const sc = scalarSteps(values, type), sd = simdSteps(values, L, type);
    return { type, width: Number(params.width), L, n, values, sc, sd, end: Math.max(sc.length, sd.length), exact: exactSum(values, type) };
  },

  animation: {
    stepLabel: "Next instruction",
    stepTitle: "Run one instruction on each side",
    runLabel: "Run",
    runTitle: "Run both sums to the end",

    init: ({ params, state, fromScratch }) => {
      const c = fromScratch ? 0 : Math.min(state.end, Math.max(0, Number(params.shown) || 0));
      return { c, rest: 0, done: c >= state.end };
    },

    advance: (anim, { dt, params, state }) => {
      dt *= SPEEDS[params.speed]?.x ?? 1;
      if (anim.rest > 0) { anim.rest -= dt; return true; }
      if (anim.c >= state.end) { anim.done = true; return false; }
      anim.c += 1;
      if (anim.c >= state.end) { anim.done = true; return false; }
      if (anim.mode === "step") return false;
      anim.rest = PACE_MS;
      return true;
    },
  },

  draw: (args) => drawFigure(args),

  readout: ({ params, state, anim }) => {
    const { type, width, L, n, sc, sd, exact } = state, c = anim ? anim.c : 0;
    if (params.page === "lanes") {
      const rows = n < L ? 0 : Math.floor(n / L);
      return [
        { label: "Lanes", value: String(L), note: `${width} bits ÷ ${TYPES[type].bits} bits a value` },
        { label: "One at a time", value: `${sc.length} adds`, note: "one for each value" },
        { label: "SIMD", value: `${sd.length} instructions`, note: rows ? `${rows} vector add${rows > 1 ? "s" : ""}, ${L - 1} to add the lanes, ${n % L} left over` : `the array does not fill one row of ${L}, so all one at a time` },
        { label: "Fewer instructions", value: `${(sc.length / sd.length).toFixed(2)}×`, note: `heads for ${L}× as the array grows: at 1,000 values, ${(1000 / simdCount(1000, L)).toFixed(1)}×` },
      ];
    }
    const done = c >= state.end, a = sc.at(-1).sum, b = sd.at(-1).sum;
    const err = (x) => (x === exact ? "exactly right" : `off by ${small(Math.abs(x - exact))}`);
    return [
      { label: "One at a time", value: done ? grouped(fmt(type, a)) : "…", note: done ? err(a) : "run it to the end" },
      { label: "SIMD", value: done ? grouped(fmt(type, b)) : "…", note: done ? err(b) : "run it to the end" },
      { label: "True total", value: grouped(fmt("f64", exact)), note: params.arr === "tenths" ? "of the values as stored: a stored 0.1 is slightly more than 0.1" : "of the values as stored" },
      { label: "Same answer?", value: done ? (a === b ? "yes" : "no") : "…", note: !done ? "" : a === b ? `${TYPES[type].label} hold every partial sum here exactly` : "the lanes grouped the additions differently, and each add rounds" },
    ];
  },
});

/* --- sizes and layout: shared by height() and draw() --------------------------
   FUNCTION DECLARATIONS, not consts: defineWidget paints before the module
   body below it has run, and a const helper is still in its dead zone then. */

function sizeOf(params) {
  const type = params.page === "lanes" ? params.type : params.ftype;
  const n = params.page === "lanes" ? Number(params.n) : SAME[params.arr].n;
  return { type, n, L: lanes(Number(params.width), type) };
}

/* side by side, or stacked under 600 px where two panels would leave a lane
   too thin to hold a digit */
function layout({ n, L }, w) {
  const narrow = w < 600, R = Math.ceil(n / L), rowH = Math.min(ROW_MAX, GH / R), gridH = R * rowH;
  const gap = 24, pw = narrow ? w - 24 : (w - 24 - gap) / 2, top = 92;
  /* inside a panel: title and instruction line, the grid, then (SIMD only)
     vectorSum and its line written out, then the sum */
  const gridY = 40, vecY = gridY + gridH + 18, sumYSimd = vecY + 26 + 30, panelSimd = sumYSimd + 30 + 16;
  const sumYScalar = narrow ? gridY + gridH + 18 : sumYSimd, panelScalar = narrow ? sumYScalar + 30 + 16 : panelSimd;
  const panels = narrow
    ? [{ x: 12, y: top, sumY: sumYScalar }, { x: 12, y: top + panelScalar, sumY: sumYSimd }]
    : [{ x: 12, y: top, sumY: sumYScalar }, { x: 12 + pw + gap, y: top, sumY: sumYSimd }];
  const H = narrow ? top + panelScalar + panelSimd : top + panelSimd;
  return { narrow, rowH, gridH, pw, gridY, vecY, panels, H };
}

/* a number as the type holds it: float32 to 9 significant digits, float64 to 17 */
function fmt(type, x) {
  if (!TYPES[type].float) return String(x);
  return String(Number(x.toPrecision(type === "f32" ? 9 : 17)));
}
/* digits in threes with thin spaces, for the readout: 3.999 999 999 999 999 6
   is easier to read than seventeen digits in a row, and unlike them it can
   wrap where a tile is narrower than the number (it overflowed at 526 px) */
function grouped(s) {
  const [whole, frac] = s.split(".");
  const w = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+$)/g, "\u2009") : whole;
  return frac ? `${w}.${frac.replace(/(\d{3})(?=\d)/g, "$1\u2009")}` : w;
}
/* two significant figures, written out: a student reads 0.00000006, not 5.96e-8 */
function small(d) { return (d >= 1 ? String(Number(d.toPrecision(2))) : d.toFixed(Math.ceil(-Math.log10(d)) + 1)); }

/* --- drawing -------------------------------------------------------------------- */

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
/* a number squeezed into `room` px: shorter forms in turn, or nothing */
function fit(ctx, colors, type, x, room) {
  ctx.font = `600 ${colors.fsXs} ${colors.mono}`;
  const tries = [fmt(type, x), String(Number(x.toPrecision(5))), x.toExponential(1).replace("e+", "e")];
  return tries.find((s) => ctx.measureText(s).width <= room - 4) ?? "";
}
function cell(ctx, x, y, w, h, fill, stroke, lw = 1) {
  ctx.fillStyle = fill; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(x + 1 + lw / 2, y + 1 + lw / 2, w - 2 - lw, h - 2 - lw);
}
function wash(ctx, x, y, w, h, col, a) {
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); ctx.restore();
}
/* which array cells the SIMD sum has taken in after k instructions */
function takenSIMD(steps, k, i, L) {
  return steps.slice(0, k).some((s) => (s.kind === "vector" && Math.floor(i / L) === s.row) || (s.kind === "tail" && s.i === i));
}

function drawFigure({ ctx, colors, w, state, anim }) {
  const { type, width, L, n, values, sc, sd } = state, c = anim ? anim.c : 0, G = layout(state, w);
  const hi = colors.highlight;

  /* the register */
  label(ctx, colors, `One ${width}-bit register: ${L} lanes of ${TYPES[type].bits} bits`, 12, 18, { weight: "600" });
  const lw = (w - 24) / L;
  for (let k = 0; k < L; k++) {
    cell(ctx, 12 + k * lw, 28, lw, 30, k % 2 ? colors.surface3 : colors.surface2, colors.axis);
    if (lw > 34) label(ctx, colors, `lane ${k}`, 12 + k * lw + lw / 2, 43, { size: "fsXs", fill: colors.ink3, align: "center", base: "middle" });
  }
  label(ctx, colors, `${TYPES[type].bits} bits`, 12 + (L > 4 ? 0 : lw / 2), 72, { size: "fsXs", fill: colors.ink3, align: L > 4 ? "left" : "center" });

  const cw = G.pw / L;
  [{ steps: sc, name: "One at a time" }, { steps: sd, name: "SIMD" }].forEach((P, side) => {
    const { x: px, y: py, sumY } = G.panels[side];
    const k = Math.min(c, P.steps.length), cur = c >= 1 && c <= P.steps.length ? P.steps[c - 1] : null;
    const last = k ? P.steps[k - 1] : null, done = c >= P.steps.length;
    label(ctx, colors, P.name, px, py + 12, { weight: "600" });
    label(ctx, colors, done ? `done in ${P.steps.length} instructions` : `${k} of ${P.steps.length} instructions`, px + G.pw, py + 12,
      { size: "fsXs", weight: done ? "600" : "", fill: done ? colors.ink1 : colors.ink3, align: "right" });
    /* the instruction just run, in the pseudocode's words */
    const vectorised = P.steps.some((t) => t.kind === "vector");
    const say = !cur ? (c === 0 ? "sum = 0" : "return sum")
      : cur.kind === "scalar" ? `sum = sum + array[${cur.i}]`
      : cur.kind === "vector" ? `vectorSum = vectorSum + array[${cur.row * L}..${cur.row * L + L - 1}]`
      : cur.kind === "reduce" ? `sum = sum + vectorSum[${cur.lane}]`
      : `sum = sum + array[${cur.i}]   (${vectorised ? "left over" : "no full row"})`;
    label(ctx, colors, say, px, py + 30, { size: "fsXs", mono: true, weight: "600", fill: cur ? hi : colors.ink3 });

    /* the array, wrapped so a column is a lane */
    const gy = py + G.gridY;
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / L), x = px + (i % L) * cw, y = gy + r * G.rowH;
      const taken = side === 0 ? i < k : takenSIMD(P.steps, k, i, L);
      const active = cur && (side === 0 ? cur.i === i : cur.kind === "vector" ? r === cur.row : cur.kind === "tail" && cur.i === i);
      cell(ctx, x, y, cw, G.rowH, colors.surface2, active ? hi : colors.grid, active ? 2 : 1);
      if (taken) wash(ctx, x, y, cw, G.rowH, colors.data, 0.28);
      const s = G.rowH >= 13 ? fit(ctx, colors, type, values[i], cw) : "";
      if (s) label(ctx, colors, s, x + cw / 2, y + G.rowH / 2 + 0.5, { size: "fsXs", mono: true, fill: taken ? colors.ink1 : colors.ink2, align: "center", base: "middle" });
    }

    /* vectorSum, under the columns it sums, then written out in full where
       it fits: a 44 px lane cannot show 16,777,216, and that lane is the story */
    if (side === 1) {
      const ay = py + G.vecY, acc = last?.acc ?? Array(L).fill(0);
      const used = last?.kind === "reduce" ? last.lane : last?.kind === "tail" && vectorised ? L - 1 : -1;
      label(ctx, colors, "vectorSum", px, ay - 4, { size: "fsXs", fill: colors.ink3 });
      for (let j = 0; j < L; j++) {
        const x = px + j * cw, act = cur?.kind === "reduce" && (cur.lane === j || (cur.lane === 1 && j === 0)), gone = j <= used && !act;
        cell(ctx, x, ay, cw, 26, gone ? colors.surface : colors.surface3, act ? hi : colors.axis, act ? 2 : 1);
        const s = fit(ctx, colors, type, acc[j], cw);
        if (s) label(ctx, colors, s, x + cw / 2, ay + 13.5, { size: "fsXs", mono: true, weight: "600", fill: gone ? colors.ink3 : colors.ink1, align: "center", base: "middle" });
      }
      const line = `= [${acc.map((a) => fmt(type, a)).join(", ")}]`;
      ctx.font = `${colors.fsXs} ${colors.mono}`;
      if (vectorised && ctx.measureText(line).width <= G.pw) label(ctx, colors, line, px, ay + 26 + 16, { size: "fsXs", mono: true, fill: colors.ink2 });
    }

    /* the sum */
    const sy = py + sumY, shown = side === 0 ? (last ? last.sum : 0) : last && last.kind !== "vector" ? last.sum : null;
    const lit = cur && cur.kind !== "vector";
    label(ctx, colors, "sum", px, sy + 15, { size: "fsXs", fill: colors.ink3, base: "middle" });
    const bx = px + 34, bw = Math.min(G.pw - 34, 200);
    cell(ctx, bx, sy, bw, 30, colors.surface3, lit ? hi : colors.axis, lit ? 2 : 1);
    label(ctx, colors, shown === null ? "not started" : fmt(type, shown), bx + 10, sy + 15.5,
      { mono: shown !== null, weight: "600", fill: shown === null ? colors.ink3 : colors.ink1, base: "middle" });
  });
}
