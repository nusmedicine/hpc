/* floats — slot 2, "Floating Point in Binary: Representation and Rounding".
 * SHIPPED 2026-12-22 (drafted the same day), for notebook 01 (Foundations · Digital Data), its section
 * on floating point: sign, exponent and mantissa; the 32- and 64-bit layouts;
 * 3.14, which the notebook converts by linking out to baseconvert.com.
 *
 * Designed in `_lab/floats-mock.html`; six calls, every one the
 * recommendation except where review overruled it:
 *   1. both pages in one widget: the bits alone are a converter, and the gaps
 *      alone have no bits to point at when they say "23 steps per power of two";
 *   2. the bits are clickable: flipping the last fraction bit of 3.14 moves it
 *      by 2.4 × 10⁻⁷, the gap of the Gaps page met first on the Bits page;
 *   3. float64 was a readout only (64 cells do not fit one projected row);
 *      round 1 of review asked for "32 and 64", so float64 is a width of its
 *      own, laid out as two rows of 32;
 *   4. NO GENOME. The mock put chromosome 1 on the Gaps page; Kenneth's review
 *      of slot 1 ("too specific … it can be generic and not refer to genome",
 *      2026-12-22) took the chromosomes off the integers widget, and the same
 *      reasoning holds here, so the page takes any whole number;
 *   5. three new roles, --c-sign / --c-exponent / --c-fraction: cluster
 *      colours mean groups nobody assigned, and these are the most assigned
 *      groups there are;
 *   6. the title. The mock's "Precision Runs Out" was turned down in review
 *      as cutesy (2026-12-22); it now names both pages plainly and pairs with
 *      "Integers in Binary: …".
 * Round 1 also added the close-up under the staircase ("for gaps, can do zoom
 * in"): the whole numbers near the chosen one, and which of them float32 can
 * store.
 *
 * THE NUMBER IS THE STATE OF RECORD, not the bits. One text parameter holds
 * what was typed; a click on a bit writes the shortest decimal that reads back
 * as the flipped pattern, so the URL, the field and the figure agree and a
 * shared link reopens on the same bits. Two parameters (a number and a
 * pattern) would disagree the moment either moved. Switching width keeps the
 * number and stores it again.
 *
 * No animation and no `shown`: both pages are pure functions of their controls.
 */
import { defineWidget, sci, sup } from "../core/index.js";
import {
  FORMATS, roundTo, patternOf, valueOf, flipBit, fieldsOf, gapOf, shortestOf,
  exact, roundingError, parseTyped, gap32, gap64, closeUp, EXACT_LIMIT_32,
} from "./model.js";

const DEFAULT_NUMBER = "3.14";
const fmtInt = (v) => v.toLocaleString("en-US").replace("-", "−");
const minus = (s) => s.replace(/^-/, "−");
/** hex in groups of four digits, so sixteen of them can wrap inside a tile */
const hex = (p, w) => p.toString(16).toUpperCase().padStart(w / 4, "0").match(/.{4}/g).join(" ");
/** the whole number the Gaps slider stands for: it moves in powers of two */
const wholeOf = (size) => Math.round(2 ** size);
/** a small quantity, legible: plain while it has few digits, else × 10ⁿ */
const small = (v) => {
  if (v === 0) return "0";
  const a = Math.abs(v), s = v < 0 ? "−" : "";
  if (a >= 1 && a < 1e9 && Number.isInteger(a)) return s + fmtInt(a);
  if (a >= 0.001 && a < 1e9 && Number(a.toPrecision(3)) === a) return s + String(a);
  return s + sci(a, 2);
};
/** a long exact decimal cut to fit, with the cut shown */
const clip = (s, n = 30) => (s.length > n ? s.slice(0, n) + "…" : s);

/* The figure's geometry, one place for everything that draws or is hit (5.8). */
const ROW = { top: 46, h: 44, between: 10, gap: 12, maxCell: 30, pad: 20 };
const H_BITS = 300, H_BITS_64 = H_BITS + ROW.h + ROW.between, H_GAPS = 470;
const STAIRS = { T: 26, B: 262 };        // the staircase plot, top and bottom
const CLOSE = { title: 340, line: 400 }; // the close-up under it

/** Which field a bit belongs to at width w. */
function fieldOf(bit, w) {
  const F = FORMATS[w];
  return bit === w - 1 ? "sign" : bit >= F.frac ? "exponent" : "fraction";
}

/**
 * Where each cell sits, most significant first. float32 is one row with a
 * gap between fields; float64 is two rows of 32, with no gaps so the columns
 * line up, and the colours alone mark the fields.
 */
