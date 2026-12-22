#!/usr/bin/env node
/* The machine widget 5 runs, asserted with no browser: lane counts against
   width ÷ value size, both sums against arithmetic done here for every array
   length, width and type the controls offer, the SIMD instruction count
   against its closed form, every value added exactly once, and page 2's
   float totals against Math.fround worked by hand.
   Run by `npm test` (scripts/verify.mjs). */
import { WIDTHS, TYPES, lanes, digits, SAME, scalarSteps, simdSteps, exactSum, simdCount, store, add, arrayFor } from "../simd/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };

/* lanes */
for (const w of WIDTHS) for (const [t, T] of Object.entries(TYPES)) {
  const L = lanes(w, t);
  check(`${w} bits of ${t}: ${w / T.bits} lanes, a whole number from 2 to 64`, L === w / T.bits && Number.isInteger(L) && L >= 2 && L <= 64);
}
check("256 bits hold 8 floats, 4 doubles, 32 bytes", lanes(256, "f32") === 8 && lanes(256, "f64") === 4 && lanes(256, "i8") === 32);

/* page 1, every setting */
for (let n = 1; n <= 48; n++) {
  const v = digits(n), truth = v.reduce((a, b) => a + b, 0);
  check(`n=${n}: values are 1 to 9`, v.every((x) => x >= 1 && x <= 9));
  for (const w of WIDTHS) for (const t of Object.keys(TYPES)) {
    const L = lanes(w, t), tag = `n=${n} ${w} ${t}`, vals = arrayFor("lanes", n, null, t);
    const sc = scalarSteps(vals, t), sd = simdSteps(vals, L, t);
    check(`${tag}: one add per value`, sc.length === n && sc.at(-1).sum === truth);
    check(`${tag}: SIMD gets the same total`, sd.at(-1).sum === truth);
    check(`${tag}: ${simdCount(n, L)} SIMD instructions`, sd.length === simdCount(n, L));
    const kinds = sd.map((s) => s.kind).join(" ");
    const rows = n < L ? 0 : Math.floor(n / L);
    check(`${tag}: vector adds, then the lanes, then the leftovers, in that order`,
      /^(vector ?)*(reduce ?)*(tail ?)*$/.test(kinds)
      && sd.filter((s) => s.kind === "vector").length === rows
      && sd.filter((s) => s.kind === "reduce").length === (rows ? L - 1 : 0)
      && sd.filter((s) => s.kind === "tail").length === (rows ? n % L : n));
    const seen = Array(n).fill(0);
    sd.forEach((s) => { if (s.kind === "vector") for (let k = 0; k < L; k++) seen[s.row * L + k] += 1; if (s.kind === "tail") seen[s.i] += 1; });
    check(`${tag}: every value added exactly once`, seen.every((x) => x === 1));
    if (rows) {
      const acc = sd.filter((s) => s.kind === "vector").at(-1).acc;
      check(`${tag}: each lane holds its column's sum`, acc.every((a, k) => a === v.slice(0, rows * L).filter((_, i) => i % L === k).reduce((x, y) => x + y, 0)));
      check(`${tag}: no 8-bit lane overflows`, t !== "i8" || acc.every((a) => a <= 127));
    }
    check(`${tag}: never more SIMD instructions than values`, sd.length <= n || n < L);
  }
}
check("short arrays: SIMD saves nothing until a row fills", simdCount(7, 8) === 7 && simdCount(8, 8) === 8);
check("long arrays: the count heads for n ÷ lanes", Math.abs(1e6 / simdCount(1e6, 8) - 8) < 0.01);

/* page 2: the floats, worked by hand with Math.fround */
const f = Math.fround;
check("16,777,216 + 1 rounds back in float32", f(16777216 + 1) === 16777216);
check("but not in float64", 16777216 + 1 === 16777217);
const big = arrayFor("same", 0, "big", "f32"), ten = arrayFor("same", 0, "tenths", "f32");
check("big: 33 values", big.length === 33 && SAME.big.n === 33);
check("big, float32, one at a time: every 1 lost", scalarSteps(big, "f32").at(-1).sum === 16777216);
check("big, float32, 256 bits: 16,777,244", simdSteps(big, 8, "f32").at(-1).sum === 16777244);
check("big, float32, 512 bits: exact", simdSteps(big, 16, "f32").at(-1).sum === 16777248);
check("big, true total 16,777,248", exactSum(big, "f32") === 16777248);
check("big, float32, 256 bits: lane 0 swallows its 1s, the others keep theirs",
  simdSteps(big, 8, "f32").filter((s) => s.kind === "vector").at(-1).acc.join() === "16777216,4,4,4,4,4,4,4");
const bigD = arrayFor("same", 0, "big", "f64");
check("big, float64: both ways exact", WIDTHS.every((w) => scalarSteps(bigD, "f64").at(-1).sum === 16777248 && simdSteps(bigD, lanes(w, "f64"), "f64").at(-1).sum === 16777248));
check("tenths: forty stored 0.1s", ten.length === 40 && ten.every((x) => x === f(0.1)));
check("a stored 0.1 is slightly more than 0.1", f(0.1) > 0.1);
let run = 0; for (const x of ten) run = f(run + x);
check("tenths, float32, one at a time: the hand-run total", scalarSteps(ten, "f32").at(-1).sum === run && run === 3.9999983310699463);
check("tenths, float32, 256 bits: 4", simdSteps(ten, 8, "f32").at(-1).sum === 4);
check("tenths, true total is 40 stored 0.1s", Math.abs(exactSum(ten, "f32") - 40 * f(0.1)) < 1e-12);
check("tenths, float32: the two ways differ at every width", WIDTHS.every((w) => simdSteps(ten, lanes(w, "f32"), "f32").at(-1).sum !== run));
check("every float32 partial sum is a float32", [big, ten].every((a) => WIDTHS.every((w) => simdSteps(a, lanes(w, "f32"), "f32").every((s) => (s.sum === undefined || f(s.sum) === s.sum) && (s.acc ?? []).every((x) => f(x) === x)))));
check("add rounds only in float32", add("f32", 16777216, 1) === 16777216 && add("f64", 16777216, 1) === 16777217 && store("f32", 0.1) === f(0.1));

console.log(`simd: ${checks - failed}/${checks} checks passed`);
if (failed) process.exit(1);
