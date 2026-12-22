/* floats — the model. Pure, no DOM, no drawing; asserted in
   `_lab/floats-verify.mjs`.

   A float32 is reached through the same four bytes the machine uses
   (DataView), never by arithmetic on the exponent, so what the figure shows is
   what a float32 IS rather than our account of it. The exact decimal value of
   a float is computed with BigInt: every binary float is m × 2^p, which has a
   finite decimal expansion, and `toPrecision` caps at 100 digits and rounds. */

const dv = new DataView(new ArrayBuffer(8));

/** The 32 bits of x stored as a float32, as an unsigned integer. */
export function bitsOf(x) { dv.setFloat32(0, x); return dv.getUint32(0); }
/** The float32 a pattern of 32 bits stands for. */
export function floatOf(u) { dv.setUint32(0, u >>> 0); return dv.getFloat32(0); }
/** One bit flipped; bit 31 is the sign, written first. */
export const flip = (u, bit) => (u ^ (2 ** bit)) >>> 0;

/** The three fields, and what they say. */
export function fields(u) {
  const sign = u >>> 31, exp = (u >>> 23) & 255, frac = u & 0x7fffff;
  const kind = exp === 255 ? (frac ? "nan" : "inf") : exp === 0 ? (frac ? "subnormal" : "zero") : "normal";
  /* the smallest exponent drops the implied leading 1 and stays at 2^-126 */
  const lead = exp === 0 ? 0 : 1;
  const pow = exp === 0 ? -126 : exp - 127;
  return { sign, exp, frac, kind, lead, pow, significand: lead + frac / 2 ** 23 };
}

/* --- exact decimals -------------------------------------------------------- */

/** A finite double as an exact rational n / 10^k, n a BigInt. */
function rationalOfFloat(v) {
  dv.setFloat64(0, v);
  const hi = dv.getUint32(0), lo = dv.getUint32(4);
  const e = (hi >>> 20) & 2047;
  let m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  if (e) m |= 1n << 52n;
  const p = (e || 1) - 1075;
  const neg = hi >>> 31 ? -1n : 1n;
  if (p >= 0) return { n: neg * (m << BigInt(p)), k: 0 };
  /* m / 2^q = m × 5^q / 10^q */
  const q = -p;
  return { n: neg * m * 5n ** BigInt(q), k: q };
}

/** A decimal string ("3.14", "-1e-7", "16777217") as an exact rational, or null. */
function rationalOfText(s) {
  const t = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(s.trim());
  if (!t || (t[2] === "" && (t[3] ?? "") === "")) return null;
  const digits = (t[2] || "") + (t[3] || "");
  let k = (t[3] || "").length - Number(t[4] || 0);
  let n = BigInt(digits || "0");
  if (k < 0) { n *= 10n ** BigInt(-k); k = 0; }
  return { n: t[1] === "-" ? -n : n, k };
}

function toDecimal({ n, k }) {
  const neg = n < 0n, s = (neg ? -n : n).toString().padStart(k + 1, "0");
  const int = s.slice(0, s.length - k), frac = s.slice(s.length - k).replace(/0+$/, "");
  return (neg ? "-" : "") + int + (frac ? "." + frac : "");
}

/** The exact decimal value of a finite double (every float32 is one). */
export function exact(v) {
  if (!Number.isFinite(v)) return String(v);
  if (Object.is(v, -0)) return "-0";
  return toDecimal(rationalOfFloat(v));
}

/**
 * stored − typed, exactly, as a Number for display: the rounding the format
 * made. null when either side is not a finite number.
 */
export function roundingError(stored, typed) {
  const a = Number.isFinite(stored) ? rationalOfFloat(stored) : null;
  const b = rationalOfText(typed);
  if (!a || !b) return null;
  const k = Math.max(a.k, b.k);
  const d = a.n * 10n ** BigInt(k - a.k) - b.n * 10n ** BigInt(k - b.k);
  return Number(toDecimal({ n: d, k }));
}

/** The shortest decimal that reads back as this same float32. */
export function shortest(f) {
  if (Number.isNaN(f)) return "NaN";
  if (!Number.isFinite(f)) return f > 0 ? "Infinity" : "-Infinity";
  if (Object.is(f, -0)) return "-0";
  for (let p = 1; p <= 9; p++) {
    const s = String(Number(f.toPrecision(p)));
    if (Math.fround(Number(s)) === f) return s;
  }
  return String(f);
}

/* --- what is typed ---------------------------------------------------------- */