function cells(w, width) {
  const two = w === 64, gaps = two ? 0 : 2 * ROW.gap;
  const cw = Math.max(12, Math.min(ROW.maxCell, Math.floor((width - 2 * ROW.pad - 2 * ROW.gap) / 32)));
  const x0 = Math.round((width - (32 * cw + gaps)) / 2);
  return Array.from({ length: w }, (_, i) => {
    const bit = w - 1 - i, row = Math.floor(i / 32), col = i % 32;
    const x = x0 + col * cw + (two ? 0 : (col >= 1 ? ROW.gap : 0) + (col >= 9 ? ROW.gap : 0));
    return { bit, x, y: ROW.top + row * (ROW.h + ROW.between), w: cw, h: ROW.h };
  });
}

defineWidget({
  slug: "floats",
  title: "Floating Point in Binary: Representation and Rounding",
  subtitle:
    "A floating-point number is stored as a sign, an exponent and a fraction. The fraction has a "
    + "fixed number of bits, so each power of two holds the same number of values and the gap "
    + "between them doubles from one power of two to the next. A number that falls between two "
    + "values is rounded to the nearer one.",
  layout: "side",
  status: "shipped",
  height: (values) => (values.page === "gaps" ? H_GAPS : values.width === "64" ? H_BITS_64 : H_BITS),

  params: {
    page: {
      type: "segmented", label: "Page", role: "page",
      options: [{ value: "bits", label: "Bits" }, { value: "gaps", label: "Gaps" }],
      default: "bits",
    },

    bitsSec: { type: "section", label: "The number", when: { param: "page", equals: "bits" } },
    width: {
      type: "segmented", label: "Width",
      options: [{ value: "32", label: "float32" }, { value: "64", label: "float64" }],
      default: "32",
      detail: "float32 uses 32 bits and float64 uses 64; most scientific software works in float64",
      when: { param: "page", equals: "bits" },
    },
    number: {
      type: "text", label: "Number", default: DEFAULT_NUMBER, maxLength: 40,
      parse: (t) => parseTyped(t, DEFAULT_NUMBER),
      check: (t) => (parseTyped(t, null) === null ? "type a decimal number, such as 0.1, -2.5 or 1e-7" : null),
      detail: "type a number and press Enter, or click any bit in the figure to flip it",
      when: { param: "page", equals: "bits" },
    },

    gapsSec: { type: "section", label: "A whole number", when: { param: "page", equals: "gaps" } },
    size: {
      type: "float", label: "Whole number", min: 0, max: 31, step: 0.01, default: 27.9,
      format: (v) => fmtInt(wholeOf(v)),
      detail: "the slider moves in powers of two, from 1 to about 2 billion",
      when: { param: "page", equals: "gaps" },
    },
    f64: {
      type: "segmented", label: "Compare with", display: true,
      options: [{ value: "no", label: "float32 only" }, { value: "yes", label: "float64 too" }],
      default: "no",
      when: { param: "page", equals: "gaps" },
    },
  },

  legend: ({ params }) => (params.page === "gaps"
    ? [
      { token: "group-a", label: "float32: the gap between neighbouring values, and the values in the close-up", mark: "line" },
      ...(params.f64 === "yes" ? [{ token: "group-b", label: "float64: the gap between neighbouring values", mark: "line" }] : []),
      { token: "extreme", label: "A gap of 1: above it, whole numbers are rounded", mark: "line" },
      { token: "highlight", label: "The number chosen", mark: "dot" },
    ]
    : [
      { token: "sign", label: "Sign, 1 bit", mark: "bar" },
      { token: "exponent", label: `Exponent, ${FORMATS[params.width].exp} bits, stored with ${FORMATS[params.width].bias} added`, mark: "bar" },
      { token: "fraction", label: `Fraction (mantissa), ${FORMATS[params.width].frac} bits, after an implied leading 1`, mark: "bar" },
    ]),

  compute: ({ params }) => {
    const typed = params.number, x = Number(typed), w = Number(params.width);
    const p = patternOf(x, w), f = valueOf(p, w);
    const n = wholeOf(params.size);
    return { typed, x, w, p, f, F: fieldsOf(p, w), n, n32: Math.fround(n), close: closeUp(n) };
  },

  /* core probes the table once at load, before the first compute, to check
     it: with no state yet there is nothing to flip */
  regions: ({ w, params, state }) => (params.page === "gaps" || !state ? [] : cells(state.w, w).map((c) => ({
    ...c,
    label: `bit ${c.bit}, ${fieldOf(c.bit, state.w)}`,
    set: { number: shortestOf(valueOf(flipBit(state.p, c.bit), state.w), state.w) },
  }))),

  draw: (args) => (args.params.page === "gaps" ? drawGaps(args) : drawBits(args)),

  readout: ({ params, state }) => {
    if (params.page === "gaps") {
      const { n, n32 } = state, off = n32 - n;
      const g = gap32(n32), k = Math.floor(Math.log2(n));
      return [
        { label: "The number", value: fmtInt(n), note: `between 2${sup(k)} and 2${sup(k + 1)}` },
        { label: "Stored as float32", value: fmtInt(n32), note: off ? `off by ${off > 0 ? "+" : "−"}${fmtInt(Math.abs(off))}` : "exact" },
        { label: "float32 gap here", value: small(g), note: g > 1 ? "whole numbers between are rounded" : "every whole number fits" },
        { label: "float64 gap here", value: small(gap64(n)), note: "exact for every whole number below 2⁵³" },
      ];
    }
    const { typed, x, w, p, f, F } = state, other = w === 32 ? 64 : 32;
    const finite = F.kind !== "nan" && F.kind !== "inf";
    const e = finite ? roundingError(f, typed) : null;
    const fo = roundTo(x, other);
    const eo = Number.isFinite(fo) ? roundingError(fo, typed) : null;
    const err = (v) => (v === null ? "—" : v === 0 ? "0" : small(v));
    return [
      { label: "Stored bits", value: hex(p, w), note: `the ${w} bits in hexadecimal, four to a digit` },
      { label: "Rounding error", value: err(e), note: e === 0 ? "stored exactly" : "stored minus typed" },
      { label: "Gap to the next value", value: finite ? small(gapOf(f, w)) : "—", note: "one step in the last fraction bit" },
      { label: `Rounding error in float${other}`, value: err(eo), note: eo === 0 ? "stored exactly" : `the same number in ${other} bits` },
    ];
  },
});

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base;
  ctx.fillText(s, x, y);
}

