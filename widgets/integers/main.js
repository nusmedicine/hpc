/* integers — slot 1, "Integers in Binary: Signed, Unsigned and Overflow".
 * SHIPPED 2026-12-22 (drafted the same day), for notebook 01 (Foundations · Digital Data), its section
 * on binary integers: unsigned, then two's complement, with 4-bit figures.
 *
 * Designed in `_lab/integers-mock.html`; six calls, every one the
 * recommendation (catalogue § Slot 1):
 *   1. the wheel, not two number lines — wrapping is a circle, and on a line
 *      it reads as an exception rather than as how the arithmetic works;
 *   2. 4 bits (the notebook's figures) and 8 (a byte, the notebook's next unit);
 *   3. overflow on a page of its own, so the first page is one idea. It was
 *      a genome counter (chromosome lengths into a 32-bit int) until review:
 *      "too specific … it can be generic and not refer to genome" (Kenneth,
 *      2026-12-22), so it is now one amount added to a register of 8, 16 or
 *      32 bits;
 *   4. +1 moves the dot one step round the wheel instead of jumping, because
 *      the one step from 0111 to 1000 is the whole point;
 *   5. the two readings in --c-group-a / --c-group-b: two readings of one
 *      pattern, the nearest existing role to two arms of a comparison;
 *   6. the title, which names overflow because the notebook does not show it.
 *
 * The pattern is ONE integer parameter, set by core's bits control (chips most
 * significant first, faces 0 and 1, and the +1 / −1 / Invert presses under
 * them: `order`, `digits` and `ops`, added to core for this widget). The rail
 * is what you set; the stage shows what it means.
 *
 * The glide is the one piece of memory outside the parameters, and it holds
 * nothing the figure depends on at rest: `carry` remembers where the dot was
 * last drawn so a change can travel from there (book-statml's tensors widget
 * does the same). A URL opened cold draws the same settled figure.
 */
import { defineWidget, niceTicks } from "../core/index.js";
import {
  pattern, signedOf, terms, plusOne, minusOne, invert,
  STEPS, STEP_ADD, maxUnsigned, maxSigned, counters, firstWrong,
} from "./model.js";

const GLIDE_MS = 420, STEP_MS = 650, RUN_MS = 240;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const mod = (a, n) => ((a % n) + n) % n;
const fmtInt = (v) => v.toLocaleString("en-US").replace("-", "−");
const bin = (u, n) => u.toString(2).padStart(n, "0");
const hex = (u, n) => "0x" + u.toString(16).toUpperCase().padStart(n / 4, "0");
const WIDTHS = [8, 16, 32];
/** a tick label short enough for the axis: 2 bn, 40,000, 100 */
const compact = (v) => (Math.abs(v) >= 1e9 ? `${fmtInt(v / 1e9)} bn` : Math.abs(v) >= 1e6 ? `${fmtInt(v / 1e6)} m` : fmtInt(v));

/* The figure's geometry, one place for everything that draws (5.8). */
const H_BITS = 570, H_COUNTER = 410;
const ROW = { label: 150, top: 62, cell: 58, maxCell: 74 };
const WHEEL = { top: 214, R: 118 };

/* where the dot was last drawn, so a change can glide from there (header) */
let carry = null;

/** The two seams, in wheel positions: a reading jumps across each. */
const seams = (N) => [{ at: -0.5, who: "unsigned" }, { at: N / 2 - 0.5, who: "signed" }];

/** Which seams a glide from `a` to `b` (wheel positions, unwrapped) crosses. */
function crossed(a, b, N) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return seams(N).filter(({ at }) => {
    const m = Math.ceil((lo - at) / N);
    return at + m * N < hi;
  }).map((s) => s.who);
}

