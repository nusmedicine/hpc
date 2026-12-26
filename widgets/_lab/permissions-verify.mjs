#!/usr/bin/env node
/* What widget 16's commands print and which checks they make, asserted with
   no browser and no shell.

   LINUX IS THE REFERENCE. 134 commands, every example among them, were run
   2026-12-25 in an ubuntu:24.04 container (coreutils 9.4, bash 5.2,
   LANG=C.UTF-8, `--network none`) set up by permissions-linux.sh: the three
   people and their groups, the eleven files with their owners and modes, and
   each case run as its person after the commands of its history, in a fresh
   copy of the files. The cases are the examples plus permissions-cases.mjs;
   what each printed on stdout and stderr is permissions-reference.json. Two
   differences are set aside there, not here: a terminal's `ls` prints in
   columns, so the runs used `ls -C`; and `bash -c` puts `line 1:` in its own
   messages, which was removed. Dates are masked: the container's clock is not
   the figure's.

   Then the rules the figure draws: only the first class that matches is
   used; a refused walk stops at its refusal; rm and a new name check the
   directory and never the file; chmod and chgrp check ownership, not a
   letter; refusals are named; every example runs, has something to notice,
   and is told apart from the others by its person and history. Last, the
   figure draws every reference command at every step. Run by `npm test`
   (scripts/verify.mjs). */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PEOPLE, PRESETS, runLine, replay, historyOf, historyText, keeps, initialState, classOf, modeString, parseMode } from "../permissions/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const here = dirname(fileURLToPath(import.meta.url));
const REF = JSON.parse(readFileSync(join(here, "permissions-reference.json"), "utf8"));
const run = (who, line, history = "") => runLine(who, line, replay(historyOf(history)));

/* ---- 1. what Linux printed ---- */
const mask = (l) => l.replace(/ [A-Z][a-z]{2} [ \d]\d \d\d:\d\d /, " DATE ");
check("the reference holds 134 commands", REF.length === 134);
for (const [who, line, history, out, err] of REF) {
  const r = run(who, line, history), name = `${who}$ ${line}${history ? `  [${history}]` : ""}`;
  check(`${name}: runs`, r.kind === "run");
  if (r.kind !== "run") continue;
  check(`${name}: stdout`, same(r.out.map(mask), out.map(mask)));
  /* the order of two messages on stderr is the order two files were tried, which no figure here depends on */
  check(`${name}: stderr`, same(r.err.map(mask).sort(), err.map(mask).sort()));
}
for (const p of PRESETS) {
  check(`${p.who}$ ${p.line}: an example is in the reference`, REF.some(([w, l, h]) => w === p.who && l === p.line && h === p.history));
}

/* ---- 2. the first class that matches is the only one ---- */
const st0 = initialState(), hello = st0.fs.get("/home/user/hello.txt"), samples = st0.fs.get("/project/cohort/samples.tsv");
check("user owns hello.txt: owner", classOf("user", hello) === "owner");
check("amy, in mscphm: group", classOf("amy", samples) === "group");
check("bob: others", classOf("bob", samples) === "others");
{
  const r = run("user", "cat hello.txt", "user$ chmod 044 hello.txt");
  const c = r.checks.at(-1);
  check("chmod 044: the owner is refused by the owner's letters", c.cls === "owner" && !c.ok && r.err.length === 1);
  check("chmod 044: the group and others could read it", ((c.node.mode >> 3) & 4) && (c.node.mode & 4));
  check("chmod 044: the owner may still chmod", run("user", "chmod 644 hello.txt", "user$ chmod 044 hello.txt").change?.kind === "chmod");
}
check("the ten characters", modeString(hello) === "-rw-r--r--" && modeString(st0.fs.get("/project/cohort")) === "drwxrwx---");

/* ---- 3. the shape of every walk ---- */
for (const [who, line, history] of REF) {
  const r = run(who, line, history), name = `${who}$ ${line}`;
  if (r.kind !== "run") continue;
  const bad = r.checks.findIndex((c) => !c.ok);
  check(`${name}: nothing is checked after a refusal`, bad < 0 || bad === r.checks.length - 1);
  check(`${name}: a refusal changes nothing`, bad < 0 || r.change === null);
  check(`${name}: a refusal prints an error`, bad < 0 || r.err.length > 0);
  check(`${name}: every check names its class and a reason`, r.checks.every((c) => ["owner", "group", "others"].includes(c.cls) && c.why));
  check(`${name}: what is not reached follows a refusal`, !(r.unreached?.length) || bad >= 0);
  if (r.untouched) check(`${name}: rm never checks the file it removes`, !r.checks.some((c) => c.path === r.untouched.node.path));
  if (r.creates) check(`${name}: a new name is checked on its directory`, r.checks.at(-1)?.role === "parent" && r.checks.at(-1).need === "wx");
}
{
  const r = run("amy", "rm -f /project/cohort/samples.tsv");
  check("amy deletes samples.tsv, which amy cannot write", r.change?.kind === "remove" && !r.state.fs.has("/project/cohort/samples.tsv"));
  check("...because cohort gives mscphm w and x", r.checks.at(-1).path === "/project/cohort" && r.checks.at(-1).ok);
  const a = run("amy", "echo \"P003 done\" >> /project/cohort/samples.tsv");
  check("...yet cannot add a line to it", a.change === null && a.checks.at(-1).path === "/project/cohort/samples.tsv" && !a.checks.at(-1).ok);
}
{
  const r = run("amy", "cat /home/user/hello.txt");
  check("amy stops at /home/user", r.checks.at(-1).path === "/home/user" && !r.checks.at(-1).ok);
  check("...and hello.txt is not reached", r.unreached?.some((n) => n.path === "/home/user/hello.txt"));
  check("with 750 amy reads it", same(run("amy", "cat /home/user/hello.txt", "user$ chmod 750 /home/user").out, ["Hello from the cluster. This file belongs to user."]));
}
check("chmod needs ownership", run("amy", "chmod 666 /project/cohort/samples.tsv").checks.at(-1).need === "owner");
check("only root gives a file away", run("user", "chown amy hello.txt").change === null);
check("chgrp to a group of one's own", run("user", "chgrp pbsgroup hello.txt").change?.after.group === "pbsgroup");
check("chgrp to a group not one's own", run("user", "chgrp biostat hello.txt").change === null);
check("a script needs x and then r", same(run("user", "./align.sh", "user$ chmod u+x align.sh").checks.slice(-2).map((c) => c.need), ["x", "r"]));
check("cd keeps the directory", run("amy", "pwd", "amy$ cd /project/cohort").out[0] === "/project/cohort");