/** Text with a halo of the surface colour, for a label that sits on a line. */
function haloed(ctx, colors, s, x, y, opts) {
  ctx.font = `${opts.weight ?? ""} ${colors[opts.size ?? "fsSm"]} ${colors.font}`.trim();
  ctx.textAlign = opts.align ?? "left"; ctx.textBaseline = opts.base ?? "alphabetic";
  ctx.strokeStyle = colors.surface; ctx.lineWidth = 4; ctx.lineJoin = "round";
  ctx.strokeText(s, x, y);
  label(ctx, colors, s, x, y, opts);
}

/* --- the bits ------------------------------------------------------------- */

function drawBits({ ctx, colors, w: width, state }) {
  const { w, p, F, f, x } = state, FM = FORMATS[w];
  const cs = cells(w, width);
  const col = { sign: colors.sign, exponent: colors.exponent, fraction: colors.fraction };

  for (const c of cs) {
    const on = Number((p >> BigInt(c.bit)) & 1n), fill = col[fieldOf(c.bit, w)];
    ctx.fillStyle = fill; ctx.globalAlpha = on ? 1 : 0.14;
    ctx.fillRect(c.x + 1, c.y, c.w - 2, c.h);
    ctx.globalAlpha = 1;
    label(ctx, colors, String(on), c.x + c.w / 2, c.y + c.h / 2,
      { size: "fsMd", mono: true, weight: "600", fill: on ? colors.surface : colors.ink3, align: "center", base: "middle" });
  }
  const at = (bit) => cs[w - 1 - bit];
  const over = (a, b, text) => {
    const l = at(a).x, r = at(b).x + at(b).w;
    label(ctx, colors, text, (l + r) / 2, at(a).y - 10, { size: "fsXs", fill: colors.ink2, align: "center" });
  };
  over(w - 1, w - 1, "sign");
  over(w - 2, FM.frac, `exponent, ${FM.exp} bits`);
  /* in two rows the fraction starts on the first and fills the second */
  over(FM.frac - 1, w === 64 ? 32 : 0, w === 64 ? `fraction, ${FM.frac} bits, continued below` : `fraction, ${FM.frac} bits`);

  /* the decoding, one line per field, a bar of the field's colour beside the
     text: the text stays in ink and the mark carries the identity */
  const L = cs[0].x, y0 = cs[w - 1].y + ROW.h + 40, dy = 30;
  const sigText = minus(exact(F.significand));
  const special = F.kind === "nan" || F.kind === "inf";
  const top = (1 << FM.exp) - 1;
  const fracBits = F.frac.toString(2).padStart(FM.frac, "0");
  const lines = [
    [colors.sign, `sign      ${F.sign}  →  ${F.sign ? "negative" : "positive"}`],
    [colors.exponent, special
      ? `exponent  ${F.exp.toString(2).padStart(FM.exp, "0")} = ${top}  →  reserved for infinity and not-a-number`
      : `exponent  ${F.exp.toString(2).padStart(FM.exp, "0")} = ${F.exp}  →  2${sup(F.pow)}`
        + (F.exp === 0 ? "  (the smallest: no implied 1)" : `  (${F.exp} − ${FM.bias})`)],
    [colors.fraction, special
      ? `fraction  ${F.frac ? "not zero  →  not a number" : "zero  →  infinity"}`
      : `fraction  ${F.lead}.${clip(fracBits, 23)} in binary = ${clip(sigText, 26)}`],
  ];
  const valueLine = F.kind === "nan" ? "value     NaN, not a number"
    : F.kind === "inf" ? `value     ${F.sign ? "−" : "+"}infinity`
      : `value     ${F.sign ? "−" : "+"}${clip(sigText, 26)} × 2${sup(F.pow)}  =  ${minus(clip(exact(f), 34))}`;

  /* one size for all four lines, the largest that fits the width */
  const longest = Math.max(...lines.map(([, s]) => s.length), valueLine.length);
  ctx.font = `${colors.fsMd} ${colors.mono}`;
  const size = ctx.measureText("0".repeat(longest)).width + 14 <= width - L - 8 ? "fsMd" : "fsXs";
  lines.forEach(([c, s], k) => {
    ctx.fillStyle = c; ctx.fillRect(L, y0 + k * dy - 12, 4, 16);
    label(ctx, colors, s, L + 14, y0 + k * dy, { size, mono: true });
  });
  label(ctx, colors, valueLine, L + 14, y0 + 3 * dy + 8, { size, mono: true, weight: "600" });

  const note = Number.isNaN(x) || f === x || (Number.isNaN(f) && Number.isNaN(x))
    ? "every bit pattern is a number; click a bit to flip it"
    : `the number typed falls between two float${w} values, so the nearer one is stored`;
  label(ctx, colors, note, L, y0 + 3 * dy + 42, { size: "fsXs", fill: colors.ink3 });
}

