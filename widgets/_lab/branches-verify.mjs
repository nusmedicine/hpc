#!/usr/bin/env node
/* What widget 17's predictors guess, asserted with no browser.

   There is no machine to check a toy predictor against: a real CPU's
   predictor is undocumented and far larger. So the reference is what each
   predictor is defined to do, checked two ways. First, independently written
   rules (a second implementation, kept short) must agree with the model on
   every branch of every loop. Second, the closed forms the figure's sentences
   rely on: Last outcome and the two-bit counter wrong on every alternating
   branch, the counter per pattern wrong twice and then never, Always not taken
   wrong exactly on the true branches, None waiting on every one, and every
   guessing predictor wrong about half the time on random data.

   Then the costs, the data, the default seed's even split, and last the figure
   drawn in every view at every step against a canvas that records only the
   text written on it, including that the room layout() reserves for its
   sentences is enough for what is actually said. Run by `npm test`
   (scripts/verify.mjs). */
import { makeRng } from "../core/rng.js";
import {
  PATTERNS, PREDICTORS, PREDICTOR_ORDER, DEPTHS, WORK, penaltyOf, dataOf, outcomes, predict,
  lostOf, wrongOf, runAll, idxOf,
} from "../branches/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const NS = [8, 9, 12, 31, 32, 33, 48, 64];
const run = (pat, n, seed = 17) => runAll(pat, n, makeRng(seed).next);

/* ---- 1. a second implementation agrees on every branch ---- */
function reference(pred, outs) {
  let last = false, c = 1, h = 0;
  const cs = [1, 1, 1, 1], out = [];
  for (const t of outs) {
    let g;
    if (pred === "none") g = null;
    else if (pred === "static") g = false;
    else if (pred === "last") { g = last; last = t; }
    else if (pred === "counter") { g = c > 1; c = t ? Math.min(3, c + 1) : Math.max(0, c - 1); }
    else { g = cs[h] > 1; cs[h] = t ? Math.min(3, cs[h] + 1) : Math.max(0, cs[h] - 1); h = ((h << 1) | (t ? 1 : 0)) & 3; }
    out.push(g);
  }
  return out;
}
for (const pat of Object.keys(PATTERNS)) {
  for (const n of NS) {
    for (const seed of [1, 17, 23]) {
      const A = run(pat, n, seed);
      check(`${pat} n=${n}: n outcomes`, A.outs.length === n && A.n === n);
      for (const pred of PREDICTOR_ORDER) {
        const steps = A.rows[pred], ref = reference(pred, A.outs);
        check(`${pat} n=${n} seed ${seed} ${pred}: every guess as defined`, steps.every((s, i) => s.guess === ref[i]));
        check(`${pat} n=${n} ${pred}: right means the guess was the outcome`, steps.every((s, i) => s.taken === A.outs[i] && s.right === (s.guess === s.taken)));
        check(`${pat} n=${n} ${pred}: each guess made from the state the last one left`, steps.every((s, i) => i === 0 || s.before === steps[i - 1].after));
        if (pred === "counter") check(`${pat} n=${n}: the counter stays in its four states`, steps.every((s) => s.after.c >= 0 && s.after.c <= 3));
        if (pred === "history") {
          check(`${pat} n=${n}: the history is the last two outcomes`, steps.every((s, i) => s.after.h[1] === A.outs[i] && s.after.h[0] === (i ? A.outs[i - 1] : false)));
          check(`${pat} n=${n}: only the counter its history picked moves`, steps.every((s) => s.after.c.every((x, j) => j === idxOf(s.before.h) || x === s.before.c[j])));
        }
      }
    }
  }
}

