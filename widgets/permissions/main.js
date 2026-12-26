/* permissions — slot 16, "File Permissions: Owner, Group and Others".
 * DRAFT 2026-12-26, for Linux notebook 02 (Files and Permissions), its
 * Permissions section: the three classes, r w x on files and directories, the
 * ten characters of `ls -l`, chmod both ways, and what chown cannot do.
 *
 * The misconception: a permission is a property of a file. Whether a command
 * works depends on who is typing, on the ONE class that person falls in (the
 * first that matches, never the most generous), and on every directory between
 * them and the file. Creating or deleting a file changes its directory, so the
 * file's own letters are not checked at all. Students meet this as "Permission
 * denied" on a file they have just made readable, or as a labmate deleting a
 * file they could not change.
 *
 * Designed in `_lab/permissions-mock.html`, every call the recommendation
 * (catalogue § Slot 16):
 *   1. the notebook's permissions section and `id`, against a shared project
 *      directory;
 *   2. three people: user (the notebook's own `id`), amy (a labmate, in
 *      mscphm) and bob (another lab, in biostat);
 *   3. the path as a row of boxes, one press per check;
 *   4. creating and deleting: the directory's w and x checked, the file drawn
 *      dashed and marked "not checked";
 *   5. chmod: the nine bits before and after, as r w x worth 4 2 1;
 *   6. the files listed under the figure; commands that changed them kept in
 *      `history` (core's `alsoSets`), and Enter runs the same command again;
 *   7. a private home for each person and /project/cohort, drwxrwx--- for
 *      mscphm;
 *   8. id, whoami, pwd, ls [-l] [-h], cat, cd, echo > and >>, rm [-f], mkdir,
 *      chmod, chown, chgrp, running a script; anything else refused by name;
 *   9. two new roles, --c-granted and --c-denied;
 *  10. 31 examples in five groups, each setting the person, the command and
 *      the commands run before it (core's example `sets`, added for this);
 *  11. the title.
 *
 * The model (model.js) prints what Linux prints: 134 commands, every example
 * among them, were run in an ubuntu:24.04 container with these people and
 * files, and _lab/permissions-verify.mjs asserts the model against them.
 */
import { defineWidget } from "../core/index.js";
import { PEOPLE, PRESETS, runLine, replay, historyOf, historyText, keeps } from "./model.js";
import { STEP, stateOf, layout, drawFigure, shortDir } from "./figure.js";

const HISTORY_MAX = 600;

/* The command on screen, kept if it changed something, when the reader moves
   on to another command or another person. Kept from the state it ran on, so
   a link that arrives with a command already showing keeps it too. */
function keepCurrent(values) {
  const S = stateOf(values);
  if (!keeps(S.R)) return null;
  const h = historyText([...historyOf(values.history), { who: values.who, line: S.cmd }]);
  return h.length > HISTORY_MAX ? null : { history: h };
}

