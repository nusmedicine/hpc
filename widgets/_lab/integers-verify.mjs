#!/usr/bin/env node
/* The arithmetic widget 1 draws and prints, asserted with no browser.
   Two's complement is checked against BigInt.asIntN, which is the language's
   own definition of it, and the overflow registers against asIntN/asUintN.
   Run by `npm test` (scripts/verify.mjs). */
import {
  pattern, unsignedOf, signedOf, placeValue, terms, plusOne, minusOne, invert,
  STEPS, STEP_ADD, maxUnsigned, maxSigned, asUnsigned, asSigned, counters, firstWrong,
} from "../integers/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const sum = (a) => a.reduce((s, v) => s + v, 0);

for (const n of [4, 8]) {
  const N = 2 ** n;
  for (let u = 0; u < 256; u++) {
    const p = pattern(u, n), s = signedOf(u, n);
    check(`n=${n} u=${u}: signed agrees with BigInt.asIntN`, s === Number(BigInt.asIntN(n, BigInt(u))));
    check(`n=${n} u=${u}: unsigned agrees with BigInt.asUintN`, unsignedOf(u, n) === Number(BigInt.asUintN(n, BigInt(u))));
    /* the sums written under the bit row are the readings */
    check(`n=${n} u=${u}: unsigned terms sum to the reading`, sum(terms(u, n, "unsigned")) === p);
    check(`n=${n} u=${u}: signed terms sum to the reading`, sum(terms(u, n, "signed")) === s);
    check(`n=${n} u=${u}: the readings differ by 2^n exactly when the sign bit is set`,
      p - s === ((p >> (n - 1)) & 1) * N);
    /* the presses */
    check(`n=${n} u=${u}: +1 then −1 is no change`, minusOne(plusOne(u, n), n) === u);
    check(`n=${n} u=${u}: +1 adds one modulo 2^n`, pattern(plusOne(u, n), n) === (p + 1) % N);
    check(`n=${n} u=${u}: invert twice is no change`, invert(invert(u, n), n) === u);
    check(`n=${n} u=${u}: presses leave the high bits alone`,
      [plusOne, minusOne, invert].every((f) => f(u, n) - pattern(f(u, n), n) === u - p));
    /* invert then +1 negates, the recipe the page names — except the most
       negative value, which has no positive partner and comes back as itself */
    const neg = signedOf(plusOne(invert(u, n), n), n);
    check(`n=${n} u=${u}: invert then +1 negates`, s === -(2 ** (n - 1)) ? neg === s : neg === -s);
  }
  check(`n=${n}: the sign bit is worth −2^(n−1)`, placeValue(n - 1, n, "signed") === -(2 ** (n - 1)));
  check(`n=${n}: +1 on the largest signed value gives the smallest`, signedOf(plusOne(2 ** (n - 1) - 1, n), n) === -(2 ** (n - 1)));
  check(`n=${n}: +1 on all ones gives zero`, pattern(plusOne(N - 1, n), n) === 0);
}
/* the notebook's own figures */
check("1010 is 10 unsigned", unsignedOf(0b1010, 4) === 10);
check("0101 is 5", signedOf(0b0101, 4) === 5);
check("−5 is 1011, not 1101", signedOf(0b1011, 4) === -5 && signedOf(0b1101, 4) === -3);

/* the overflow registers */
for (const n of [8, 16, 32]) {
  for (let x = -3 * 2 ** n; x <= 5 * 2 ** n; x += Math.max(1, Math.floor(2 ** n / 97)) + 0.0) {
    check(`n=${n}: asUnsigned(${x})`, asUnsigned(x, n) === Number(BigInt.asUintN(n, BigInt(x))));
    check(`n=${n}: asSigned(${x})`, asSigned(x, n) === Number(BigInt.asIntN(n, BigInt(x))));
  }
  const rows = counters(n);
  check(`n=${n}: ${STEPS} additions and a starting row`, rows.length === STEPS + 1 && rows[0].exact === 0);
  rows.forEach((r, i) => {
    check(`n=${n} row ${i}: exact total is i × the amount`, r.exact === i * STEP_ADD[n]);
    check(`n=${n} row ${i}: registers agree with BigInt`,
      r.unsigned === Number(BigInt.asUintN(n, BigInt(r.exact))) && r.signed === Number(BigInt.asIntN(n, BigInt(r.exact))));
    check(`n=${n} row ${i}: registers stay in range`,
      r.unsigned >= 0 && r.unsigned <= maxUnsigned(n) && r.signed >= -maxSigned(n) - 1 && r.signed <= maxSigned(n));
  });
  const s = firstWrong(rows, "signed"), u = firstWrong(rows, "unsigned");
  /* the page's point needs both wraps on screen, the signed one first */
  check(`n=${n}: the signed register wraps inside the run`, s !== null && s >= 4 && s <= 10);
  check(`n=${n}: the unsigned register wraps inside the run, later`, u !== null && u > s && u <= 18);
  check(`n=${n}: the signed register is first wrong by going negative`, rows[s].signed < 0 && rows[s - 1].signed > 0);
  check(`n=${n}: totals stay exact below 2^53`, rows.at(-1).exact < 2 ** 53);
}
check("8 bits: 7 × 20 = 140 is past 127, and wraps to −116", counters(8)[7].signed === -116);
check("32 bits: the signed register wraps at the 8th addition, 2,400,000,000", firstWrong(counters(32), "signed") === 8);

if (failed) { console.error(`${failed} of ${checks} checks failed`); process.exit(1); }
console.log(`integers: ${checks} checks passed`);