/* ---- 2. the closed forms the figure's sentences state ---- */
const trues = (outs) => outs.filter(Boolean).length;
const lastAt = (steps) => steps.reduce((a, s, i) => (s.guess !== null && !s.right ? i : a), -1);
for (const n of NS) {
  for (const pat of Object.keys(PATTERNS)) {
    const A = run(pat, n);
    check(`${pat} n=${n}: None never guesses`, A.rows.none.every((s) => s.guess === null) && wrongOf(A.rows.none) === 0);
    check(`${pat} n=${n}: Always not taken is wrong exactly on the true branches`, wrongOf(A.rows.static) === trues(A.outs));
    const changes = A.outs.filter((t, i) => t !== (i ? A.outs[i - 1] : false)).length;
    check(`${pat} n=${n}: Last outcome is wrong exactly at each change`, wrongOf(A.rows.last) === changes);
  }
  const alt = run("alt", n);
  check(`alt n=${n}: Last outcome wrong every time`, wrongOf(alt.rows.last) === n);
  check(`alt n=${n}: the two-bit counter wrong every time, flipping between its middle states`, wrongOf(alt.rows.counter) === n && alt.rows.counter.every((s) => s.after.c === 1 || s.after.c === 2));
  check(`alt n=${n}: the counter per pattern wrong twice, then never`, wrongOf(alt.rows.history) === 2 && lastAt(alt.rows.history) <= 2);
  const third = run("third", n);
  check(`third n=${n}: Always not taken wrong on every T`, wrongOf(third.rows.static) === Math.ceil(n / 3));
  check(`third n=${n}: the counter per pattern learns the cycle`, wrongOf(third.rows.history) <= 2 && lastAt(third.rows.history) <= 3);
  check(`third n=${n}: the two-bit counter wrong once a cycle after its first`, wrongOf(third.rows.counter) <= Math.ceil(n / 3) + 1 && wrongOf(third.rows.counter) < wrongOf(third.rows.last));
  const half = run("half", n);
  check(`half n=${n}: Last outcome wrong twice (the first T, and the change)`, wrongOf(half.rows.last) === 2);
  check(`half n=${n}: the counter wrong only at the start and the change`, half.rows.counter.every((s, i) => s.right || i === 0 || (i >= Math.ceil(n / 2) && i <= Math.ceil(n / 2) + 1)));
  check(`half n=${n}: the counter per pattern slower to learn than Last outcome`, wrongOf(half.rows.history) >= wrongOf(half.rows.last));
  for (const seed of [1, 5, 17, 23, 40]) {
    const S = run("sorted", n, seed), sw = S.outs.indexOf(true);
    for (const p of ["last", "counter", "history"]) {
      check(`sorted n=${n} seed ${seed} ${p}: wrong only around the change`, S.rows[p].every((s, i) => s.right || (sw >= 0 && i >= sw && i <= sw + 2)));
    }
  }
}
/* random: about half wrong for every guessing predictor, over many loops */
for (const p of PREDICTOR_ORDER.slice(1)) {
  let wrong = 0, total = 0;
  for (let seed = 1; seed <= 40; seed += 1) { const A = run("random", 64, seed); wrong += wrongOf(A.rows[p]); total += 64; }
  check(`random: ${p} wrong about half the time (${(wrong / total).toFixed(2)})`, wrong / total > 0.4 && wrong / total < 0.6);
}

/* ---- 3. costs and data ---- */
for (const depth of Object.keys(DEPTHS)) {
  const pen = penaltyOf(+depth);
  check(`${depth} stages: a wrong guess costs one cycle for each stage before the last`, pen === +depth - 1);
  for (const pat of Object.keys(PATTERNS)) {
    const A = run(pat, 32);
    for (const p of PREDICTOR_ORDER) {
      for (const k of [0, 1, 16, 32]) {
        const lost = lostOf(p, A.rows[p], +depth, k);
        check(`${pat} ${p} ${depth} stages k=${k}: cycles lost`, lost === (p === "none" ? k : wrongOf(A.rows[p], k)) * pen);
      }
    }
  }
}
check("4 cycles of work each time round", WORK === 4);
for (const n of NS) {
  for (const seed of [1, 17, 40]) {
    const r = dataOf("random", n, makeRng(seed).next), s = dataOf("sorted", n, makeRng(seed).next);
    check(`data n=${n} seed ${seed}: whole numbers 0 to 255`, r.length === n && r.every((x) => Number.isInteger(x) && x >= 0 && x <= 255));
    check(`data n=${n} seed ${seed}: sorted is the same numbers in order`, s.every((x, i) => i === 0 || s[i - 1] <= x) && [...r].sort((a, b) => a - b).join() === s.join());
  }
}
check("the counting patterns have no data", ["half", "alt", "third"].every((p) => dataOf(p, 8, Math.random) === null));
check("default seed 17 at n = 32: an even split, 16 of 32 true", trues(run("random", 32, 17).outs) === 16);
check("the condition of the half pattern turns at n / 2", outcomes("half", 32, null).indexOf(false) === 16);