/* ---- 4. chmod's modes ---- */
check("u+x on 644", parseMode("u+x", 0o644).mode === 0o744);
check("g-w on 664", parseMode("g-w", 0o664).mode === 0o644);
check("a number sets all nine", parseMode("600", 0o777).mode === 0o600);
check("+x without a who respects the umask", parseMode("+w", 0o444).mode === 0o644);

/* ---- 5. refusals are named ---- */
for (const line of ["sudo cat /home/amy", "ls | wc -l", "cat *.txt", "echo $HOME", "chmod -R 700 /home/user", "chmod u+s hello.txt",
  "chmod 4755 hello.txt", "rm hello.txt; ls", "cat < hello.txt", "python align.sh", "rm -r /project", ""]) {
  const r = run("user", line);
  check(`refused: ${line || "(empty)"}`, r.kind === "refuse" && r.reason.length > 10);
}
check("plain rm on a write-protected file is refused, not asked", run("user", "rm hello.txt", "user$ chmod 444 hello.txt").kind === "refuse");

/* ---- 6. the examples ---- */
check("31 examples", PRESETS.length === 31);
check("five groups, in order", same([...new Set(PRESETS.map((p) => p.group))].map((g) => g[0]), ["1", "2", "3", "4", "5"]));
const keyOf = (p) => `${p.who}|${p.line}|${p.history}`;
check("no two examples set the same person, command and history", new Set(PRESETS.map(keyOf)).size === PRESETS.length);
check("some examples share a command, so `sets` is needed", new Set(PRESETS.map((p) => p.line)).size < PRESETS.length);
for (const p of PRESETS) {
  const name = `${p.who}$ ${p.line}`;
  check(`${name}: a person of the figure`, p.who in PEOPLE);
  check(`${name}: runs`, run(p.who, p.line, p.history).kind === "run");
  check(`${name}: something to notice`, p.point && p.point.length > 20 && !/\b(he|she|his|her)\b/.test(p.point));
  check(`${name}: its history is written as the field writes it`, historyText(historyOf(p.history)) === p.history);
  let st = initialState();
  for (const e of historyOf(p.history)) {
    const r = runLine(e.who, e.line, st);
    check(`${name}: history entry ${e.who}$ ${e.line} runs and changes something`, r.kind === "run" && keeps(r));
    if (r.kind === "run") st = r.state;
  }
}

/* ---- 7. the figure draws every state without throwing ----
   Every reference command and every example at every step, at three moments
   of each, against a canvas that only records the text written on it. */
const { stateOf, drawFigure, layout, STEP } = await import("../permissions/figure.js");
const drawn = [];
const ctx = new Proxy({}, {
  get(o, key) {
    if (key === "measureText") return (str) => ({ width: String(str).length * 7 });
    if (key === "fillText") return (str) => drawn.push(String(str));
    if (key in o) return o[key];
    return () => {};
  },
  set(o, key, v) { o[key] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const TOK = new Proxy({}, {
  get: (o, key) => (typeof key !== "string" ? undefined : key.startsWith("fs") ? "12px" : key === "font" || key === "mono" ? "monospace" : "#000"),
});
const cases = [...REF.map(([who, cmd, history]) => ({ who, cmd, history })), { who: "user", cmd: "ls | wc", history: "" }, { who: "amy", cmd: "", history: "" }];
for (const v of cases) {
  const S = stateOf(v), name = `${v.who}$ ${v.cmd || "(empty)"}`;
  for (const w of [740, 420]) {
    const H = layout(S, w, TOK).H;
    check(`${name} at ${w}: a height`, Number.isFinite(H) && H > 40);
    for (let k = 0; k <= S.n; k++) {
      for (const t of k ? [0, STEP / 3, STEP] : [0]) {
        drawn.length = 0;
        let threw = null;
        try { drawFigure({ ctx, colors: TOK, w, state: S, anim: k ? { k, t } : null }); } catch (e) { threw = e.message; }
        check(`${name} at ${w}, step ${k}, t ${Math.round(t)}: draws${threw ? ` (threw: ${threw})` : ""}`, !threw);
        check(`${name} at ${w}, step ${k}: no null or undefined in the text`, !drawn.some((x) => /\b(null|undefined|NaN)\b/.test(x)));
      }
    }
  }
}
check("a refusal has no steps", stateOf({ who: "user", cmd: "ls | wc", history: "" }).n === 0);
check("id has one step, the result", stateOf({ who: "user", cmd: "id", history: "" }).n === 1);

console.log(`permissions: ${checks} checks, ${failed} failed`);
if (failed) process.exit(1);