/* --- the gaps ------------------------------------------------------------- */

function drawGaps({ ctx, colors, w, params, state }) {
  const both = params.f64 === "yes";
  const L = 84, R = w - 24, { T, B } = STAIRS;
  const xLo = 0, xHi = 31, yHi = 8, yLo = both ? -52 : -24;
  const sx = (lg) => L + ((lg - xLo) / (xHi - xLo)) * (R - L);
  const sy = (lg) => T + ((yHi - lg) / (yHi - yLo)) * (B - T);
  const pow2 = (g) => (g >= 0 && g < 20 ? fmtInt(2 ** g) : `2${sup(g)}`);

  const yStep = both ? 8 : 4;
  for (let g = Math.ceil(yLo / yStep) * yStep; g <= yHi; g += yStep) {
    ctx.strokeStyle = colors.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(L, Math.round(sy(g)) + 0.5); ctx.lineTo(R, Math.round(sy(g)) + 0.5); ctx.stroke();
    label(ctx, colors, pow2(g), L - 8, sy(g), { size: "fsXs", mono: true, fill: colors.ink3, align: "right", base: "middle" });
  }
  for (let q = 0; q <= 30; q += 6) {
    label(ctx, colors, q < 20 ? fmtInt(2 ** q) : `2${sup(q)}`, sx(q), B + 16, { size: "fsXs", mono: true, fill: colors.ink3, align: "center" });
  }
  label(ctx, colors, "the number (each step right doubles it)", (L + R) / 2, B + 38, { fill: colors.ink2, align: "center" });
  ctx.save(); ctx.translate(18, (T + B) / 2); ctx.rotate(-Math.PI / 2);
  label(ctx, colors, "gap to the next value", 0, 0, { fill: colors.ink2, align: "center" });
  ctx.restore();

  /* a gap of 1, and the number where float32 reaches it */
  ctx.strokeStyle = colors.extreme; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(L, sy(0)); ctx.lineTo(R, sy(0)); ctx.stroke();
  label(ctx, colors, "gap of 1", L + 6, sy(0) - 6, { size: "fsXs", fill: colors.extreme });
  const xl = sx(Math.log2(EXACT_LIMIT_32));
  ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = colors.ink3; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(xl, T); ctx.lineTo(xl, B); ctx.stroke(); ctx.restore();
  /* at the foot of its line: the top is where the chosen point's label rides */
  label(ctx, colors, "2²⁴ = 16,777,216", xl - 6, B - 8, { size: "fsXs", fill: colors.ink2, align: "right" });

  /* one flat step per power of two: each holds the same 2^23 (or 2^52)
     values, so the gap is constant across it and doubles at the next */
  const stairs = (fracBits, col, width) => {
    ctx.strokeStyle = col; ctx.lineWidth = width; ctx.lineJoin = "miter";
    ctx.beginPath();
    for (let q = xLo; q < xHi; q++) {
      const g = q - fracBits;
      if (q === xLo) ctx.moveTo(sx(q), sy(g)); else ctx.lineTo(sx(q), sy(g));
      ctx.lineTo(sx(q + 1), sy(g));
    }
    ctx.stroke();
  };
  if (both) stairs(52, colors.groupB, 2);
  stairs(23, colors.groupA, 3);

  const { n, n32 } = state, g = gap32(n32);
  const px = sx(Math.log2(n)), py = sy(Math.log2(g));
  ctx.fillStyle = colors.highlight; ctx.strokeStyle = colors.surface; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, 7, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  const right = px < (L + R) / 2;
  haloed(ctx, colors, `${fmtInt(n)}: gap ${small(g)}`, px + (right ? 12 : -12), py - 12,
    { size: "fsXs", weight: "600", align: right ? "left" : "right" });

  drawCloseUp({ ctx, colors, L, R, state });
}