/* ---- 4. reader-facing strings ---- */
const strings = [
  ...Object.values(PATTERNS).flatMap((p) => [p.label, p.about]),
  ...Object.values(PREDICTORS).flatMap((p) => [p.label, p.about]),
  ...Object.values(DEPTHS).flatMap((d) => [d.label, d.about]),
];
check("no lesson or notebook named in the model's strings", strings.every((s) => !/notebook|lesson/i.test(s)));

/* ---- 5. the figure draws every view at every step ---- */
const { layout, drawFigure, noticeOf, STEP, RUN_STEP } = await import("../branches/figure.js");
const drawn = [];
const ctx = new Proxy({}, {
  get(o, key) {
    if (key === "measureText") return (str) => ({ width: String(str).length * 7 });
    if (key === "fillText") return (str) => drawn.push(String(str));
    if (key in o) return o[key];
    return () => {};
  },
  set(o, key, v) { o[key] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const TOK = new Proxy({}, {
  get: (o, key) => (typeof key !== "string" ? undefined : key.startsWith("fs") ? "12px" : key === "font" || key === "mono" ? "monospace" : "#000"),
});
const lines = (s, width) => {
  const out = []; let line = "";
  for (const word of s.split(" ")) { const t = line ? `${line} ${word}` : word; if (line && t.length * 7 > width) { out.push(line); line = word; } else line = t; }
  if (line) out.push(line); return out.length;
};
for (const pat of Object.keys(PATTERNS)) {
  for (const n of [8, 32, 64]) {
    const A = run(pat, n);
    for (const show of ["all", "one"]) {
      for (const pred of show === "one" ? PREDICTOR_ORDER : ["last"]) {
        for (const depth of Object.keys(DEPTHS)) {
          const v = { pat, n, show, pred, depth, seed: 17 };
          for (const w of [760, 420]) {
            const name = `${pat} n=${n} ${show}${show === "one" ? ` ${pred}` : ""} ${depth} stages at ${w}`;
            const G = layout(v, w, TOK);
            check(`${name}: a height`, Number.isFinite(G.H) && G.H > 100);
            check(`${name}: the strip fits the width`, G.x0 + n * G.cw + G.countW <= w - 12 + 1);
            check(`${name}: the room kept for what to notice is enough`, lines(noticeOf(v, A), w - 24) <= lines(noticeOf(v, null), w - 24));
            for (const k of [0, 1, Math.ceil(n / 2), n]) {
              for (const anim of k ? [{ k, t: 0, mode: "step" }, { k, t: STEP / 3, mode: "step" }, { k, t: STEP, mode: "step" }, { k, t: RUN_STEP, mode: "run" }] : [null]) {
                drawn.length = 0;
                let threw = null;
                try { drawFigure({ ctx, colors: TOK, w, params: v, state: A, anim }); } catch (e) { threw = e.message; }
                check(`${name} k=${k} t=${anim ? Math.round(anim.t) : "-"}: draws${threw ? ` (threw: ${threw})` : ""}`, !threw);
                check(`${name} k=${k}: no null, undefined or NaN in the text`, !drawn.some((x) => /\b(null|undefined|NaN)\b/.test(x)));
                if (k === n && anim?.t === STEP) check(`${name}: says what to notice at the end`, drawn.some((x) => x.length > 20 && noticeOf(v, A).startsWith(x.split(" ").slice(0, 3).join(" "))));
              }
            }
          }
        }
      }
    }
  }
}

console.log(`branches: ${checks} checks, ${failed} failed`);
if (failed) process.exit(1);
