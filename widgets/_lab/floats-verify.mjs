#!/usr/bin/env node
/* The arithmetic widget 2 draws and prints, asserted with no browser.
   float32 is checked against Math.fround, the language's own rounding to it;
   exact decimals against Number() reading them back and against the
   notebook's and IEEE 754's published figures. A small seeded generator
   supplies random bit patterns. Run by `npm test` (scripts/verify.mjs). */
import {
  bitsOf, floatOf, flip, fields, exact, roundingError, shortest, parseTyped, gap32, gap64, EXACT_LIMIT_32,
  FORMATS, roundTo, patternOf, valueOf, flipBit, fieldsOf, gapOf, shortestOf, closeUp,
} from "../floats/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };

/* mulberry32, so the patterns are the same on every run */
let seed = 20261222;
const rand32 = () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
};

/* random patterns, every kind */
for (let i = 0; i < 3000; i++) {
  const u = rand32(), f = floatOf(u), F = fields(u);
  if (F.kind === "nan") { check(`0x${u.toString(16)}: NaN`, Number.isNaN(f)); continue; }
  check(`0x${u.toString(16)}: the pattern survives a round trip`, bitsOf(f) === u);
  check(`0x${u.toString(16)}: fround leaves a float32 alone`, Math.fround(f) === f);
  if (F.kind === "inf") { check(`0x${u.toString(16)}: infinity`, Math.abs(f) === Infinity); continue; }
  /* the decoding the figure prints is the value */
  check(`0x${u.toString(16)}: sign × significand × 2^pow is the value`,
    (F.sign ? -1 : 1) * F.significand * 2 ** F.pow === f);
  check(`0x${u.toString(16)}: exact decimal reads back as the value`, Number(exact(f)) === f);
  const s = shortest(f);
  check(`0x${u.toString(16)}: shortest reads back as the same float32`, Object.is(Math.fround(Number(s)), f));
  check(`0x${u.toString(16)}: the next pattern out is one gap further`,
    F.exp < 254 || F.frac < 0x7fffff ? Math.abs(floatOf(u + 1)) - Math.abs(f) === gap32(f) : true);
  check(`0x${u.toString(16)}: flipping a bit twice is no change`, flip(flip(u, i % 32), i % 32) === u);
  check(`0x${u.toString(16)}: the stored value of its own shortest text has zero error`,
    roundingError(f, exact(f)) === 0);
}

/* typed numbers: stored is fround, and the error is stored − typed */
for (let i = 0; i < 2000; i++) {
  const x = (rand32() / 2 ** 32 - 0.5) * 10 ** ((rand32() % 20) - 6);
  const t = String(x);
  check(`${t}: bitsOf rounds as fround does`, floatOf(bitsOf(x)) === Math.fround(x));
  const err = roundingError(Math.fround(x), t);
  /* within half a gap, plus the double's own error: the text becomes a double
     before it becomes a float32 (as Math.fround(Number(text)) does), so a tie
     in float32 can be decided by the double's last bit */
  check(`${t}: error within half a gap`, Math.abs(err) <= gap32(Math.fround(x)) / 2 + gap64(x));
  check(`${t}: the double's own error is far smaller`, Math.abs(roundingError(x, t)) <= gap64(x) / 2 * (1 + 1e-12));
}

/* the notebook's 3.14 and the classic figures */
check("3.14 is 0x4048F5C3", bitsOf(3.14) === 0x4048f5c3);
check("3.14 stores 3.1400001049041748046875", exact(Math.fround(3.14)) === "3.1400001049041748046875");
check("3.14: sign 0, exponent 128 → 2^1", fields(0x4048f5c3).sign === 0 && fields(0x4048f5c3).exp === 128 && fields(0x4048f5c3).pow === 1);
check("0.1 stores 0.100000001490116119384765625", exact(Math.fround(0.1)) === "0.100000001490116119384765625");
check("0.1: error is 1.490116119384765625e-9 exactly", roundingError(Math.fround(0.1), "0.1") === 1.490116119384765625e-9);
check("0.1 as a double stores 0.1000000000000000055511151231257827021181583404541015625",
  exact(0.1) === "0.1000000000000000055511151231257827021181583404541015625");
check("16,777,216 is exact", Math.fround(16777216) === 16777216 && roundingError(16777216, "16777216") === 0);
check("16,777,217 stores 16,777,216", Math.fround(16777217) === 16777216 && roundingError(Math.fround(16777217), "16777217") === -1);
check("the gap reaches 2 at 2^24", gap32(EXACT_LIMIT_32) === 2 && gap32(EXACT_LIMIT_32 - 1) === 1);
check("every whole number below 2^24 is exact", [1, 3, 1e6 + 1, 2 ** 24 - 1].every((n) => Math.fround(n) === n));
check("the gap at 1 is 2^-23", gap32(1) === 2 ** -23 && gap64(1) === 2 ** -52);
check("the gap doubles each power of two", [...Array(30)].every((_, p) => gap32(2 ** (p + 1)) === 2 * gap32(2 ** p)));
check("smallest subnormal", floatOf(1) === 2 ** -149 && fields(1).kind === "subnormal" && gap32(2 ** -149) === 2 ** -149);
check("largest float32", floatOf(0x7f7fffff) === 3.4028234663852886e38);
check("1e39 overflows float32 to infinity", Math.fround(1e39) === Infinity && fields(bitsOf(1e39)).kind === "inf");
check("-0 has the sign bit alone", bitsOf(-0) === 0x80000000 && exact(-0) === "-0" && shortest(-0) === "-0");
check("flipping 3.14's last fraction bit moves it one gap", floatOf(flip(0x4048f5c3, 0)) - Math.fround(3.14) === -gap32(3.14));
check("shortest of fround(3.14) is 3.14", shortest(Math.fround(3.14)) === "3.14");
check("shortest of fround(0.1) is 0.1", shortest(Math.fround(0.1)) === "0.1");