/** Canonical form of what was typed: digit-group commas and spaces dropped;
    anything that is not a number falls back to `fallback`. */
export function parseTyped(text, fallback) {
  const t = String(text).trim().replace(/[,\s_]/g, "").replace(/^\+/, "").replace(/^−/, "-");
  if (/^-?(Infinity|NaN)$/.test(t)) return t === "-NaN" ? "NaN" : t;
  return rationalOfText(t) ? t : fallback;
}

/* --- gaps ------------------------------------------------------------------- */

/** The distance from a finite float32 to the next one further from zero. */
export function gap32(f) {
  const e = (bitsOf(f) >>> 23) & 255;
  return 2 ** ((e || 1) - 150);
}

/** The same for a double. */
export function gap64(x) {
  dv.setFloat64(0, x);
  const e = (dv.getUint32(0) >>> 20) & 2047;
  return 2 ** ((e || 1) - 1075);
}

/** Above this, a float32 cannot hold every whole number: 2^24. */
export const EXACT_LIMIT_32 = 2 ** 24;

/* --- either width ------------------------------------------------------------ *
   The Bits page shows float32 or float64. Patterns are BigInts here so one
   code path covers both: 64 bits do not fit a JavaScript number. */

export const FORMATS = {
  32: { bits: 32, exp: 8, frac: 23, bias: 127 },
  64: { bits: 64, exp: 11, frac: 52, bias: 1023 },
};

/** x rounded to the width: float32 by fround, float64 is x itself. */
export const roundTo = (x, w) => (w === 32 ? Math.fround(x) : x);

/** The bits of x stored at width w, as a BigInt. */
export function patternOf(x, w) {
  if (w === 32) return BigInt(bitsOf(x));
  dv.setFloat64(0, x);
  return dv.getBigUint64(0);
}

/** The number a pattern of w bits stands for. */
export function valueOf(p, w) {
  if (w === 32) return floatOf(Number(p));
  dv.setBigUint64(0, BigInt.asUintN(64, p));
  return dv.getFloat64(0);
}

/** One bit flipped; the top bit is the sign. */
export const flipBit = (p, bit) => p ^ (1n << BigInt(bit));

/** The three fields of a pattern, and what they say. */
export function fieldsOf(p, w) {
  const F = FORMATS[w], top = (1 << F.exp) - 1;
  const sign = Number(p >> BigInt(w - 1)) & 1;
  const exp = Number((p >> BigInt(F.frac)) & BigInt(top));
  const frac = p & ((1n << BigInt(F.frac)) - 1n);
  const kind = exp === top ? (frac ? "nan" : "inf") : exp === 0 ? (frac ? "subnormal" : "zero") : "normal";
  const lead = exp === 0 ? 0 : 1;
  const pow = exp === 0 ? 1 - F.bias : exp - F.bias;
  /* exact in a double: at most 53 significant bits */
  return { sign, exp, frac, kind, lead, pow, significand: lead + Number(frac) / 2 ** F.frac };
}

/** The gap from a finite value of width w to the next one further from zero. */
export const gapOf = (f, w) => (w === 32 ? gap32(f) : gap64(f));

/** The shortest decimal that reads back as this same value at width w. */
export function shortestOf(f, w) {
  if (w === 32) return shortest(f);
  if (Object.is(f, -0)) return "-0";
  return String(f);   // JavaScript's own number-to-text is the shortest round trip
}

/* --- the close-up on the Gaps page ------------------------------------------ */

/** Most marks the close-up draws as separate ticks; past it they are a band. */
export const MAX_TICKS = 72;

/**
 * A window of whole numbers around n, wide enough to hold at least 16 of them
 * and at least 8 float32 gaps, with the whole numbers in it and the float32
 * values in it, each listed only while there are few enough to draw apart.
 */
export function closeUp(n) {
  const gap = gap32(Math.fround(n));
  const span = Math.max(16, 8 * gap);
  const lo = Math.max(0, Math.floor(n - span / 2)), hi = lo + span;
  let floats = null;
  if (span / gap32(Math.fround(lo || 1)) <= MAX_TICKS) {
    floats = [];
    let v = Math.fround(lo);
    if (v < lo) v = floatOf(bitsOf(v) + 1);
    while (v <= hi) { floats.push(v); v = floatOf(bitsOf(v) + 1); }
  }
  const wholes = span <= MAX_TICKS * 2 ? Array.from({ length: span + 1 }, (_, k) => lo + k) : null;
  return { lo, hi, gap, floats, wholes };
}
