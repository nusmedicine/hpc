#!/usr/bin/env node
/* The scheduler widget 4 runs, asserted with no browser: the cycle counts
   against the closed forms (3n, 3·ceil(n/2), n + 2, ceil(n/2) + 2) and the
   worked examples it was designed from (4 instructions in 12 cycles, 4 in 6
   pipelined, 8 in 6 two at once), and every schedule against the rules the
   model's header states: stage capacity, program order, the data and control
   rules, and what the figure says while something waits.
   Run by `npm test` (scripts/verify.mjs). */
import { STAGES, MODES, MAX_N, overlapProgram, HAZARD_PROGRAMS, schedule, at, total, allSchedules, holdAt, lostCycles } from "../pipelining/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };

/* the worked examples */
check("4 instructions not pipelined take 12 cycles", total(schedule(overlapProgram(4), "none")) === 12);
check("4 instructions pipelined take 6 cycles", total(schedule(overlapProgram(4), "pipe")) === 6);
check("8 instructions pipelined two at once take 6 cycles", total(schedule(overlapProgram(8), "super")) === 6);

/* the closed forms, for every n the slider offers */
const FORM = { none: (n) => 3 * n, wide: (n) => 3 * Math.ceil(n / 2), pipe: (n) => n + 2, super: (n) => Math.ceil(n / 2) + 2 };
for (let n = 1; n <= MAX_N; n++) {
  for (const m of Object.keys(MODES)) check(`n=${n} ${m}: ${FORM[m](n)} cycles`, total(schedule(overlapProgram(n), m)) === FORM[m](n));
  check(`n=${n}: no hazards, so nothing waits and nothing is lost`,
    Object.keys(MODES).every((m) => schedule(overlapProgram(n), m).every((s) => s.wait === 0 && !s.waitsFor) && lostCycles(schedule(overlapProgram(n), m), m) === 0));
}

/* the hazard programs, cycle counts by CPU, as the calls table quotes them */
const HZ = {
  free: { none: 12, wide: 6, pipe: 6, super: 4 },
  chain: { none: 12, wide: 9, pipe: 8, super: 7 },
  branch: { none: 12, wide: 6, pipe: 8, super: 6 },
};
for (const [k, want] of Object.entries(HZ)) {
  for (const [m, T] of Object.entries(want)) check(`${k} ${m}: ${T} cycles`, total(schedule(HAZARD_PROGRAMS[k].prog, m)) === T);
}
check("a branch costs a CPU that is not pipelined nothing", lostCycles(schedule(HAZARD_PROGRAMS.branch.prog, "none"), "none") === 0
  && lostCycles(schedule(HAZARD_PROGRAMS.branch.prog, "wide"), "wide") === 0);
check("a branch costs the pipeline 2 cycles", lostCycles(schedule(HAZARD_PROGRAMS.branch.prog, "pipe"), "pipe") === 2);

/* the rules, on every program and CPU */
const programs = [...Array.from({ length: MAX_N }, (_, i) => [`overlap ${i + 1}`, overlapProgram(i + 1)]),
  ...Object.entries(HAZARD_PROGRAMS).map(([k, p]) => [k, p.prog])];