/* parsing what is typed */
for (const [t, want] of [["3.14", "3.14"], [" 16,777,217 ", "16777217"], ["+2", "2"], ["−2.5", "-2.5"], ["1e-7", "1e-7"],
  ["abc", "F"], ["", "F"], [".", "F"], ["Infinity", "Infinity"], ["-Infinity", "-Infinity"], ["NaN", "NaN"], ["-0", "-0"], [".5", ".5"]]) {
  check(`parse ${JSON.stringify(t)} → ${want}`, parseTyped(t, "F") === want);
}

/* either width: the generic path agrees with the 32-bit one, and float64 with
   the double JavaScript already holds */
for (let i = 0; i < 3000; i++) {
  const u = rand32(), f = floatOf(u);
  if (Number.isNaN(f)) continue;
  const p = patternOf(f, 32), F = fieldsOf(p, 32), G = fields(u);
  check(`w=32 0x${u.toString(16)}: generic pattern`, p === BigInt(u) && Object.is(valueOf(p, 32), f));
  check(`w=32 0x${u.toString(16)}: generic fields`, F.sign === G.sign && F.exp === G.exp && Number(F.frac) === G.frac && F.pow === G.pow && F.kind === G.kind);
  const hi = BigInt(rand32()), lo = BigInt(rand32()), q = (hi << 32n) | lo, d = valueOf(q, 64);
  if (Number.isNaN(d)) continue;
  const H = fieldsOf(q, 64);
  check(`w=64 ${q}: round trip`, patternOf(d, 64) === q);
  if (H.kind === "inf") { check(`w=64 ${q}: infinity`, Math.abs(d) === Infinity); continue; }
  check(`w=64 ${q}: sign × significand × 2^pow is the value`, (H.sign ? -1 : 1) * H.significand * 2 ** H.pow === d);
  check(`w=64 ${q}: shortest reads back`, Object.is(Number(shortestOf(d, 64)), d));
  check(`w=64 ${q}: exact reads back`, Number(exact(d)) === d);
  const b = Number(lo % 64n);
  check(`w=64 ${q}: flipping a bit twice`, flipBit(flipBit(q, b), b) === q);
}
check("3.14 in float64 is 0x40091EB851EB851F", patternOf(3.14, 64) === 0x40091eb851eb851fn);
check("3.14 in float64: exponent 1024 → 2^1", fieldsOf(patternOf(3.14, 64), 64).exp === 1024 && fieldsOf(patternOf(3.14, 64), 64).pow === 1);
check("float64 layout is 1 + 11 + 52", FORMATS[64].exp + FORMATS[64].frac + 1 === 64 && FORMATS[32].exp + FORMATS[32].frac + 1 === 32);
check("gapOf agrees", gapOf(1, 32) === 2 ** -23 && gapOf(1, 64) === 2 ** -52);
check("roundTo", roundTo(0.1, 32) === Math.fround(0.1) && roundTo(0.1, 64) === 0.1);
check("-0 in float64", patternOf(-0, 64) === 1n << 63n && shortestOf(-0, 64) === "-0");

/* the close-up: a window of whole numbers around n, and the float32 values in it */
for (let i = 0; i < 400; i++) {
  const n = Math.round(2 ** ((rand32() / 2 ** 32) * 31));
  const c = closeUp(n);
  check(`close-up ${n}: n inside the window`, c.lo <= n && n <= c.hi);
  check(`close-up ${n}: stored value inside the window`, c.lo <= Math.fround(n) && Math.fround(n) <= c.hi);
  check(`close-up ${n}: the gap is the float32 gap at n`, c.gap === gap32(Math.fround(n)));
  if (c.floats) {
    check(`close-up ${n}: every listed value is a float32`, c.floats.every((v) => Math.fround(v) === v));
    check(`close-up ${n}: the stored value is listed`, c.floats.includes(Math.fround(n)));
    /* consecutive values one gap apart: nothing stored lies between them */
    check(`close-up ${n}: listed values are neighbours`, c.floats.every((v, k) => k === 0 || v - c.floats[k - 1] === gap32(c.floats[k - 1])));
  }
  if (c.wholes) check(`close-up ${n}: whole numbers listed one apart`, c.wholes.every((v, k) => k === 0 || v === c.wholes[k - 1] + 1));
}

if (failed) { console.error(`${failed} of ${checks} checks failed`); process.exit(1); }
console.log(`floats: ${checks} checks passed`);
