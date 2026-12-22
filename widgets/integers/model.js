/* integers — the arithmetic, apart from the drawing, so node can assert it
 * (widgets/_lab/integers-verify.mjs) with no browser and no clock.
 *
 * One pattern of n bits, two readings. Everything the figure draws and every
 * number it prints comes from here, so the bit row, the sums, the wheel and
 * the readout cannot disagree (principle 5.8).
 */

/** The low n bits of u: the pattern a register of n bits holds. */
export const pattern = (u, n) => u & (2 ** n - 1);

/** The pattern read as unsigned: every bit worth +2^k. */
export const unsignedOf = (u, n) => pattern(u, n);

/** The pattern read as two's complement: the top bit is worth −2^(n−1). */
export function signedOf(u, n) {
  const p = pattern(u, n);
  return p >= 2 ** (n - 1) ? p - 2 ** n : p;
}

/** What bit k is worth under each reading. */
export const placeValue = (k, n, reading) => (reading === "signed" && k === n - 1 ? -(2 ** k) : 2 ** k);

/** The place values of the set bits, most significant first: the sum written out. */
export function terms(u, n, reading) {
  const out = [];
  for (let k = n - 1; k >= 0; k--) if ((pattern(u, n) >> k) & 1) out.push(placeValue(k, n, reading));
  return out;
}

/* The three presses. Each changes the low n bits and leaves any bits above
   them alone, so a pattern set at 8 bits survives a look at it through 4
   (core's bits control keeps hidden bits for the same reason). */
const keepHigh = (u, n, low) => (u - pattern(u, n)) + pattern(low, n);
export const plusOne = (u, n) => keepHigh(u, n, pattern(u, n) + 1);
export const minusOne = (u, n) => keepHigh(u, n, pattern(u, n) + 2 ** n - 1);
export const invert = (u, n) => keepHigh(u, n, 2 ** n - 1 - pattern(u, n));

/* --- overflow: one amount added again and again to a fixed-width register --- */

/** How many additions the Overflow page runs. */
export const STEPS = 24;

/** What each addition adds, per register width: about a thirteenth of the
    unsigned range, so the signed reading wraps around the seventh addition and
    the unsigned one around the fourteenth, both inside the 24. Round numbers
    on purpose: the step button names them. */
export const STEP_ADD = { 8: 20, 16: 5000, 32: 300000000 };

export const maxUnsigned = (n) => 2 ** n - 1;
export const maxSigned = (n) => 2 ** (n - 1) - 1;

/* An n-bit register holds a total modulo 2^n. Written as arithmetic, not as
   `>>> 0` and `| 0`, so the rule reads the same as the sentence; the verify
   script checks it against BigInt. Exact while totals stay below 2^53. */
const mod = (a, m) => ((a % m) + m) % m;
export const asUnsigned = (x, n) => mod(x, 2 ** n);
export const asSigned = (x, n) => { const u = asUnsigned(x, n); return u > maxSigned(n) ? u - 2 ** n : u; };

/**
 * The exact total and both registers after each addition: row i holds them
 * once the amount has been added i times (row 0 is before any).
 */
export function counters(n) {
  const add = STEP_ADD[n];
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const exact = i * add;
    return { exact, unsigned: asUnsigned(exact, n), signed: asSigned(exact, n) };
  });
}

/** How many additions in a register first disagrees with the exact total; null if it never does. */
export function firstWrong(rows, key) {
  const i = rows.findIndex((r) => r[key] !== r.exact);
  return i < 0 ? null : i;
}