defineWidget({
  slug: "permissions",
  title: "File Permissions: Owner, Group and Others",
  subtitle:
    "Every file and directory has an owner, a group and nine permission letters: r, w and x for the owner, "
    + "for the group, and for everyone else. Linux uses one set of three, the first that fits the person "
    + "typing, and checks every directory on the way to the file.",
  layout: "side",
  status: "draft",
  height: (v) => layout(stateOf(v), v.w ?? 760).H,

  params: {
    who: {
      type: "segmented", label: "Who is typing",
      options: [
        { value: "user", label: "user", qual: "you" },
        { value: "amy", label: "amy", qual: "labmate" },
        { value: "bob", label: "bob", qual: "other lab" },
      ],
      default: "user",
      alsoSets: (_, values) => keepCurrent(values),
      detail: "user is in the groups mscphm, sudo and pbsgroup; amy, in the same lab, is in mscphm; bob, from another lab, is in biostat.",
    },
    cmd: {
      type: "text", label: "Command", default: "id", maxLength: 120, size: 22,
      /* three examples are amy's `cat /home/user/hello.txt`, so a label
         names the last command run before it, the one that tells them apart */
      examples: PRESETS.map((p) => ({
        value: p.line, group: p.group, sets: { who: p.who, history: p.history },
        label: `${p.who}$ ${p.line}${p.history ? `  (after ${historyOf(p.history).at(-1).line})` : ""}`,
      })),
      examplesLabel: "Example", ownLabel: "(your own command)",
      parse: (t) => t.trim(),
      check: (t, values) => { const R = runLine(values.who, t.trim(), replay(historyOf(values.history))); return R.kind === "refuse" ? R.reason : null; },
      alsoSets: (_, values) => keepCurrent(values),
      rerun: true,
      detail: "Each example sets who is typing and what was run before it. Edit one or type your own, and press Enter.",
    },
    history: {
      type: "text", label: "Commands that changed files", default: "", maxLength: HISTORY_MAX, size: 22,
      parse: (t) => historyText(historyOf(t)),
      check: (t) => {
        const h = historyOf(t);
        let st = null;
        for (const e of h) {
          if (!PEOPLE[e.who]) return "each entry is a person, $, and a command: user$ chmod 600 hello.txt";
          const r = runLine(e.who, e.line, st ?? undefined);
          if (r.kind === "refuse") return `${e.who}$ ${e.line}: ${r.reason}`;
          st = r.state;
        }
        return null;
      },
      detail: "Each command that changed a file or a directory is kept here and run again first, in order, so the next command finds the files as they were left. Clear it to start over.",
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: how many steps are shown,
       the checks and then the result */
    shown: { type: "int", min: 0, max: 40, default: 0, hidden: true },
  },

  legend: [
    { token: "granted", label: "Check passed", mark: "dot" },
    { token: "denied", label: "Check refused", mark: "dot" },
    { token: "highlight", label: "The three letters that apply", mark: "line" },
    { token: "stderr", label: "An error message", mark: "line" },
  ],

  compute: ({ params }) => stateOf(params),

  animation: {
    stepLabel: "Next check",
    stepTitle: "Make the next check Linux makes on the way to an answer",
    runLabel: "Run",
    runTitle: "Make every check in turn, then show what the command printed",

    init: ({ params, state, fromScratch }) => {
      if (state.R.kind !== "run") return { k: 0, t: 0, done: true };
      const k = fromScratch ? 0 : Math.min(state.n, Math.max(0, Number(params.shown) || 0));
      return { k, t: k ? STEP : 0, done: k >= state.n };
    },

    /* the frame that begins a step also moves it on */
    advance: (anim, { dt, state }) => {
      if (state.R.kind !== "run") { anim.done = true; return false; }
      if (anim.k === 0 || anim.t >= STEP) {
        if (anim.k >= state.n) { anim.done = true; return false; }
        anim.k += 1; anim.t = 0;
      }
      anim.t = Math.min(STEP, anim.t + dt);
      if (anim.t < STEP) return true;
      if (anim.k >= state.n) { anim.done = true; return false; }
      return anim.mode !== "step";
    },
  },

  draw: (args) => drawFigure(args),

  summary: ({ params, state: S, anim }) => {
    const { R } = S, k = anim ? anim.k : 0, head = `${S.who}$ ${S.cmd}`;
    if (R.kind !== "run") return `${head}: not shown. ${R.reason}`;
    const said = R.checks.slice(0, k).map((c) => `${c.path} ${c.ok ? "allows" : "refuses"} ${c.need === "owner" ? "it, by ownership" : c.need} (${c.why})`);
    if (k < S.n) return `${head}: ${k} of ${R.checks.length} checks made${said.length ? `: ${said.join("; ")}` : ""}.`;
    const printed = [...R.err, ...R.out];
    return `${head}: ${said.join("; ") || "no checks"}. ${printed.length ? `Printed: ${printed.join(" / ")}` : "Nothing printed"}. Now in ${shortDir(S.who, R.state.cwd[S.who])}.`;
  },
});
