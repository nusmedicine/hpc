#!/usr/bin/env node
/* What widget 19's command lines do, asserted with no browser.

   The reference is bash itself: exitstatus-reference.json holds what bash 5.2
   and GNU coreutils printed, in order and to which stream, and the line's
   final status, for every example, 82 hand-written cases and 200 seeded
   random lines (exitstatus-bash.mjs asks again when exitstatus-cases.mjs
   changes). The model must give exactly that. Then the rules the figure
   draws are checked on the model's own trace: every command reached once, in
   the order written; a skipped command leaves $? as it was; && and || decide
   from $? and nothing else. Then the examples' sentences, the refusals, and
   last the figure, drawn for every example at every step and width against a
   canvas that records where it writes, inside the height layout() reserved.
   Run by `npm test` (scripts/verify.mjs). */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PRESETS, evaluate, commandsOf } from "../exitstatus/model.js";
import { CASES, RANDOM } from "./exitstatus-cases.mjs";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };

/* ---- 1. what bash printed ---- */
const ref = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "exitstatus-reference.json"), "utf8"));
check("the reference holds every case, in order (rerun exitstatus-bash.mjs after editing the cases)",
  ref.cases.length === CASES.length && ref.cases.every((c, i) => c.line === CASES[i]));
check(`the reference came from bash 5 (${ref.bash})`, /bash, version 5\./.test(ref.bash));
check("200 random lines are among the cases", RANDOM.length === 200);
for (const c of ref.cases) {
  const r = evaluate(c.line);
  check(`${c.line}: run, not refused`, !r.error);
  if (r.error) continue;
  const both = r.out.map((o) => o.text), out = r.out.filter((o) => o.s === "out").map((o) => o.text);
  check(`${c.line}: prints what bash printed, in order`, JSON.stringify(both) === JSON.stringify(c.both));
  check(`${c.line}: the same lines go to stdout as in bash`, JSON.stringify(out) === JSON.stringify(c.out));
  check(`${c.line}: ends with status ${c.status} as bash did (model ${r.status})`, r.status === c.status);
}

/* ---- 2. the rules, on the model's own trace ---- */
for (const line of CASES) {
  const r = evaluate(line);
  if (r.error) continue;
  const cmds = commandsOf(r.items);
  check(`${line}: every command is one step, in the order written`,
    r.events.length === cmds.length && r.events.every((e, j) => e.cmd === cmds[j]));
  let q = 0, sound = true;
  for (const e of r.events) {
    if (e.before !== q && !(e.why.via === ";" || e.why.via === "start")) {
      /* an if with no else that took no part resets $? to 0 between two events */
      if (!(e.before === 0)) sound = false;
    }
    q = e.before;
    if (e.why.via === "&&" && e.ran !== (e.before === 0) && !e.why.skip) sound = false;
    if (e.why.via === "||" && e.ran !== (e.before !== 0) && !e.why.skip) sound = false;
    if (e.ran) q = e.status;
  }
  check(`${line}: && runs only on 0, || only on anything else, and a skip changes nothing`, sound);
  const last = r.events.filter((e) => e.ran).at(-1);
  check(`${line}: the line's status is the last command's, unless it ends in an if that took no part`,
    r.status === last.status || (r.status === 0 && r.items.at(-1).kind === "if"));
}

/* ---- 3. the examples ---- */
const ex = (start) => evaluate(PRESETS.find((p) => p.line.startsWith(start)).line);
const outOf = (r) => r.out.map((o) => o.text);
const brca = ex("[[ -f variants.txt ]] && grep -c BRCA1");
check("the BRCA1 line prints 0 and then No variants file", JSON.stringify(outOf(brca)) === JSON.stringify(["0", "No variants file"]));
check("the BRCA1 line runs all three commands", brca.events.every((e) => e.ran) && brca.events[1].status === 1);
const ifForm = ex("if [[ -f variants.txt ]]");
check("its if form skips the else part and ends with grep's 1", !ifForm.events[2].ran && ifForm.status === 1);
check("the TP53 line skips the echo", !ex("[[ -f variants.txt ]] && grep -c TP53").events[2].ran);
check("echo between is_even and $? prints 0", outOf(ex('is_even 5; echo "Function'))[1] === "0");
check("saving $? keeps is_even's 1", outOf(ex("is_even 5; IS_EVEN"))[1] === "1");
check("grep's three statuses are 0, 1 and 2", ["grep TP53 variants", "grep BRCA1", "grep TP53 missing"].map((s) => outOf(ex(s)).at(-1)).join() === "0,1,2");
check("cd results; ls lists project", outOf(ex("cd results; ls")).includes("variants.txt"));
check("cd results && ls skips ls", !ex("cd results && ls").events[1].ran);
check("mkdir results twice: the second fails", ex("mkdir results; mkdir").events[1].status === 1);
check("A || B && C: Done is printed after Failed", outOf(ex('mkdir /my_directory || echo "Failed"')).slice(1).join() === "Failed,Done");
check("every example runs", PRESETS.every((p) => !evaluate(p.line).error));
check("the groups come in teaching order, each once", (() => { const g = PRESETS.map((p) => p.group).filter((x, i, a) => a[i - 1] !== x); return new Set(g).size === g.length && g.length === 8; })());
check("every example ends with what to notice", PRESETS.every((p) => p.point.length > 20 && /[.]$/.test(p.point)));
check("no lesson or notebook named in the examples", PRESETS.every((p) => !/notebook|lesson|exercise/i.test(p.point + p.group)));

