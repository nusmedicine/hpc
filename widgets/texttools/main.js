/* texttools — slot 15, "Text Pipelines: Sort, Uniq and Cut".
 * DRAFT 2026-12-25, for Linux notebook 05 (Tools: Text Manipulation),
 * sections 1-3: cat, head, tail, sort, uniq and cut, with grep and wc.
 *
 * The misconception: a pipeline does what its words say. Each program only
 * reads lines and writes lines, knowing nothing of the others, so uniq counts
 * a condition in pieces when nothing sorted it, sort puts 12500000 above
 * 800000 when it compares text, and the header line is sorted and counted
 * with the data unless something removes it.
 *
 * Designed in `_lab/texttools-mock.html`, every call the recommendation
 * (Kenneth: "Approve, build it"; catalogue § Slot 15):
 *   1. the notebook's tools on tables: cat, head, tail, sort, uniq, cut,
 *      grep with plain words, wc; not tr, sed or regular expressions;
 *   2. one program at a time: what it reads on the left, what it writes on
 *      the right, a ribbon from each line written to the lines it came from;
 *   3. a strip across the top, the file, each program, the screen, with the
 *      line count on each arrow once those lines have travelled it;
 *   4. one press per program; the output slides left to become the input;
 *   5. what the program looked at highlighted: the sort key, the fields cut
 *      keeps, grep's match;
 *   6. every line made from a file's first line outlined, dashed;
 *   7. the notebook's four rows plus four, with read counts of 6, 7 and 8
 *      digits, so text and number order disagree;
 *   8. a tab drawn as a faint arrow, one character wide;
 *   9. redirection, ;, wildcards, variables, a second file, a first program
 *      with no file, all refused by name;
 *  10. no new colour roles;
 *  11. 24 examples in five groups, each ending with what to notice;
 *  12. the title, and the slug (pipelining is the CPU widget).
 *
 * compute() runs the line once (model.js); the animation is a clock,
 * `anim.k` the program shown and `anim.t` how far into its step.
 */
import { defineWidget } from "../core/index.js";
import { PRESETS, MAX_STAGES } from "./model.js";
import { stateOf, durOf, layout, drawFigure } from "./figure.js";

const PAUSE = 500;                         // between two programs, when running
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "about a second and a half per program", x: 1 },
  fast: { label: "Fast", detail: "two and a half times as fast", x: 2.5 },
};

defineWidget({
  slug: "texttools",
  status: "draft",
  title: "Text Pipelines: Sort, Uniq and Cut",
  subtitle:
    "Each program in a pipeline reads lines and writes lines, and knows nothing about the programs around it. "
    + "Step through one program at a time: a ribbon joins each line it writes to the lines it came from, and the "
    + "characters it compared or kept are highlighted.",
  layout: "side",
  height: (v) => layout(stateOf(v), v.w ?? 760).H,

  params: {
    cmd: {
      type: "text", label: "Command", default: PRESETS[0].line, maxLength: 120, size: 22,
      examples: PRESETS.map((p) => ({ value: p.line, group: p.group })),
      examplesLabel: "Example", ownLabel: "(your own command)",
      parse: (t) => t.trim(),
      check: (t) => { const R = stateOf({ cmd: t }).R; return R.kind === "refuse" ? R.reason : null; },
      rerun: true,
      detail: "Examples are in teaching order. Edit one or type your own, and press Enter. The files are sample_metadata.tsv, sample_metadata.csv (the same table, with commas) and duplicate_samples.tsv.",
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: how many programs have run */
    shown: { type: "int", min: 0, max: MAX_STAGES, default: 0, hidden: true },
  },

  compute: ({ params }) => stateOf(params),

  animation: {
    stepLabel: "Next program",
    stepTitle: "Run the next program in the pipeline on what the one before it wrote",
    runLabel: "Run",
    runTitle: "Run every program in the pipeline, one after another",

    init: ({ params, state, fromScratch }) => {
      if (!state.n) return { k: 0, t: 0, hold: 0, done: true };
      const k = fromScratch ? 0 : Math.min(state.n, Math.max(0, Number(params.shown) || 0));
      return { k, t: k ? durOf(state, k) : 0, hold: 0, done: k >= state.n };
    },

    /* the frame that begins a step also moves it on; a run pauses between programs */
    advance: (anim, { dt, params, state }) => {
      if (!state.n) { anim.done = true; return false; }
      const x = SPEEDS[params.speed]?.x ?? 1;
      if (anim.k === 0 || anim.t >= durOf(state, anim.k)) {
        if (anim.k >= state.n) { anim.done = true; return false; }
        if (anim.mode !== "step" && anim.k > 0 && anim.hold < PAUSE) { anim.hold += dt * x; return true; }
        anim.k += 1; anim.t = 0; anim.hold = 0;
      }
      const dur = durOf(state, anim.k);
      anim.t = Math.min(dur, anim.t + dt * x);
      if (anim.t < dur) return true;
      if (anim.k >= state.n) { anim.done = true; return false; }
      return anim.mode !== "step";
    },
  },

  draw: (args) => drawFigure(args),

  summary: ({ params, state, anim }) => {
    const { R } = state, k = anim ? anim.k : 0;
    if (R.kind === "refuse") return `${params.cmd}: not shown. ${R.reason}`;
    if (k === 0) return `${params.cmd}: nothing run yet.`;
    const s = R.stages[k - 1];
    const did = `${s.label} read ${s.input.length} lines and wrote ${s.out.length}`;
    if (k < state.n) return `${params.cmd}: program ${k} of ${state.n}, ${did}.`;
    return `${params.cmd}: ${did}, to the screen: ${R.screen.map((x) => x.text.trim()).join("; ")}.`;
  },
});
