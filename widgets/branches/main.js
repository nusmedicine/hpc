/* branches — slot 17, "Branch Prediction: Guesses, Patterns and Wrong Turns".
 * DRAFT 2026-12-26, for notebook 02-2 (CPU · Instruction Parallelism), its
 * control hazards and branch prediction: static and dynamic predictors, and
 * the two timed loops, `if (i < 50000000)` and `if (i % 2 == 0)`.
 *
 * The misconception: a branch that changes often is hard to predict, and so
 * slow. A branch costs time only when it is guessed wrong, and it is hard to
 * guess when its outcomes have no pattern, not when they change often. The
 * alternating branch fools the simplest predictors every time and is learned by
 * one that remembers a pattern within a few branches; a branch on data in no
 * order is wrong about half the time whatever the predictor, and sorting the
 * same data first makes it nearly free.
 *
 * Designed in `_lab/branches-mock.html`, every call the recommendation
 * (catalogue § Slot 17):
 *   1. control hazards and prediction, the cost as instructions thrown away;
 *      data hazards stay in pipelining;
 *   2. a strip, one column per time round the loop: the condition, then each
 *      predictor's guess, right or wrong; the code above with the current i;
 *   3. Show: All five (a race, the default) or One (its memory drawn, and the
 *      instructions a guess fetched behind the branch);
 *   4. five predictors, all starting from not taken (model.js says what each
 *      does);
 *   5. five branches: i < n / 2, i % 2 == 0, i % 3 == 0, and data[i] >= 128
 *      on random and on sorted data;
 *   6. the notebook's word: taken means the condition was true; T and N;
 *   7. a wrong guess costs one cycle per stage behind the branch, 2 on 3
 *      stages and 14 on 15; 4 cycles of work each time round; a bar each;
 *   8. 8 to 64 times round, default 32; data seeded, default 17 (16 of 32
 *      values are 128 or more, so the random branch is an even split);
 *   9. counters start weakly not taken;
 *  10. two new roles, --c-guess-right and --c-guess-wrong;
 *  11. the title.
 *
 * Only the branch, n and the seed are data. Show, the predictor and the
 * pipeline are display settings: compute() runs all five predictors at once,
 * so switching between them, or between 3 and 15 stages, keeps the run.
 */
import { defineWidget } from "../core/index.js";
import { PATTERNS, PREDICTORS, PREDICTOR_ORDER, DEPTHS, runAll, wrongOf, lostOf } from "./model.js";
import { STEP, durOf, layout, drawFigure } from "./figure.js";

const MAX_N = 64;
const dataPattern = { any: [{ param: "pat", equals: "random" }, { param: "pat", equals: "sorted" }] };

defineWidget({
  slug: "branches",
  title: "Branch Prediction: Guesses, Patterns and Wrong Turns",
  subtitle:
    "A pipelined CPU fetches the instructions after an if before the condition has been worked out, so it "
    + "guesses which way the if will go. A right guess costs nothing; a wrong one throws away everything "
    + "fetched behind the branch.",
  layout: "side",
  status: "draft",
  height: (v) => layout(v, v.w ?? 760).H,

  params: {
    show: {
      type: "segmented", label: "Show",
      options: [{ value: "all", label: "All five" }, { value: "one", label: "One" }],
      default: "all", display: true,
      detail: "All five predictors guess the same branches; or one, with what it remembers and what a wrong guess throws away.",
    },
    pat: {
      type: "select", label: "The if in the loop",
      options: Object.entries(PATTERNS).map(([value, p]) => ({ value, label: p.label })),
      default: "alt",
      detail: "Each time round the loop, the if goes one way or the other: T (taken) when its condition is true, N (not taken) when it is false.",
    },
    pred: {
      type: "select", label: "Predictor",
      options: PREDICTOR_ORDER.map((value) => ({ value, label: PREDICTORS[value].label })),
      default: "last", display: true,
      when: { param: "show", equals: "one" },
    },
    n: { type: "int", label: "Times round the loop", min: 8, max: MAX_N, default: 32 },
    depth: {
      type: "segmented", label: "Pipeline",
      options: Object.entries(DEPTHS).map(([value, d]) => ({ value, label: d.label })),
      default: "3", display: true,
      detail: "The branch is decided in the last stage, so a wrong guess throws away one instruction for each stage before it: 2 on 3 stages, 14 on 15, about as many as a modern core has.",
    },
    seed: {
      type: "int", label: "Data seed", min: 1, max: 40, default: 17,
      when: dataPattern,
      detail: "Draws a different set of numbers from 0 to 255.",
    },
    /* authoring escape hatch, first render only: how many times round the loop are shown */
    shown: { type: "int", min: 0, max: MAX_N, default: 0, hidden: true },
  },

  legend: ({ params }) => [
    { token: "guess-right", label: "Guessed right", mark: "dot" },
    { token: "guess-wrong", label: "Guessed wrong: cycles lost", mark: "dot" },
    ...(params.show === "one" ? [{ token: "fetch", label: "Fetched behind the branch", mark: "bar" }] : []),
  ],

  compute: ({ params, rng }) => runAll(params.pat, params.n, rng.next),

  animation: {
    stepLabel: "Next branch",
    stepTitle: "Go round the loop once more: every predictor guesses, then the condition is worked out",
    runLabel: "Run",
    runTitle: "Go round the loop to the end",

    init: ({ params, fromScratch }) => {
      const k = fromScratch ? 0 : Math.min(params.n, Math.max(0, Number(params.shown) || 0));
      return { k, t: k ? STEP : 0, done: k >= params.n };
    },

    /* the frame that begins a branch also moves it on */
    advance: (anim, { dt, state }) => {
      const dur = durOf(anim);
      if (anim.k === 0 || anim.t >= dur) {
        if (anim.k >= state.n) { anim.done = true; return false; }
        anim.k += 1; anim.t = 0;
      }
      anim.t = Math.min(dur, anim.t + dt);
      if (anim.t < dur) return true;
      if (anim.k >= state.n) { anim.done = true; return false; }
      return anim.mode !== "step";
    },
  },

  draw: (args) => drawFigure(args),

  summary: ({ params, state: A, anim }) => {
    const k = anim ? anim.k : 0, p = PATTERNS[params.pat];
    const head = `if (${p.cond}), ${params.n} times round the loop`;
    if (!k) return `${head}: not started.`;
    const outs = A.outs.slice(0, k).map((t) => (t ? "T" : "N")).join("");
    const rows = (params.show === "one" ? [params.pred] : PREDICTOR_ORDER).map((key) => {
      const lost = lostOf(key, A.rows[key], +params.depth, k);
      return key === "none" ? `${PREDICTORS[key].label} waited ${k} times, ${lost} cycles lost`
        : `${PREDICTORS[key].label} wrong ${wrongOf(A.rows[key], k)}, ${lost} cycles lost`;
    });
    return `${head}, ${k} done. The condition went ${outs}. ${rows.join("; ")}.`;
  },
});