defineWidget({
  slug: "integers",
  title: "Integers in Binary: Signed, Unsigned and Overflow",
  subtitle:
    "Integers are stored in a fixed number of bits, each worth a power of two. Read as unsigned, "
    + "the bits count up from zero; read as two's complement, the most significant bit carries a "
    + "negative place value, which is how negative integers are represented. A result larger than "
    + "the bits can hold wraps around to the smallest value, which is called overflow.",
  layout: "side",
  status: "shipped",
  height: (values) => (values.page === "counter" ? H_COUNTER : H_BITS),

  params: {
    page: {
      type: "segmented", label: "Page", role: "page",
      options: [{ value: "bits", label: "Bits" }, { value: "counter", label: "Overflow" }],
      default: "bits",
    },

    bitsSec: { type: "section", label: "The pattern", when: { param: "page", equals: "bits" } },
    width: {
      type: "segmented", label: "Width",
      options: [{ value: "4", label: "4 bits" }, { value: "8", label: "8 bits, a byte" }],
      default: "4",
      when: { param: "page", equals: "bits" },
    },
    value: {
      type: "int", style: "bits", label: "Bits", min: 0, max: 255, default: 5,
      bitsFrom: "width", order: "msb", digits: true,
      bitLabels: Array.from({ length: 8 }, (_, j) => `bit ${j}, place value ${2 ** j}`),
      detail: "click a bit to flip it. Invert then +1 turns a number into its negative",
      ops: [
        { key: "minus", label: "−1", title: "Subtract one", apply: (v, n) => minusOne(v, n) },
        { key: "plus", label: "+1", title: "Add one", apply: (v, n) => plusOne(v, n) },
        { key: "invert", label: "Invert", title: "Flip every bit", apply: (v, n) => invert(v, n) },
      ],
      when: { param: "page", equals: "bits" },
    },

    countSec: { type: "section", label: "The register", when: { param: "page", equals: "counter" } },
    /* not `reg`: a link written into HTML text as `&reg=32` reads as "®=32" */
    nbits: {
      type: "segmented", label: "Width",
      options: WIDTHS.map((n) => ({ value: String(n), label: `${n} bits` })),
      default: "8",
      detail: "the number of bits the total is kept in. Most programming languages store an integer in 32 or 64",
      when: { param: "page", equals: "counter" },
    },
    /* authoring escape hatch, first render only: additions already made */
    shown: { type: "int", min: 0, max: STEPS, default: 0, hidden: true },
  },

  legend: ({ params }) => (params.page === "counter"
    ? [
      { token: "reference", label: "Exact total", mark: "line" },
      { token: "group-a", label: `Unsigned ${params.nbits}-bit register`, mark: "line" },
      { token: "group-b", label: `Signed ${params.nbits}-bit register`, mark: "line" },
      { token: "extreme", label: "A wrap: one step past the largest value lands on the smallest", mark: "line" },
    ]
    : [
      { token: "group-a", label: "Read as unsigned: every bit adds its place value", mark: "dot" },
      { token: "group-b", label: "Read as two's complement: the top bit subtracts its place value", mark: "dot" },
      { token: "highlight", label: "The pattern set", mark: "dot" },
      { token: "extreme", label: "Where a reading wraps from its largest value to its smallest", mark: "line" },
    ]),

  compute: ({ params }) => {
    const n = Number(params.width);
    return {
      n, N: 2 ** n,
      u: pattern(params.value, n),
      signed: signedOf(params.value, n),
      reg: Number(params.nbits),
      rows: counters(Number(params.nbits)),
    };
  },

  animation: {
    stepLabel: {
      param: "nbits",
      labels: Object.fromEntries(WIDTHS.map((n) => [String(n), `Add ${fmtInt(STEP_ADD[n])}`])),
      default: "Add",
    },
    stepTitle: {
      param: "nbits",
      labels: Object.fromEntries(WIDTHS.map((n) => [String(n), `Add ${fmtInt(STEP_ADD[n])} to the exact total and to both registers`])),
      default: "Add the amount once more",
    },
    runLabel: "Keep adding",
    runTitle: `Add it again and again, ${STEPS} times in all`,

    init: ({ params, state, fromScratch }) => {
      if (params.page === "counter") {
        const k = fromScratch ? 0 : Math.min(STEPS, Math.max(0, Number(params.shown) || 0));
        carry = { page: "counter" };
        return { page: "counter", k, p: 1, done: k >= STEPS };
      }
      /* the bits page has nothing to step: core hides Step and Play, and the
         only motion is the dot travelling to a new pattern */
      const anim = { page: "bits", n: state.n, u: state.u, pos: state.u, inert: true, done: true, glide: null };
      const prev = carry;
      if (prev && prev.page === "bits" && prev.n === state.n && prev.u !== state.u && !reducedMotion()) {
        /* the shorter way round, forward on a tie: +1 is always one step forward
           and −1 one step back, whichever seam lies between */
        let d = mod(state.u - prev.pos, state.N);
        if (d > state.N / 2) d -= state.N;
        anim.glide = { from: prev.pos, delta: d, t: 0 };
        anim.pos = prev.pos;
        anim.easing = true;
      }
      carry = anim;
      return anim;
    },

    advance: (anim, { dt }) => {
      if (anim.page === "bits") {
        const g = anim.glide;
        if (!g) return false;
        g.t = Math.min(1, g.t + dt / GLIDE_MS);
        anim.pos = g.from + g.delta * easeInOut(g.t);
        if (g.t >= 1) { anim.pos = anim.u; anim.glide = null; return false; }
        return true;
      }
      if (anim.p >= 1) {
        if (anim.k >= STEPS) { anim.done = true; return false; }
        anim.k += 1; anim.p = 0;
      }
      anim.p = Math.min(1, anim.p + dt / (anim.mode === "run" ? RUN_MS : STEP_MS));
      if (anim.p >= 1) {
        anim.done = anim.k >= STEPS;
        return anim.mode === "run" && !anim.done;
      }
      return true;
    },
  },

  draw: (args) => (args.params.page === "counter" ? drawCounter(args) : drawBits(args)),

  readout: ({ params, state, anim }) => {
    const { n, u, signed } = state;
    if (params.page !== "counter") {
      return [
        { label: "Binary", value: bin(u, n), note: `${n} bits` },
        { label: "Hexadecimal", value: hex(u, n), note: "each hex digit is four bits" },
        { label: "Unsigned", value: fmtInt(u), note: `range 0 to ${fmtInt(2 ** n - 1)}` },
        { label: "Two's complement", value: fmtInt(signed), note: `range ${fmtInt(-(2 ** (n - 1)))} to ${fmtInt(2 ** (n - 1) - 1)}` },
      ];
    }
    const k = addedSoFar(anim, params);
    const r = state.rows[k], reg = state.reg;
    const wrong = (key) => {
      const i = firstWrong(state.rows, key);
      if (i === null || i > k) return k ? "agrees with the exact total so far" : "nothing added yet";
      return `wrong since addition ${i}`;
    };
    return [
      { label: "Exact total", value: fmtInt(r.exact), note: `${k} of ${STEPS} additions of ${fmtInt(STEP_ADD[reg])}` },
      { label: `Unsigned ${reg}-bit register`, value: fmtInt(r.unsigned), note: `largest ${fmtInt(maxUnsigned(reg))}; ${wrong("unsigned")}` },
      { label: `Signed ${reg}-bit register`, value: fmtInt(r.signed), note: `largest ${fmtInt(maxSigned(reg))}; ${wrong("signed")}` },
    ];
  },
});

