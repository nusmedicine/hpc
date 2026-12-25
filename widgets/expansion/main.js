/* expansion — slot 13, "Shell Expansion and Quoting".
 * SHIPPED 2026-12-25, for Linux notebook 03 (Shell Expansion, Redirection and
 * Pipes): the expansions the shell makes before a command runs (braces, ~,
 * variables, command substitution, arithmetic, wildcards), word splitting and
 * quote removal, and quoting to control them. Redirection and pipes are left
 * for a widget of their own.
 *
 * The misconception: in `ls *.bam`, ls finds the .bam files; in `echo
 * $MY_COURSE`, echo looks the variable up; quotes are decoration. The shell
 * rewrites the line first and the program receives only the result, a list of
 * words. So a wildcard that matches nothing reaches the program unchanged, and
 * a space inside an unquoted value splits it into several arguments.
 *
 * Designed in `_lab/expansion-mock.html` over three rounds, every call the
 * recommendation (catalogue § Slot 13):
 *   1. an example list that fills a Command box the student can edit, one
 *      parameter (core's `examples` on a text field); what the model cannot
 *      show is refused by name;
 *   2. bash's five steps in its order;
 *   3. a step that changes nothing is one line, "nothing to do";
 *   4. stacked rows, top to bottom: you type, the steps, the program receives,
 *      it prints;
 *   5. the arguments as numbered boxes, 0 the program's name, the count as the
 *      headline, asked as "? arguments" before the run ends;
 *   6. the output simulated for echo, ls, mkdir, cd, pwd and whoami;
 *   7. the notebook's exercise/03 files and variables, HOME and DIR, in a
 *      column on the right, "The shell looks in";
 *   8. every step moves whole words as boxes, from the word they came from,
 *      or from the card for a value or a file name (motion round,
 *      `_lab/expansion-motion-mock.html`, 2026-12-25: D of four; characters
 *      flying one by one looked jarring);
 *   9. --c-highlight for what a step changed and what the shell used; no new
 *      roles;
 *  10. expansion and quoting only;
 *  11. the title;
 *  12. variables a card; an assignment entered is kept for later commands in
 *      the `vars` parameter (core's `alsoSets`);
 *  13. 28 examples in seven groups, each ending with what to notice.
 *
 * compute() expands the line once (model.js); the animation is a clock, `anim.k`
 * steps begun (6 is the program running) and `anim.p` how far the last has got.
 * The figure, and every position in it, is figure.js.
 */
import { defineWidget } from "../core/index.js";
import { PRESETS, VARS_MAX, scene, keepAssignment, splitVars, isAssignment } from "./model.js";
import { LAST, stateOf, durOf, layout, drawFigure } from "./figure.js";

const PAUSE = 500;                         // between steps, when running
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "a step takes about a second", x: 1 },
  fast: { label: "Fast", detail: "two and a half times as fast", x: 2.5 },
};

defineWidget({
  slug: "expansion",
  title: "Shell Expansion and Quoting",
  subtitle:
    "Before a program runs, the shell rewrites the command line in five steps: braces, then ~, variables and "
    + "$( ), then splitting at spaces, then wildcards, then removing the quotes. The program receives only the "
    + "words that are left, its arguments.",
  layout: "side",
  height: (v) => layout(stateOf(v), v.w ?? 760, LAST).H,

  params: {
    cmd: {
      type: "text", label: "Command", default: "ls *.bam", maxLength: 120, size: 22,
      examples: PRESETS.map((p) => ({ value: p.line, group: p.group })),
      examplesLabel: "Example", ownLabel: "(your own command)",
      parse: (t) => t.trim(),
      check: (t, values) => { const E = scene(t, values.vars).E; return E.kind === "refuse" ? E.reason : null; },
      /* an assignment is also kept, so later commands can use it */
      alsoSets: (value, values) => { const v = keepAssignment(value, values.vars); return v === null ? null : { vars: v }; },
      detail: "Examples are in teaching order. Edit one or type your own, and press Enter. To set a variable, type NAME=value with no spaces around =.",
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    vars: {
      type: "text", label: "Variables you have set", default: "", maxLength: VARS_MAX, size: 22,
      parse: (t) => splitVars(t).join("; "),
      check: (t) => (splitVars(t).every(isAssignment) ? null : "each entry is NAME=value, separated by ;"),
      detail: "Each assignment you run is kept here for later commands. Clear it to go back to the variables the figure starts with.",
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: steps already made, 6 the program run */
    shown: { type: "int", min: 0, max: LAST, default: 0, hidden: true },
  },

  legend: [
    { token: "highlight", label: "What a step changed, and what the shell used", mark: "bar" },
  ],

  compute: ({ params }) => stateOf(params),

  animation: {
    stepLabel: "Next step",
    stepTitle: "Make the next step; after the fifth, the program runs",
    runLabel: "Run",
    runTitle: "Make every step, then run the program",

    init: ({ params, state, fromScratch }) => {
      if (state.E.kind === "refuse") return { k: 0, p: 1, hold: 0, done: true };
      const k = fromScratch ? 0 : Math.min(LAST, Math.max(0, Number(params.shown) || 0));
      return { k, p: 1, hold: 0, done: k >= LAST };
    },

    /* the frame that begins a step also moves it on; a run pauses between steps */
    advance: (anim, { dt, params, state }) => {
      if (state.E.kind === "refuse") { anim.done = true; return false; }
      const x = SPEEDS[params.speed]?.x ?? 1;
      if (anim.p >= 1) {
        if (anim.k >= LAST) { anim.done = true; return false; }
        if (anim.mode !== "step" && anim.k > 0 && anim.hold < PAUSE) { anim.hold += dt * x; return true; }
        anim.k += 1; anim.p = 0; anim.hold = 0;
      }
      anim.p = Math.min(1, anim.p + (dt * x) / durOf(state, anim.k));
      if (anim.p < 1) return true;
      if (anim.k >= LAST) { anim.done = true; return false; }
      return anim.mode !== "step";
    },
  },

  draw: (args) => drawFigure(args),

  summary: ({ params, state, anim }) => {
    const { E } = state, k = anim ? anim.k : 0;
    if (E.kind === "refuse") return `${params.cmd}: not shown. ${E.reason}`;
    if (k < LAST) return `${params.cmd}: ${k} of 5 steps made.`;
    if (E.kind === "assign") return `${params.cmd}: no program runs; the shell stores ${E.name} as ${E.value}.`;
    return `${params.cmd}: ${E.argv[0]} receives ${E.argv.length - 1} arguments: ${E.argv.slice(1).join(", ")}.`;
  },
});