/* The close-up: the whole numbers near the chosen one on a line, with the
   float32 values among them. Above 2^24 most whole numbers have no float32
   of their own, and the chosen one is carried to the nearest that exists. */
function drawCloseUp({ ctx, colors, L, R, state }) {
  const { n, n32, close } = state, { lo, hi, gap, floats, wholes } = close;
  const y = CLOSE.line;
  const sx = (v) => L + ((v - lo) / (hi - lo)) * (R - L);

  label(ctx, colors, `Close up: the whole numbers from ${fmtInt(lo)} to ${fmtInt(hi)}`, L, CLOSE.title, { weight: "600", fill: colors.ink2 });

  ctx.strokeStyle = colors.axis; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(L, y + 0.5); ctx.lineTo(R, y + 0.5); ctx.stroke();
  if (wholes) {
    ctx.strokeStyle = colors.ink3; ctx.lineWidth = 1;
    for (const v of wholes) {
      const xv = Math.round(sx(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(xv, y - 7); ctx.lineTo(xv, y); ctx.stroke();
    }
  }
  if (floats) {
    ctx.fillStyle = colors.groupA;
    for (const v of floats) { ctx.beginPath(); ctx.arc(sx(v), y, 3.5, 0, 2 * Math.PI); ctx.fill(); }
  } else {
    /* closer together than the line can draw apart: a band, not dots */
    ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = colors.groupA;
    ctx.fillRect(L, y - 3, R - L, 6); ctx.restore();
  }
  label(ctx, colors, fmtInt(lo), L, y + 18, { size: "fsXs", mono: true, fill: colors.ink3 });
  label(ctx, colors, fmtInt(hi), R, y + 18, { size: "fsXs", mono: true, fill: colors.ink3, align: "right" });

  /* the number chosen, above the line, and where it is stored */
  const xn = sx(n), xs = sx(n32);
  if (n32 !== n) {
    ctx.strokeStyle = colors.highlight; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(xn, y - 22); ctx.quadraticCurveTo((xn + xs) / 2, y - 34, xs, y - 8); ctx.stroke();
    ctx.strokeStyle = colors.highlight; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(xs, y, 6, 0, 2 * Math.PI); ctx.stroke();
  }
  ctx.fillStyle = colors.highlight; ctx.strokeStyle = colors.surface; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(xn, y - 14); ctx.lineTo(xn - 6, y - 24); ctx.lineTo(xn + 6, y - 24); ctx.closePath(); ctx.fill(); ctx.stroke();
  haloed(ctx, colors, fmtInt(n), xn, y - 30, { size: "fsXs", weight: "600", align: "center" });

  const caption = gap > 1
    ? `float32 values are ${fmtInt(gap)} apart here, so ${fmtInt(gap - 1)} of every ${fmtInt(gap)} whole numbers cannot be stored and are rounded to the nearest value`
    : gap === 1 ? "float32 values are 1 apart here: every whole number is stored, and nothing between them"
      : `float32 values are ${small(gap)} apart here, so every whole number is stored exactly`;
  label(ctx, colors, caption, L, y + 46, { size: "fsXs", fill: colors.ink2 });
}
