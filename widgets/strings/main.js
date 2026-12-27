/* strings — slot 18, "String Operations: Prefixes, Suffixes and Patterns".
 * DRAFT 2026-12-26, for Linux notebook 08-2 (Scripting: Variables, Parameters
 * and Operators), its string operations: ${V:START:LENGTH}, removing a prefix
 * (#, ##) or a suffix (%, %%), and replacing (/, //).
 *
 * The misconception: # removes the text written after it. The text is a
 * pattern, the same wildcards as on the command line, and # and % only ever
 * try the value's prefixes or suffixes, whole. A pattern with * can match
 * several of them, and the operator picks: one sign the shortest, two the
 * longest. So ${FILE%.*} leaves .fastq behind, the shortest prefix of a path ending
 * in / is its first slash alone, and ${FULL_NAME#TUMOR_} does nothing though
 * TUMOR_ is in the value.
 *
 * Designed in `_lab/strings-mock.html`, every call the recommendation
 * (catalogue § Slot 18):
 *   1. the notebook's seven forms with * ? [...] and quoting; what is not
 *      drawn is refused by name, the notebook's ${V:#…} with bash's error;
 *   2. two lines as a script writes them, the assignment and the expansion,
 *      and 22 examples in six groups that set both (core's keyed examples);
 *   3. the value as numbered characters, the pattern as named pieces, a
 *      bracket under every match, the result as a row below;
 *   4. four steps: read the pattern, find the matches, use one, the result;
 *      three for a slice, one with no operation;
 *   5. tries that fail counted, not drawn; more than seven matches shown as
 *      the first three, a gap and the last three, the one used always at an end;
 *   6. no match: where the pattern does match inside the value, dashed;
 *   7. the variable still holds its value, said under the result;
 *   8. two new roles, --c-matched and --c-replacement; the match used in
 *      --c-highlight;
 *   9. the notebook's values and one path; any value up to 48 characters;
 *  10. the title.
 *
 * compute() evaluates the two lines once (model.js, checked against bash in
 * _lab/strings-verify.mjs); the animation is a clock over the steps.
 */
import { defineWidget } from "../core/index.js";
import { PRESETS, parseAssign, MAX_VALUE } from "./model.js";
import { stateOf, durOf, layout, drawFigure, stepWords } from "./figure.js";

const PAUSE = 450;   // between steps, when running

defineWidget({
  slug: "strings",
  status: "draft",
  title: "String Operations: Prefixes, Suffixes and Patterns",
  subtitle:
    "Parameter expansions such as ${NAME#pattern} produce a new string from a variable's value, which is left "
    + "unchanged. The pattern uses the same wildcards as filename matching. # removes the shortest matching "
    + "prefix and ## the longest; % and %% do the same for suffixes.",
  layout: "side",
  height: (v) => layout(stateOf(v), v.w ?? 760, v).H,

  params: {
    assign: {
      type: "text", label: "Variable", default: PRESETS[1].assign, maxLength: MAX_VALUE + 40, size: 22,
      /* an example is a value AND an expansion, and three share an expansion's
         value, so each entry carries the expansion too and the list is keyed */
      examples: PRESETS.map((p) => ({ value: p.assign, label: p.exp, group: p.group, sets: { exp: p.exp } })),
      examplesLabel: "Example", ownLabel: "(your own)",
      parse: (t) => t.trim(),
      check: (t) => parseAssign(t).error ?? null,
      detail: "Each example sets the variable and the expansion. Edit either line, or type your own, and press Enter.",
    },
    exp: {
      type: "text", label: "Expansion", default: PRESETS[1].exp, maxLength: 80, size: 22,
      parse: (t) => t.trim(),
      check: (t, values) => { const S = stateOf({ ...values, exp: t.trim() }); return !S.ok && S.where === "exp" ? S.error : null; },
      detail: "One of ${NAME#pattern}, ##, %, %%, ${NAME/pattern/text}, // or ${NAME:start:length}.",
    },
    /* authoring escape hatch, first render only: steps already shown */
    shown: { type: "int", min: 0, max: 4, default: 0, hidden: true },
  },

  legend: ({ params }) => {
    const S = stateOf(params);
    if (!S.ok || S.R.kind === "none") return [];
    if (S.R.kind === "slice") return [{ token: "highlight", label: "The characters taken", mark: "bar" }];
    if (S.R.kind === "replace") return [
      { token: "matched", label: "Matched by the pattern: replaced", mark: "bar" },
      { token: "replacement", label: "Put in by the replacement", mark: "bar" },
      { token: "highlight", label: "The match used", mark: "line" },
    ];
    return [
      { token: "matched", label: "Matched by the pattern: removed", mark: "bar" },
      { token: "highlight", label: "The match used", mark: "line" },
    ];
  },

  compute: ({ params }) => stateOf(params),

  animation: {
    stepLabel: "Next step",
    stepTitle: "Show the next thing bash does",
    runLabel: "Run",
    runTitle: "Show every step to the result",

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
    const line = `${params.assign}; RESULT=${params.exp}`;
    if (!S.ok) return `${line}: not shown. ${S.error}`;
    const k = anim ? anim.k : S.n;
    if (k < S.n) return `${line}: step ${k} of ${S.n}${k ? `, ${stepWords(S, k).toLowerCase()}` : ""}.`;
    return `${line}: RESULT is "${S.R.result}". ${S.point}`;
  },
});