/** Additions fully made, at this frame. A declaration, not a const:
    defineWidget paints before the module body below it has run. */
function addedSoFar(anim, params) {
  if (anim) return anim.p >= 1 ? anim.k : anim.k - 1;
  return Math.min(STEPS, Number(params.shown) || 0);
}

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base;
  ctx.fillText(s, x, y);
}

/* --- the Bits page ------------------------------------------------------ */

function drawBits({ ctx, colors, w, state, anim }) {
  const { n, N, u, signed } = state;

  /* the bit row: two rows of place values over the cells, the sums beneath */
  const cell = Math.min(ROW.maxCell, Math.floor((w - ROW.label - 12) / n));
  const x0 = ROW.label, y0 = ROW.top, ch = ROW.cell;
  label(ctx, colors, "unsigned place value", x0 - 14, y0 - 32, { fill: colors.groupA, align: "right" });
  label(ctx, colors, "two's complement", x0 - 14, y0 - 10, { fill: colors.groupB, align: "right" });
  for (let i = 0; i < n; i++) {
    const k = n - 1 - i, bit = (u >> k) & 1, x = x0 + i * cell;
    label(ctx, colors, fmtInt(2 ** k), x + cell / 2, y0 - 32, { mono: true, fill: colors.groupA, align: "center" });
    label(ctx, colors, fmtInt(k === n - 1 ? -(2 ** k) : 2 ** k), x + cell / 2, y0 - 10,
      { mono: true, weight: k === n - 1 ? "600" : "", fill: colors.groupB, align: "center" });
    ctx.fillStyle = bit ? colors.ink1 : colors.surface2;
    ctx.fillRect(x + 2, y0, cell - 4, ch);
    ctx.strokeStyle = colors.axis; ctx.lineWidth = 1; ctx.strokeRect(x + 2.5, y0 + 0.5, cell - 5, ch - 1);
    label(ctx, colors, String(bit), x + cell / 2, y0 + ch / 2,
      { size: "fsFig", mono: true, weight: "600", fill: bit ? colors.surface : colors.ink3, align: "center", base: "middle" });
  }
  label(ctx, colors, "sign bit", x0 + cell / 2, y0 + ch + 16, { size: "fsXs", fill: colors.ink3, align: "center" });

  const written = (reading) => {
    const t = terms(u, n, reading);
    if (!t.length) return "0";
    return t.map((v, i) => (i === 0 ? fmtInt(v) : v < 0 ? `− ${fmtInt(-v)}` : `+ ${fmtInt(v)}`)).join(" ");
  };
  const yS = y0 + ch + 46;
  label(ctx, colors, "unsigned", x0 - 14, yS, { fill: colors.groupA, align: "right" });
  label(ctx, colors, `${written("unsigned")} = ${fmtInt(u)}`, x0 + 2, yS, { size: "fsMd", mono: true });
  label(ctx, colors, "two's complement", x0 - 14, yS + 28, { fill: colors.groupB, align: "right" });
  label(ctx, colors, `${written("signed")} = ${fmtInt(signed)}`, x0 + 2, yS + 28, { size: "fsMd", mono: true });

  /* the wheel: every pattern of n bits round a circle, each read both ways */
  const R = WHEEL.R, cx = w / 2, cy = WHEEL.top + R + 58;
  const ang = (k) => -Math.PI / 2 + (2 * Math.PI * k) / N;
  const at = (k, r) => [cx + r * Math.cos(ang(k)), cy + r * Math.sin(ang(k))];
  ctx.strokeStyle = colors.grid; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
  const every = n === 4 ? 1 : 32;
  for (let k = 0; k < N; k++) {
    const [a, b] = at(k, R - 4), [c, d] = at(k, R + 4);
    ctx.strokeStyle = colors.axis; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    if (k % every) continue;
    const [ox, oy] = at(k, R + 20), [ix, iy] = at(k, R - 20);
    label(ctx, colors, fmtInt(k), ox, oy, { mono: true, fill: colors.groupA, align: "center", base: "middle" });
    label(ctx, colors, fmtInt(signedOf(k, n)), ix, iy, { mono: true, fill: colors.groupB, align: "center", base: "middle" });
    if (n === 4) {
      const [bx, by] = at(k, R + 44);
      label(ctx, colors, bin(k, n), bx, by, { size: "fsXs", mono: true, fill: colors.ink3, align: "center", base: "middle" });
    }
  }

  /* the seams; one the dot is crossing right now is drawn heavier, and only
     while it moves, so a cue never outlives its motion */
  const g = anim?.glide;
  const now = g ? crossed(g.from, g.from + g.delta, N) : [];
  for (const { at: k, who } of seams(N)) {
    const hot = now.includes(who);
    const [a, b] = at(k, R - 32), [c, d] = at(k, R + 10);
    ctx.strokeStyle = colors.extreme; ctx.lineWidth = hot ? 5 : 3;
    ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    const [lx, ly] = at(k, R - 62);
    label(ctx, colors, `${who} wraps`, lx, ly, { size: "fsXs", weight: hot ? "600" : "", fill: colors.extreme, align: "center", base: "middle" });
  }

  const pos = anim?.pos ?? u;
  const [px, py] = at(pos, R);
  ctx.fillStyle = colors.highlight; ctx.strokeStyle = colors.surface; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, 9, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  label(ctx, colors, bin(u, n), cx, cy - 12, { size: "fsLg", mono: true, weight: "600", align: "center", base: "middle" });
  label(ctx, colors, fmtInt(u), cx - 8, cy + 16, { mono: true, fill: colors.groupA, align: "right", base: "middle" });
  label(ctx, colors, "or", cx, cy + 16, { size: "fsXs", fill: colors.ink3, align: "center", base: "middle" });
  label(ctx, colors, fmtInt(signed), cx + 8, cy + 16, { mono: true, fill: colors.groupB, align: "left", base: "middle" });
}

