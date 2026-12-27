#!/usr/bin/env node
/* What widget 18's string operations give, asserted with no browser.

   The reference is bash itself: strings-reference.json holds what bash 5.2
   printed for every example and 39 edge cases (strings-bash.mjs asks it again
   when strings-cases.mjs changes), and the model must give exactly that. Then
   a second implementation, which matches by turning the pattern into a
   regular expression instead of walking it, must agree with the model on
   every operation over thousands of seeded random values and patterns; the
   refusals are named; the examples say nothing a lesson or notebook would;
   and last the figure is drawn for every example at every step and width
   against a canvas that records where it writes, inside the height layout()
   reserved. Run by `npm test` (scripts/verify.mjs). */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeRng } from "../core/rng.js";
import { PRESETS, OP_INFO, evaluate, compile, run, parseExpansion } from "../strings/model.js";
import { CASES } from "./strings-cases.mjs";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };

/* ---- 1. what bash printed ---- */
const ref = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "strings-reference.json"), "utf8"));
check("the reference holds every case, in order (rerun strings-bash.mjs after editing the cases)",
  ref.cases.length === CASES.length && ref.cases.every((c, i) => c.assign === CASES[i][0] && c.exp === CASES[i][1]));
check(`the reference came from bash 5 (${ref.bash})`, /^5\./.test(ref.bash));
for (const c of ref.cases) {
  const r = evaluate(c.assign, c.exp);
  check(`${c.assign}; ${c.exp} is drawn, not refused`, !r.error);
  if (!r.error) check(`${c.assign}; ${c.exp} gives "${c.result}" as bash did (model: "${r.R.result}")`, r.R.result === c.result);
}

/* ---- 2. a second implementation, by regular expression ---- */
function toRegex(pat) {
  let out = "", q = null;
  for (let i = 0; i < pat.length; i += 1) {
    const c = pat[i];
    if (q) { if (c === q) q = null; else out += esc(c); continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === "\\") { out += esc(pat[++i]); continue; }
    if (c === "*") { out += "[\\s\\S]*"; continue; }
    if (c === "?") { out += "[\\s\\S]"; continue; }
    if (c === "[") {
      const j = pat.indexOf("]", i + 2);
      if (j < 0) { out += "\\["; continue; }
      let body = pat.slice(i + 1, j), neg = false;
      if (body[0] === "!" || body[0] === "^") { neg = true; body = body.slice(1); }
      out += `[${neg ? "^" : ""}${body.replace(/[\\\]^]/g, "\\$&")}]`;
      i = j; continue;
    }
    out += esc(c);
  }
  return out;
}
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
function second(value, op, pat, rep) {
  const re = new RegExp(`^(?:${toRegex(pat)})$`);
  const n = value.length;
  if (op === "#" || op === "##") {
    const ok = []; for (let i = 0; i <= n; i += 1) if (re.test(value.slice(0, i))) ok.push(i);
    if (!ok.length) return value;
    return value.slice(op === "#" ? ok[0] : ok.at(-1));
  }
  if (op === "%" || op === "%%") {
    const ok = []; for (let i = n; i >= 0; i -= 1) if (re.test(value.slice(i))) ok.push(i);
    if (!ok.length) return value;
    return value.slice(0, op === "%" ? ok[0] : ok.at(-1));
  }
  let out = "", p = 0, done = false;
  while (p < n) {
    let e = -1;
    if (!done) for (let j = n; j > p; j -= 1) if (re.test(value.slice(p, j))) { e = j; break; }
    if (e > p) { out += rep; p = e; if (op === "/") done = true; } else { out += value[p]; p += 1; }
  }
  return out;
}
const rng = makeRng(18);
const pick = (xs) => xs[Math.floor(rng.next() * xs.length)];
const ALPH = ["a", "b", "_", ".", "/", "1", "2"];
const PIECES = ["a", "b", "_", ".", "/", "1", "*", "*", "?", "[ab]", "[!a]", "[0-9]", "\\*", '"."'];
let agreed = 0, compared = 0;
for (let trial = 0; trial < 4000; trial += 1) {
  const value = Array.from({ length: 1 + Math.floor(rng.next() * 12) }, () => pick(ALPH)).join("");
  const pat = Array.from({ length: Math.floor(rng.next() * 4) }, () => pick(PIECES)).join("");
  const op = pick(["#", "##", "%", "%%", "/", "//"]);
  const rep = op.startsWith("/") ? pick(["", "X", "-"]) : null;
  const exp = op.startsWith("/") ? `\${V${op}${pat}/${rep}}` : `\${V${op}${pat}}`;
  if (op.startsWith("/") && pat.includes("/")) continue;   // a / in the pattern would end it
  const r = evaluate(`V="${value}"`, exp);
  if (r.error) { check(`${exp} on ${value} is drawn (${r.error})`, false); continue; }
  compared += 1;
  const s = second(value, op, pat, rep ?? "");
  if (s === r.R.result) agreed += 1; else check(`second implementation: ${exp} on "${value}" gives "${s}", model "${r.R.result}"`, false);
}
check(`the second implementation agrees on every one of ${compared} random operations`, agreed === compared && compared > 3000);

