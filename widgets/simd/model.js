/* The machine behind "SIMD: One Instruction, Many Values". Pure: an array, a
   register width and a value type in, every add instruction of two ways to
   sum it out. Asserted by widgets/_lab/simd-verify.mjs.

   Summing n values, the way the pseudocode in notebook 02-3 does it:
     one at a time  sum = sum + a[i], n adds
     SIMD           vectorSum = vectorSum + a[i..i+L-1] for each full row of L
                    (one vector add each), then the lanes added into one sum
                    (L − 1 adds, lane by lane as the pseudocode writes it,
                    call 4), then the n mod L left over, one at a time (the
                    pseudocode has no such loop and would read past the end,
                    call 5).
     An array too short to fill one row is summed one at a time: no vector
     adds, so nothing to reduce.
   Each lane adds in the value type, so float32 lanes round in float32: the
   lanes' partial sums group the additions differently from the single
   running sum, and with floats that can change the answer (page 2). */

export const WIDTHS = [128, 256, 512];
export const TYPES = {
  i8: { label: "8-bit integers", bits: 8, float: false },
  i16: { label: "16-bit integers", bits: 16, float: false },
  i32: { label: "32-bit integers", bits: 32, float: false },
  f32: { label: "32-bit floats", bits: 32, float: true },
  f64: { label: "64-bit floats", bits: 64, float: true },
};
export const lanes = (width, type) => width / TYPES[type].bits;

/** One add in the value type. */
export function add(type, a, b) {
  return type === "f32" ? Math.fround(a + b) : a + b;
}
/** A value as stored in the type. */
export const store = (type, x) => (type === "f32" ? Math.fround(x) : x);

/* page 1: whole numbers 1 to 9, so every partial sum can be checked by eye
   and no 8-bit lane can overflow (48 values in at least 16 lanes is at most
   3 values a lane, 27; call 9) */
export const digits = (n) => Array.from({ length: n }, (_, i) => ((i * 7) % 9) + 1);

/* page 2: arrays whose float sums depend on the order of the additions,
   each explainable from the floats widget (call 7) */
export const SAME = {
  big: {
    label: "One big, many small",
    detail: "16,777,216 then 1s: in float32, 16,777,216 + 1 rounds back to 16,777,216",
    make: (n) => [16777216, ...Array(n - 1).fill(1)],
    n: 33,
  },
  tenths: {
    label: "Tenths",
    detail: "0.1 again and again, which no binary float holds exactly",
    make: (n) => Array(n).fill(0.1),
    n: 40,
  },
};

/** The one-at-a-time sum: one step per add. */
export function scalarSteps(values, type) {
  let sum = 0;
  return values.map((v, i) => { sum = add(type, sum, store(type, v)); return { kind: "scalar", i, sum }; });
}

/** The SIMD sum: vector adds, then the lanes reduced, then the leftovers. */
export function simdSteps(values, L, type) {
  const n = values.length, rows = Math.floor(n / L), out = [];
  const acc = Array(L).fill(0);
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < L; k++) acc[k] = add(type, acc[k], store(type, values[r * L + k]));
    out.push({ kind: "vector", row: r, acc: [...acc] });
  }
  let sum = rows ? acc[0] : 0;
  if (rows) for (let k = 1; k < L; k++) { sum = add(type, sum, acc[k]); out.push({ kind: "reduce", lane: k, sum, acc: [...acc] }); }
  for (let i = rows * L; i < n; i++) { sum = add(type, sum, store(type, values[i])); out.push({ kind: "tail", i, sum, acc: [...acc] }); }
  return out;
}

/** The true total of the stored values, by compensated (Neumaier) summation. */
export function exactSum(values, type) {
  let s = 0, c = 0;
  for (const raw of values) {
    const v = store(type, raw), t = s + v;
    c += Math.abs(s) >= Math.abs(v) ? (s - t) + v : (v - t) + s;
    s = t;
  }
  return s + c;
}

export const simdCount = (n, L) => (n < L ? n : Math.floor(n / L) + (L - 1) + (n % L));

/** The array a page sums, as stored in the type. */
export function arrayFor(page, n, arr, type) {
  const raw = page === "lanes" ? digits(n) : SAME[arr].make(SAME[arr].n);
  return raw.map((x) => store(type, x));
}