/* ---- 4. refusals, by name ---- */
const refuse = [
  ["echo a | wc", /pipe/], ["ls > out.txt", /Redirection/], ["sleep 1 &", /background/], ["ls *.txt", /Wildcards/],
  ["for f in a; do echo $f; done", /Loops/], ["exit 1", /end the shell/], ["return 1", /inside a function/],
  ["wc -l variants.txt", /command not found.*127/], ["NAME = x", /No spaces round =/], ["NAME=Alice Chan", /runs Chan as a command/],
  ['echo "abc', /never closed/], ["echo $(ls)", /substitution/], ["echo $1", /script or a function/], ["! true", /A ! before a command/],
  ["if true then echo x; fi", /syntax error/], ["if true; then echo x", /end with fi/], ["true &&", /syntax error/], ["&& true", /syntax error/],
  ["[[ -f variants.txt", /closing \]\]/], ["[ -f a && -f b ]", /use \[\[ \]\] to join/], ["[[ abc -lt 3 ]]", /whole numbers/],
  ["grep c.743 variants.txt", /plain text/], ["grep TP53", /needs a file/], ["ls -l", /no options/], ["cd /etc", /home directory/],
  ["cat", /wait for you to type/], ["is_even five", /whole number/], ["echo ${X#a}", /widget of their own/],
  [`echo ${"a".repeat(120)}`, /up to 120 characters/], ["true; true; true; true; true; true; true", /up to 6/], ["", /Type a command/],
];
for (const [line, re] of refuse) {
  const r = evaluate(line);
  check(`${line || "(empty)"} is refused saying ${re}`, !!r.error && re.test(r.error));
}

/* ---- 5. the figure draws every example at every step, inside its height ---- */
const { layout, drawFigure, stateOf, durOf, STEP } = await import("../exitstatus/figure.js");
let drawn = [], maxY = 0, maxX = 0;
const ctx = new Proxy({}, {
  get(o, key) {
    if (key === "measureText") return (str) => ({ width: String(str).length * 7 });
    if (key === "fillText") return (str, x, y) => { drawn.push(String(str)); maxY = Math.max(maxY, y); if (o.textAlign === "left") maxX = Math.max(maxX, x + String(str).length * 7); };
    if (key === "roundRect") return (x, y, w, h) => { maxY = Math.max(maxY, y + h); maxX = Math.max(maxX, x + w); };
    if (key in o) return o[key];
    return () => {};
  },
  set(o, key, v) { o[key] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const TOK = new Proxy({}, {
  get: (o, key) => (typeof key !== "string" ? undefined : key.startsWith("fs") ? "12px" : key === "font" || key === "mono" ? "monospace" : "#000"),
});
const typed = [
  "mkdir -p a/b && cd a/b && touch x.txt && ls; cd; ls",
  "cd samples && ls && cd .. && rmdir samples",
  "if false; then echo a; fi; echo $?",
  "is_even 5; if [[ $? -eq 0 ]]; then echo even; elif [[ 1 -eq 1 ]]; then echo mid; else echo odd; fi",
  'true && if [[ -d samples ]]; then echo "a directory"; fi && echo done',
  "rm variants.txt reference.fa; ls; touch a b c d e f g h; ls",
  "ls *.txt",
  RANDOM[0], RANDOM[1],
];
for (const line of [...PRESETS.map((p) => p.line), ...typed]) {
  const v = { line }, S = stateOf(v);
  for (const w of [360, 560, 780]) {
    const G = layout(S, w, TOK);
    for (let k = 0; k <= S.n; k += 1) {
      for (const t of k ? [0, durOf(S, k) / 2, durOf(S, k)] : [0]) {
        drawn = []; maxY = 0; maxX = 0;
        const name = `${line} at ${w}px, step ${k}, ${t} ms`;
        try { drawFigure({ ctx, colors: TOK, w, params: v, state: S, anim: { k, t, mode: "step" } }); } catch (e) { check(`${name}: draws (${e.message})`, false); continue; }
        check(`${name}: stays inside the ${G.H}px reserved (reached ${Math.round(maxY)})`, maxY <= G.H);
        check(`${name}: stays inside the width (reached ${Math.round(maxX)})`, maxX <= w - 12 + 1);
        if (S.ok && k === S.n && t === STEP) check(`${name}: says what to notice`, drawn.some((x) => S.point.startsWith(x.split(" ").slice(0, 3).join(" "))));
        if (S.ok && k === S.n && t === STEP) check(`${name}: ends with $?`, drawn.join(" ").includes(`$? is ${S.status}.`));
      }
    }
    if (!S.ok) check(`${line} at ${w}px: shows the refusal`, drawn.some((x) => S.error.startsWith(x.split(" ").slice(0, 3).join(" "))));
  }
}

console.log(`exitstatus: ${checks} checks, ${failed} failed`);
if (failed) process.exit(1);