/* the matches the figure draws are exactly the tries that match, and the one used is at the right end */
for (const p of PRESETS) {
  const { E, R } = evaluate(p.assign, p.exp);
  if (R.kind !== "prefix" && R.kind !== "suffix") continue;
  const ok = R.tries.filter((t) => t.ok);
  check(`${p.exp}: tries every ${R.kind} once`, R.tries.length === evaluate(p.assign, p.exp).A.value.length + 1);
  if (ok.length) check(`${p.exp}: uses the ${OP_INFO[E.op].which}`, R.chosen[0] === (OP_INFO[E.op].which === "shortest" ? ok[0] : ok.at(-1)));
}

/* ---- 3. the examples' sentences ---- */
const byExp = (e) => PRESETS.find((p) => p.exp === e);
const nMatch = (e) => { const p = byExp(e), { R } = evaluate(p.assign, p.exp); return R.tries.filter((t) => t.ok && (R.kind !== "replace" || t.end > t.start)).length; };
check("#*_ and ##*_ see two prefixes", nMatch("${FULL_NAME#*_}") === 2 && nMatch("${FULL_NAME##*_}") === 2);
check("%.* and %%.* see two suffixes", nMatch("${FULL_NAME%.*}") === 2 && nMatch("${FULL_NAME%%.*}") === 2);
check("#TUMOR_ and %.fastq match nothing", nMatch("${FULL_NAME#TUMOR_}") === 0 && nMatch("${FULL_NAME%.fastq}") === 0);
check("#*/ on the path sees four prefixes, one per /", nMatch("${READS#*/}") === 4);
check("the groups come in teaching order, each once", (() => { const g = PRESETS.map((p) => p.group).filter((x, i, a) => a[i - 1] !== x); return new Set(g).size === g.length && g.length === 6; })());
check("every example ends with what to notice", PRESETS.every((p) => p.point.length > 20 && /[.]$/.test(p.point)));
check("no lesson or notebook named in the examples", PRESETS.every((p) => !/notebook|lesson|exercise/i.test(p.point + p.group)));