for (const [name, prog] of programs) {
  const all = allSchedules(prog);
  for (const [m, S] of Object.entries(all)) {
    const { width: w, pipelined } = MODES[m], T = total(S), tag = `${name} ${m}`;
    check(`${tag}: stages in order, decode and execute back to back`, S.every((s) => s.F >= 1 && s.D > s.F && s.E === s.D + 1));
    check(`${tag}: program order kept in every stage`, S.every((s, i) => !i || (s.F >= S[i - 1].F && s.D >= S[i - 1].D && s.E >= S[i - 1].E)));
    check(`${tag}: each instruction takes 3 cycles plus its wait`, S.every((s) => s.E - s.F + 1 === 3 + s.wait));
    if (!pipelined) check(`${tag}: nothing waits inside a CPU that is not pipelined`, S.every((s) => s.wait === 0));
    for (let c = 1; c <= T; c++) {
      const now = at(S, c);
      for (const st of STAGES) {
        const k = now.filter((x) => x === st || (st === "F" && x === "wait")).length;
        check(`${tag} cycle ${c}: at most ${w} in ${st}`, k <= w);
      }
      if (!pipelined) {
        const busy = S.filter((s) => s.F <= c && c <= s.E);
        check(`${tag} cycle ${c}: not pipelined, so whatever is in flight started together`, busy.every((s) => s.F === busy[0].F));
      }
    }
    S.forEach((s, i) => {
      for (const v of s.reads) {
        const maker = S.slice(0, i).findLast((o) => o.writes === v);
        if (maker) check(`${tag} ${s.text}: decodes after ${maker.text} has executed`, s.D > maker.E);
      }
      if (i && S.slice(0, i).some((o) => o.branch)) {
        const br = S.slice(0, i).findLast((o) => o.branch);
        check(`${tag} ${s.text}: fetched after the branch has executed`, s.F > br.E);
      }
    });
    const n = prog.length;
    check(`${tag}: never beats ${3 * w}× (stages × width)`, 3 * n / T <= 3 * w + 1e-9);
    check(`${tag}: the clock-state list is one state each, in order`,
      [0, ...Array.from({ length: T + 1 }, (_, c) => c)].every((c) => at(S, c).length === n));
  }
  check(`${name}: pipelining never slows a program`, total(all.pipe) <= total(all.none) && total(all.super) <= total(all.wide));
  check(`${name}: width never slows a program`, total(all.wide) <= total(all.none) && total(all.super) <= total(all.pipe));
}

/* what the figure says while something waits */
const chainPipe = schedule(HAZARD_PROGRAMS.chain.prog, "pipe");
check("chain pipelined, cycle 3: b = a + 1 waits for a", holdAt(chainPipe, 3, "pipe") === "b = a + 1 waits for a");
check("chain pipelined, cycle 5: c = b * 2 waits for b", holdAt(chainPipe, 5, "pipe") === "c = b * 2 waits for b");
check("chain pipelined, cycle 1: nothing waits", holdAt(chainPipe, 1, "pipe") === null);
const branchPipe = schedule(HAZARD_PROGRAMS.branch.prog, "pipe");
check("branch pipelined, cycles 3 and 4: waiting for the branch",
  holdAt(branchPipe, 3, "pipe") === "waiting for the branch" && holdAt(branchPipe, 4, "pipe") === "waiting for the branch");
check("branch pipelined, cycle 5: fetching again", holdAt(branchPipe, 5, "pipe") === null);
const chainWide = schedule(HAZARD_PROGRAMS.chain.prog, "wide");
check("chain two at once, not pipelined: b starts alone, waiting for a", holdAt(chainWide, 2, "wide") === "b = a + 1 waits for a");
check("chain two at once, not pipelined: c starts alone, waiting for b", holdAt(chainWide, 5, "wide") === "c = b * 2 waits for b");
const branchWide = schedule(HAZARD_PROGRAMS.branch.prog, "wide");
check("branch two at once, not pipelined: s and the branch fill the pair, so nothing to say", [1, 2, 3].every((c) => holdAt(branchWide, c, "wide") === null));
const lone = [{ text: "if (x > y)", reads: [], writes: null, branch: true }, { text: "z = x - y", reads: [], writes: "z" }];
check("a branch alone, two at once: the next cannot pair with it", holdAt(schedule(lone, "wide"), 1, "wide") === "z = x - y waits for the branch");
check("one at a time, not pipelined: no room, so nothing to say", [1, 2, 3, 4, 5, 6].every((c) => holdAt(schedule(HAZARD_PROGRAMS.chain.prog, "none"), c, "none") === null));
check("no program waits for a variable it does not read", programs.every(([, p]) => Object.keys(MODES).every((m) =>
  schedule(p, m).every((s) => !s.waitsFor || s.waitsFor === "the branch" || s.waitsFor === "the one before" || s.reads.includes(s.waitsFor)))));

console.log(`pipelining: ${checks - failed}/${checks} checks passed`);
if (failed) process.exit(1);