/* --- the Overflow page ------------------------------------------------- */

function drawCounter({ ctx, colors, w, h, state, anim, params }) {
  const { rows, reg } = state, period = 2 ** reg;
  const L = 78, R = w - 24, T = 30, B = h - 48;
  const top = Math.max(rows.at(-1).exact, period) * 1.05, bot = -(period / 2) * 1.2;
  const sx = (i) => L + (i / STEPS) * (R - L);
  const sy = (v) => T + ((top - v) / (top - bot)) * (B - T);

  label(ctx, colors, "The total after each addition", L, T - 14, { weight: "600", fill: colors.ink2 });
  for (const v of niceTicks(bot, top, 5)) {
    ctx.strokeStyle = v === 0 ? colors.axis : colors.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(L, Math.round(sy(v)) + 0.5); ctx.lineTo(R, Math.round(sy(v)) + 0.5); ctx.stroke();
    label(ctx, colors, compact(v), L - 8, sy(v), { size: "fsXs", fill: colors.ink3, align: "right", base: "middle" });
  }
  /* the two limits, labelled at the left where every line is still low (at
     the right a second climb ran through them). The unsigned label sits above
     its line and the signed one below its own, so they never meet. */
  for (const [v, text, col, above] of [[maxUnsigned(reg), `unsigned max ${fmtInt(maxUnsigned(reg))}`, colors.groupA, true],
    [maxSigned(reg), `signed max ${fmtInt(maxSigned(reg))}`, colors.groupB, false]]) {
    ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(L, sy(v)); ctx.lineTo(R, sy(v)); ctx.stroke(); ctx.restore();
    label(ctx, colors, text, L + 6, sy(v) + (above ? -4 : 4), { size: "fsXs", fill: col, base: above ? "bottom" : "top" });
  }
  for (let i = 4; i <= STEPS; i += 4) label(ctx, colors, String(i), sx(i), B + 8, { size: "fsXs", mono: true, fill: colors.ink3, align: "center", base: "top" });
  label(ctx, colors, `additions of ${fmtInt(STEP_ADD[reg])}`, (L + R) / 2, B + 30, { fill: colors.ink2, align: "center" });

  /* how far each segment is drawn: full up to the last addition made,
     partway along the one being made now */
  const k = anim ? anim.k : addedSoFar(anim, params);
  const p = anim ? anim.p : 1;
  const span = (i) => (i < k - 1 || (i === k - 1 && p >= 1) ? 1 : i === k - 1 ? p : 0);

  /* the exact total, wide and faint underneath, so a register that agrees
     with it is seen to sit on it */
  ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = colors.reference; ctx.lineWidth = 8; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(sx(0), sy(0));
  for (let i = 0; i < k; i++) {
    const f = span(i), a = rows[i].exact, b = rows[i + 1].exact;
    ctx.lineTo(sx(i + f), sy(a + (b - a) * f));
  }
  ctx.stroke(); ctx.restore();

  /* a register follows the exact total until it reaches the top of its range,
     then lands on the bottom: drawn as a rise and a drop, never as a slope */
  const register = (lo, key, col) => {
    const hi = lo + period;
    ctx.save(); ctx.lineWidth = 2.5; ctx.lineJoin = "round";
    for (let i = 0; i < k; i++) {
      const f = span(i); if (f <= 0) break;
      const a = rows[i].exact, full = rows[i + 1].exact, b = a + (full - a) * f;
      const xAt = (e) => sx(i + (e - a) / (full - a));
      let e = a;
      while (e < b) {
        const r = lo + mod(e - lo, period);
        const next = Math.min(b, e + (hi - r));
        ctx.strokeStyle = col; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(xAt(e), sy(r)); ctx.lineTo(xAt(next), sy(r + (next - e))); ctx.stroke();
        if (next < b) {
          ctx.strokeStyle = colors.extreme; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(xAt(next), sy(hi)); ctx.lineTo(xAt(next), sy(lo)); ctx.stroke();
        }
        e = next;
      }
    }
    ctx.setLineDash([]);
    for (let i = 1; i <= k; i++) {
      if (span(i - 1) < 1) break;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx(i), sy(rows[i][key]), 3.5, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
  };
  register(0, "unsigned", colors.groupA);
  register(-(period / 2), "signed", colors.groupB);
}