/* ---- 4. refusals, by name ---- */
const refuse = [
  ["X=abc", "${#X}", /length/], ["X=abc", "${X^^}", /case/], ["X=abc", "${X:-d}", /Default/], ["X=abc", "${X/#a/b}", /Anchored/],
  ["X=abc", "${X: -1}", /end/], ["X=abc", "${X/b/&}", /&/], ["X=abc", "${X#$Y}", /variable/], ["X=abc", "${Y#a}", /set above is X/],
  ["X=abc", "${X:#a}", /operand expected/], ["X=abc", "$X", /starting \$\{/], ["X=abc", "${X!a}", /not one of/], ["X=abc", "${X#!(a)}", /Extended/],
  ["X=abc", '${X#"a}', /not closed/], ["X=abc", "${X#a\\}", /escapes nothing/], ["X=abc", "${X#[[:space:]]}", /classes/],
  ["NAME=Alice Chan", "${NAME}", /runs Chan as a command/], ["X=a$b", "${X}", /plain text/], ["1X=a", "${X}", /NAME=value/],
  [`X="${"a".repeat(49)}"`, "${X}", /at most 48/], ['X=""', "${X}", /at least one/],
];
for (const [a, e, re] of refuse) {
  const r = evaluate(a, e);
  check(`${a}; ${e} is refused saying ${re}`, !!r.error && re.test(r.error));
}
check("the colon in ${V:#…} is named as bash's error with the fix", /Leave the colon out: \$\{X#a\}/.test(evaluate("X=abc", "${X:#a}").error));
check("a pattern's pieces name themselves", compile("*_[0-9]?").tokens.map((t) => t.t).join() === "star,lit,set,one");
check("a quoted wildcard is itself", compile('"*"').tokens[0].t === "lit" && run("a*", parseExpansion('${X%"*"}', "X")).result === "a");

/* ---- 5. the figure draws every example at every step, inside its height ---- */
const { layout, drawFigure, stateOf, durOf, RESULT } = await import("../strings/figure.js");
let drawn = [], maxY = 0, maxX = 0;
const ctx = new Proxy({}, {
  get(o, key) {
    if (key === "measureText") return (str) => ({ width: String(str).length * 7 });
    if (key === "fillText") return (str, x, y) => { drawn.push(String(str)); maxY = Math.max(maxY, y); if (o.textAlign === "left") maxX = Math.max(maxX, x + String(str).length * 7); };
    if (key === "roundRect") return (x, y, w, h) => { maxY = Math.max(maxY, y + h); };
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
  { assign: 'FULL_NAME="SAMPLE_TUMOR_001.fastq.gz"', exp: "${FULL_NAME#*}" },
  { assign: 'FULL_NAME="SAMPLE_TUMOR_001.fastq.gz"', exp: "${FULL_NAME##*}" },
  { assign: 'FULL_NAME="SAMPLE_TUMOR_001.fastq.gz"', exp: "${FULL_NAME}" },
  { assign: 'FULL_NAME="SAMPLE_TUMOR_001.fastq.gz"', exp: "${FULL_NAME:#*_}" },
  { assign: 'FILE="SAMPLE001.fastq.gz"', exp: "${FILE:30}" },
  { assign: `X="${"ab_".repeat(16)}"`, exp: "${X//_/-}" },
  { assign: `X="${"ab_".repeat(16)}"`, exp: "${X%_*}" },
];
for (const v of [...PRESETS.map((p) => ({ assign: p.assign, exp: p.exp })), ...typed]) {
  const S = stateOf(v);
  for (const w of [360, 560, 780]) {
    const G = layout(S, w, v, TOK);
    for (let k = 0; k <= S.n; k += 1) {
      for (const t of k ? [0, durOf(S, k) / 2, durOf(S, k)] : [0]) {
        drawn = []; maxY = 0; maxX = 0;
        const name = `${v.exp} at ${w}px, step ${k}, ${t} ms`;
        try { drawFigure({ ctx, colors: TOK, w, params: v, state: S, anim: { k, t, mode: "step" } }); } catch (e) { check(`${name}: draws (${e.message})`, false); continue; }
        check(`${name}: stays inside the ${G.H}px reserved (reached ${Math.round(maxY)})`, maxY <= G.H);
        if (S.ok && k === S.n && t === RESULT) {
          check(`${name}: says what to notice`, drawn.some((x) => S.point.startsWith(x.split(" ").slice(0, 3).join(" "))));
          check(`${name}: says the variable is unchanged`, drawn.join(" ").includes(`${S.A.name} still holds`));
        }
      }
    }
    if (!S.ok) check(`${v.exp} at ${w}px: shows the refusal`, drawn.some((x) => S.error.startsWith(x.split(" ").slice(0, 3).join(" "))));
  }
}
check("the example the widget opens on is drawn whole at 780px with no label past the edge", (() => {
  const v = PRESETS[1], S = stateOf(v); maxX = 0;
  drawFigure({ ctx, colors: TOK, w: 780, params: v, state: S, anim: { k: S.n, t: RESULT, mode: "step" } });
  return maxX <= 780 - 12 + 1;
})());

console.log(`strings: ${checks} checks, ${failed} failed`);
if (failed) process.exit(1);
