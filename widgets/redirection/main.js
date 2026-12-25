/* redirection — slot 14, "Redirection and Pipes".
 * DRAFT 2026-12-25, for Linux notebook 03 (Shell Expansion, Redirection and
 * Pipes), sections 2 and 3: the three standard streams, > >> < 2> &> and |,
 * then 2>&1, /dev/null and tee.
 *
 * The misconception: > saves "the output". A program has two output streams,
 * and it does not choose where either goes: the shell connects stdin, stdout
 * and stderr before the program starts, left to right as typed. So an error
 * still reaches the screen past a >, a pipe carries no errors, 2>&1 depends on
 * where it is written, and > empties its file before anything runs.
 *
 * Designed in `_lab/redirection-mock.html` over two rounds, every call the
 * recommendation (catalogue § Slot 14):
 *   1. the notebook's operators, then one group beyond it (2>&1, /dev/null,
 *      tee); 2>> and &>> work if typed; no gotchas group, as in expansion;
 *   2. each program a box with three numbered ports, 0 left, 1 right, 2
 *      below; wires to the keyboard, the screen, a file, or the next program;
 *      every wire ends in an arrowhead (round 2: "the red and blue lines just
 *      terminating abruptly");
 *   3. two steps: the shell connects the streams (files created or emptied
 *      now), then the programs run;
 *   4. every line written travels its wire as a block in its stream's colour,
 *      its text appearing where it lands;
 *   5. one Screen for both streams, its lines in one ink, a 1 or 2 in the
 *      margin;
 *   6. commands that write files are kept, in `history` (core's `alsoSets`),
 *      and Enter runs the same command again (core's `rerun`), so >> twice
 *      gives two lines;
 *   7. one folder of twenty empty sample files, every one listed, no folder
 *      name shown (round 2);
 *   8. ls, echo, cat, wc, sort, grep, head and tee simulated; anything else
 *      refused by name; a program reading the keyboard shown waiting;
 *   9. three new roles, --c-stdin, --c-stdout, --c-stderr;
 *  10. 25 examples in seven groups, each ending with what to notice;
 *  11. the title.
 *
 * compute() runs the line once (model.js) and times every line (figure.js);
 * the animation is a clock, `anim.k` the step and `anim.t` how far into it.
 */
import { defineWidget } from "../core/index.js";
import { PRESETS, HISTORY_MAX, runLine, keepCommand } from "./model.js";
import { LAST, SETUP, historyOf, stateOf, durOf, layout, drawFigure } from "./figure.js";

const PAUSE = 500;                         // between the two steps, when running
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "a line takes under a second to travel", x: 1 },
  fast: { label: "Fast", detail: "two and a half times as fast", x: 2.5 },
};

defineWidget({
  slug: "redirection",
  title: "Redirection and Pipes",
  subtitle:
    "Every program starts with three streams: 0 stdin, which it reads, 1 stdout for its output and 2 stderr for "
    + "its error messages. Before it runs, the shell connects each one, to the keyboard and the screen unless the "
    + "command sends it to a file or through a pipe.",
  status: "draft",
  layout: "side",
  height: (v) => layout(stateOf(v), v.w ?? 760).H,

  params: {
    cmd: {
      type: "text", label: "Command", default: "ls sample001.bam", maxLength: 120, size: 22,
      examples: PRESETS.map((p) => ({ value: p.line, group: p.group })),
      examplesLabel: "Example", ownLabel: "(your own command)",
      parse: (t) => t.trim(),
      check: (t, values) => { const R = stateOf({ ...values, cmd: t }).R; return R.kind === "refuse" ? R.reason : null; },
      /* A command that writes a file is also kept, so the next finds the file
         as it left it. The command on screen is kept first if it is not yet:
         one that arrived in a link was never entered, so nothing kept it. */
      alsoSets: (value, values) => {
        const was = historyOf(values.history);
        const h0 = was.at(-1) === values.cmd ? was : keepCommand(values.cmd, was) ?? was;
        const h = keepCommand(value, h0) ?? h0;
        return h === was ? null : { history: h.join("; ") };
      },
      rerun: true,
      detail: "Examples are in teaching order. Edit one or type your own, and press Enter. Press Enter again to run the same command again.",
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    history: {
      type: "text", label: "Commands that changed files", default: "", maxLength: HISTORY_MAX, size: 22,
      parse: (t) => historyOf(t).join("; "),
      check: (t) => (historyOf(t).every((c) => runLine(c).kind === "line") ? null : "each entry is a command this figure shows, separated by ;"),
      detail: "Each command that writes a file is kept here and run again first, so the next command finds the files as they were left. Clear it to start over with the twenty sample files.",
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: 1 the streams connected, 2 the programs run */
    shown: { type: "int", min: 0, max: LAST, default: 0, hidden: true },
  },

  legend: [
    { token: "stdin", label: "0 stdin", mark: "line" },
    { token: "stdout", label: "1 stdout", mark: "line" },
    { token: "stderr", label: "2 stderr", mark: "line" },
  ],

  compute: ({ params }) => stateOf(params),

  animation: {
    stepLabel: "Next step",
    stepTitle: "First the shell connects the streams; then the programs run",
    runLabel: "Run",
    runTitle: "Connect the streams, then run the programs",

    init: ({ params, state, fromScratch }) => {
      if (state.R.kind === "refuse") return { k: 0, t: 0, hold: 0, done: true };
      const k = fromScratch ? 0 : Math.min(LAST, Math.max(0, Number(params.shown) || 0));
      return { k, t: k === 2 ? state.tl.T : k === 1 ? SETUP : 0, hold: 0, done: k >= LAST };
    },

    /* the frame that begins a step also moves it on; a run pauses between the two */
    advance: (anim, { dt, params, state }) => {
      if (state.R.kind === "refuse") { anim.done = true; return false; }
      const x = SPEEDS[params.speed]?.x ?? 1;
      if (anim.k === 0 || anim.t >= durOf(state, anim.k)) {
        if (anim.k >= LAST) { anim.done = true; return false; }
        if (anim.mode !== "step" && anim.k > 0 && anim.hold < PAUSE) { anim.hold += dt * x; return true; }
        anim.k += 1; anim.t = 0; anim.hold = 0;
      }
      const dur = durOf(state, anim.k);
      anim.t = Math.min(dur, anim.t + dt * x);
      if (anim.t < dur) return true;
      if (anim.k >= LAST) { anim.done = true; return false; }
      return anim.mode !== "step";
    },
  },

  draw: (args) => drawFigure(args),

  summary: ({ params, state, anim }) => {
    const { R } = state, k = anim ? anim.k : 0;
    if (R.kind === "refuse") return `${params.cmd}: not shown. ${R.reason}`;
    if (k === 0) return `${params.cmd}: nothing connected yet.`;
    const where = R.setup.map((s) => s.note ?? s.fail).join("; ") || "every stream to the keyboard and the screen";
    if (k === 1 || (anim && anim.t < state.tl.T)) return `${params.cmd}: the shell connects the streams: ${where}.`;
    const on = (term) => R.screen.filter((x) => x.term === term).length;
    return `${params.cmd}: ${where}. ${on(1)} lines reached the screen on stdout and ${on(2)} on stderr.`;
  },
});
