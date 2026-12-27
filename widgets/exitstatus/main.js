/* exitstatus — slot 19, "Exit Status: Success, Failure, && and ||".
 * DRAFT 2026-12-27, for Linux notebooks 08-3 (Scripting: Conditionals), its
 * command chaining with && and ||, and 08-5 (Scripting: Functions), its exit
 * status, return and $?.
 *
 * The misconception: A && B || C is if … else. Every command ends with an exit
 * status, 0 for success and anything else for failure, and $? holds the status
 * of the last command that RAN. && runs the next command only if $? is 0, ||
 * only if it is not, ; whatever it is, and a skipped command sets nothing. So
 * the || at the end reads whichever of A or B ran last, and C runs when B
 * fails too: [[ -f variants.txt ]] && grep -c BRCA1 variants.txt || echo "No
 * variants file" prints "No variants file" for a file that is there, because
 * grep's "no match" is a status of 1.
 *
 * Designed in `_lab/exitstatus-mock.html`, every call the recommendation
 * (catalogue § Slot 19):
 *   1. && || ; and if … elif … else … fi; $? and saving it; [[ ]] and [ ]
 *      tests; is_even; echo true false mkdir rmdir cd ls cat grep touch rm;
 *      the rest refused by name;
 *   2. one command line; each part between semicolons on a row of its own;
 *      22 examples in eight groups;
 *   3. a fixed working directory drawn at the top, every line starting from
 *      it, what the line changes shown as it happens;
 *   4. a box per command, its status under it once run, a skipped one greyed
 *      and dashed; $? in a box of its own; the output as a terminal;
 *   5. one step per command, run or skipped, the sentence naming the rule;
 *   6. the number alone under the box, its meaning in the sentence;
 *   7. if … else beside && … || among the examples;
 *   8. two new roles, --c-success and --c-failure; output in --c-stdout and
 *      --c-stderr; the command now in --c-highlight;
 *   9. opens on the failing mkdir with && and ||, at step 0;
 *  10. the title.
 *
 * compute() runs the line once (model.js, checked against bash in
 * _lab/exitstatus-verify.mjs); the animation is a clock over the commands.
 */
import { defineWidget } from "../core/index.js";
import { PRESETS, MAX_LINE, evaluate } from "./model.js";
import { stateOf, durOf, drawFigure, layout, sentence, nameOf } from "./figure.js";

const PAUSE = 450;   // between steps, when running
const DEFAULT = 3;   // mkdir /my_directory && echo … || echo …

defineWidget({
  slug: "exitstatus",
  status: "draft",
  title: "Exit Status: Success, Failure, && and ||",
  subtitle:
    "Every command ends with an exit status: 0 for success, any other number for failure. $? holds the status "
    + "of the last command that ran. && runs the next command only if that status is 0, || only if it is not, "
    + "and ; in either case. A command that is skipped does not change $?.",
  layout: "side",
  height: (v) => layout(stateOf(v), v.w ?? 760).H,

  params: {
    line: {
      type: "text", label: "Command line", default: PRESETS[DEFAULT].line, maxLength: MAX_LINE, size: 24,
      examples: PRESETS.map((p) => ({ value: p.line, group: p.group })),
      examplesLabel: "Example", ownLabel: "(your own)",
      parse: (t) => t.trim(),
      check: (t) => evaluate(t.trim()).error ?? null,
      detail: "Commands: echo, true, false, mkdir, rmdir, cd, ls, cat, grep, touch, rm, is_even N, [[ ]] tests "
        + "and NAME=value. A ; works as a new line. Edit the line or type your own, and press Enter.",
    },
    /* authoring escape hatch, first render only: commands already shown */
    shown: { type: "int", min: 0, max: 10, default: 0, hidden: true },
  },

  legend: ({ params }) => (stateOf(params).ok ? [
    { token: "success", label: "Exit status 0: success", mark: "bar" },
    { token: "failure", label: "Any other status: failure", mark: "bar" },
    { token: "highlight", label: "The command now", mark: "line" },
    { token: "stdout", label: "Output", mark: "line" },
    { token: "stderr", label: "Error message", mark: "line" },
  ] : []),

  compute: ({ params }) => stateOf(params),

  animation: {
    stepLabel: "Next step",
    stepTitle: "Run or skip the next command",
    runLabel: "Run",
    runTitle: "Go through the whole line, one command at a time",

    init: ({ params, state, fromScratch }) => {
      if (!state.ok) return { k: 0, t: 0, hold: 0, done: true };
      const k = fromScratch ? 0 : Math.min(state.n, Math.max(0, Number(params.shown) || 0));
      return { k, t: durOf(state, k), hold: 0, done: k >= state.n };
    },

    /* the frame that begins a step also moves it on; a run pauses between steps */
    advance: (anim, { dt, state }) => {
      if (!state.ok) { anim.done = true; return false; }
      if (anim.t >= durOf(state, anim.k)) {
        if (anim.k >= state.n) { anim.done = true; return false; }
        if (anim.mode !== "step" && anim.k > 0 && anim.hold < PAUSE) { anim.hold += dt; return true; }
        anim.k += 1; anim.t = 0; anim.hold = 0;
      }
      anim.t = Math.min(durOf(state, anim.k), anim.t + dt);
      if (anim.t < durOf(state, anim.k)) return true;
      if (anim.k >= state.n) { anim.done = true; return false; }
      return anim.mode !== "step";
    },
  },

  draw: (args) => drawFigure(args),

  summary: ({ params, state: S, anim }) => {
    const line = String(params.line ?? "").trim();
    if (!S.ok) return `${line}: not run. ${S.error}`;
    const k = anim ? anim.k : S.n;
    if (k < S.n) return `${line}: step ${k} of ${S.n}. ${sentence(S, k)}`;
    const ran = S.events.filter((e) => e.ran).map((e) => `${nameOf(e.cmd)} ${e.status}`);
    return `${line}: ran ${ran.join(", ")}; $? is ${S.status}. ${S.point}`;
  },
});
