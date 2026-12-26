/* branches/model.js — the model of widget 17, branch prediction (notebook
 * 02-2). Pure: a loop's branch outcomes, five predictors run over them, and
 * what each wrong guess costs. Asserted in _lab/branches-verify.mjs; the mock
 * (_lab/branches-mock.html) imports it too.
 *
 * A branch here is the loop's `if`, and its outcome is whether the condition
 * was true. The notebook calls a true condition "taken" ("taken for the first
 * 50000000 iterations"), so `taken` below means exactly that. (In machine code
 * a compiler often jumps when the condition is FALSE, to skip the if part; the
 * figure follows the notebook and never shows machine code.)
 *
 * The predictors are the textbook ones, and every one starts from "not taken",
 * the notebook's static rule, so they differ only in what they learn:
 *   none     no guess at all: fetching waits for the branch, as in the
 *            pipelining widget, so every branch costs the full penalty;
 *   static   always guesses not taken;
 *   last     guesses whatever this branch did last time (one bit);
 *   counter  a two-bit saturating counter: four states, strongly not taken,
 *            weakly not taken, weakly taken, strongly taken; one surprise
 *            moves it one state, so a single odd outcome does not flip it;
 *   history  remembers this branch's last two outcomes and keeps a separate
 *            two-bit counter for each of the four combinations, so it can
 *            learn a repeating pattern (a two-level predictor, much reduced:
 *            real ones keep far longer histories, shared between branches).
 */

export const PATTERNS = {
  half: {
    cond: "i < n / 2", label: "if (i < n / 2)",
    about: "true for the first half of the loop, then false",
    taken: (i, n) => i < n / 2,
  },
  alt: {
    cond: "i % 2 == 0", label: "if (i % 2 == 0)",
    about: "true, false, true, false, and so on",
    taken: (i) => i % 2 === 0,
  },
  third: {
    cond: "i % 3 == 0", label: "if (i % 3 == 0)",
    about: "true, false, false, and so on",
    taken: (i) => i % 3 === 0,
  },
  random: {
    cond: "data[i] >= 128", label: "if (data[i] >= 128), random data",
    about: "numbers from 0 to 255 in no order, so about half are 128 or more, with no pattern",
    data: "random",
  },
  sorted: {
    cond: "data[i] >= 128", label: "if (data[i] >= 128), sorted data",
    about: "the same numbers sorted first, so all the small ones come before all the large ones",
    data: "sorted",
  },
};

export const PREDICTORS = {
  none: { label: "None: wait", about: "No guess. Fetching stops at every branch until it is decided." },
  static: { label: "Always not taken", about: "A fixed rule: always guess the condition is false. Learns nothing." },
  last: { label: "Last outcome", about: "Guess whatever the branch did last time." },
  counter: { label: "Two-bit counter", about: "Four states; a wrong guess moves it one step, so one surprise does not change its guess." },
  history: { label: "Counter per pattern", about: "Remembers the last two outcomes and keeps a separate two-bit counter for each of the four combinations." },
};
export const PREDICTOR_ORDER = ["none", "static", "last", "counter", "history"];

/* a modern core's pipeline is about 15 to 20 stages; the branch is decided
   in the last, so everything fetched behind it, one instruction per stage,
   is thrown away on a wrong guess */
export const DEPTHS = { 3: { label: "3 stages", about: "Fetch, Decode and Execute" }, 15: { label: "15 stages", about: "about as many as a modern core has" } };
export const penaltyOf = (stages) => stages - 1;
/* the loop's own work per iteration, when the pipeline never waits: the if,
   the add or subtract, ++i and the i < n test, one cycle each */
export const WORK = 4;

/** The values data[i], seeded, 0–255; sorted when the pattern says so. */
export function dataOf(pattern, n, rand) {
  const p = PATTERNS[pattern];
  if (!p.data) return null;
  const d = Array.from({ length: n }, () => Math.floor(rand() * 256));
  return p.data === "sorted" ? d.sort((a, b) => a - b) : d;
}

export function outcomes(pattern, n, data) {
  const p = PATTERNS[pattern];
  return Array.from({ length: n }, (_, i) => (p.data ? data[i] >= 128 : p.taken(i, n)));
}

/* a predictor is init / guess / update over a small plain state */
const RULES = {
  none: { init: () => ({}), guess: () => null, update: (s) => s },
  static: { init: () => ({}), guess: () => false, update: (s) => s },
  last: { init: () => ({ last: false }), guess: (s) => s.last, update: (s, t) => ({ last: t }) },
  counter: {
    init: () => ({ c: 1 }),
    guess: (s) => s.c >= 2,
    update: (s, t) => ({ c: Math.max(0, Math.min(3, s.c + (t ? 1 : -1))) }),
  },
  history: {
    init: () => ({ h: [false, false], c: [1, 1, 1, 1] }),
    guess: (s) => s.c[idxOf(s.h)] >= 2,
    update: (s, t) => {
      const c = s.c.slice(), k = idxOf(s.h);
      c[k] = Math.max(0, Math.min(3, c[k] + (t ? 1 : -1)));
      return { h: [s.h[1], t], c };
    },
  },
};
/* the counter a history selects: older outcome is the high bit */
export const idxOf = (h) => (h[0] ? 2 : 0) + (h[1] ? 1 : 0);

/**
 * Run one predictor over the outcomes. Each step records the state the guess
 * was made from, the guess, the outcome, whether it was right, and the state
 * after, so a figure can show any step without re-running.
 */
export function predict(predictor, outs) {
  const R = RULES[predictor];
  let s = R.init();
  return outs.map((taken, i) => {
    const before = s, guess = R.guess(s);
    s = R.update(s, taken);
    return { i, taken, guess, right: guess === taken, before, after: s };
  });
}

/** Cycles lost to the branch over the first k steps. */
export function lostOf(predictor, steps, stages, k = steps.length) {
  const pen = penaltyOf(stages);
  let lost = 0;
  for (let i = 0; i < k; i += 1) if (predictor === "none" || !steps[i].right) lost += pen;
  return lost;
}
export const wrongOf = (steps, k = steps.length) => steps.slice(0, k).filter((s) => s.guess !== null && !s.right).length;

/* Everything the figure shows for one loop. The pipeline's depth is not an
   input: it changes only what a wrong guess costs, which the figure works out
   from the rows (a display setting, so changing it keeps the run). */
export function runAll(pattern, n, rand) {
  const data = dataOf(pattern, n, rand);
  const outs = outcomes(pattern, n, data);
  const rows = Object.fromEntries(PREDICTOR_ORDER.map((p) => [p, predict(p, outs)]));
  return { pattern, n, data, outs, rows };
}
