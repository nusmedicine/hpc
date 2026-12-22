#!/usr/bin/env node
/* The schedules widget 10 draws, asserted with no browser. For every setting
   of threads, cores, slice, work, organisation and kind: each thread runs for
   exactly the CPU time it needs and its row covers every second until it
   finishes; no core runs two threads and no thread runs on two cores; the
   core rows and the thread rows agree; no thread is left ready while a core it
   may use sits idle; Python threads never run two of one process at once; a
   wait for data lasts its 3 s; nobody finishes before it would alone; switches
   are heavy exactly when they change process; memory is 4 GB a process. Then
   the numbers the teaching note quotes. Run by `npm test` (scripts/verify.mjs). */
import { WORKSETS, BURST, WAIT, GB, THREADS, CORES, SLICES, COST, costOf, workOf, simulate, switchShare } from "../scheduling/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

check("switch costs: thread 6.5 µs, process 52.5 µs", costOf("thread") === 6.5 && costOf("process") === 52.5);
check("a process switch costs about eight times a thread switch", Math.round(costOf("process") / costOf("thread")) === 8);
check("a process switch has every part a thread switch has, and more", COST.thread.every(([k]) => COST.process.some(([j]) => j === k)));

for (const n of THREADS) for (const C of CORES) for (const q of SLICES) for (const work of Object.keys(WORKSETS))
for (const org of ["threads", "procs", "gil"]) for (const kind of ["cpu", "io"]) {
  const tag = `${n}t ${C}c ${q}s ${work} ${org} ${kind}`, S = simulate({ threads: n, cores: C, slice: q, org, kind, work });
  const io = kind === "io";
  /* the state of every thread at every second, from its row */
  const at = S.rows.map((segs) => { const a = []; for (const g of segs) for (let s = g.s; s < g.e; s++) a[s] = g; return a; });
  let ok = { work: true, cover: true, one: true, agree: true, idle: true, gil: true, wait: true, alone: true };
  S.th.forEach((x, i) => {
    const ran = S.rows[i].filter((g) => g.k === "run").reduce((a, g) => a + g.e - g.s, 0);
    if (ran !== workOf(work, i)) ok.work = false;
    for (let s = 0; s < x.done; s++) if (!at[i][s]) ok.cover = false;
    if (S.rows[i].at(-1).e !== x.done || S.rows[i].at(-1).k !== "run") ok.cover = false;
    if (x.done < S.alone[i]) ok.alone = false;
    for (const g of S.rows[i]) if (g.k === "wait" && (!io || g.e - g.s > WAIT)) ok.wait = false;
  });
  for (let s = 0; s < S.T; s++) {
    const running = S.th.map((_, i) => at[i][s]).map((g, i) => [g, i]).filter(([g]) => g && g.k === "run");
    const coresUsed = running.map(([g]) => g.x);
    if (new Set(coresUsed).size !== coresUsed.length) ok.one = false;
    /* each core row says the same thread the thread rows do */
    S.crow.forEach((segs, c) => {
      const g = segs.find((h) => h.s <= s && s < h.e), r = running.find(([h]) => h.x === c);
      if ((g ? g.x : -1) !== (r ? r[1] : -1)) ok.agree = false;
    });
    /* a ready thread means every core it may use is taken */
    const ready = S.th.map((_, i) => at[i][s]).map((g, i) => [g, i]).filter(([g]) => g && g.k === "ready");
    if (org !== "gil" && ready.length && running.length < C) ok.idle = false;
    if (org === "gil") {
      if (running.length > 1) ok.gil = false;           /* one process, so one thread at a time */
      if (ready.length && running.length === 0) ok.idle = false;
    }
  }
  check(`${tag}: each thread runs exactly the CPU time it needs`, ok.work);
  check(`${tag}: each thread's row covers every second until it finishes, ending in a run`, ok.cover);
  check(`${tag}: no core runs two threads`, ok.one);
  check(`${tag}: core rows and thread rows agree`, ok.agree);
  check(`${tag}: no thread waits while a core it may use is idle`, ok.idle);
  check(`${tag}: Python threads run one at a time`, ok.gil);
  check(`${tag}: waits for data only when it should, at most ${WAIT} s`, ok.wait);
  check(`${tag}: no thread finishes before it would alone`, ok.alone);
  check(`${tag}: done when the last thread is`, S.T === Math.max(...S.th.map((x) => x.done)));
  check(`${tag}: the cores never do more than all of the work`, S.busy <= 1 + 1e-12 && near(S.busy * C * S.T, S.total));
  const ideal = org === "gil" ? S.total : Math.ceil(S.total / C);
  check(`${tag}: no faster than the cores allow`, io || S.T >= ideal);
  check(`${tag}: switches heavy exactly between processes`, S.switches.every((w) => w.heavy === (org === "procs")) && S.light + S.heavy === S.switches.length);
  check(`${tag}: memory 4 GB a process`, S.memory === GB * (org === "procs" ? n : 1) && S.procs === (org === "procs" ? n : 1));
  check(`${tag}: switching share as costed`, near(S.switchShare, switchShare(S)) && S.switchShare < 0.1);
}

/* the teaching note */
const base = { threads: 3, cores: 1, slice: 2, org: "threads", kind: "cpu", work: "nb" };
const run = (o) => simulate({ ...base, ...o });
const nb = run({});
check("the example: threads needing 10, 5, 8 s finish at 23, 15, 21 s", nb.th.map((x) => x.done).join() === "23,15,21");
check("the example: 5 s of work finishes at 15 s", workOf("nb", 1) === 5 && nb.th[1].done === 15);
check("4 threads, 4 cores: done at 10 s, the longest thread's work", run({ threads: 4, cores: 4 }).T === 10);
const t12 = run({ threads: 12, cores: 4 });
check("12 threads, 4 cores: 24 s, cores busy 96%", t12.T === 24 && Math.round(100 * t12.busy) === 96);
const io4 = run({ threads: 4, cores: 4, kind: "io" }), io12 = run({ threads: 12, cores: 4, kind: "io" });
check("waits for data, 4 threads: 37 s, cores busy 22%", io4.T === 37 && Math.round(100 * io4.busy) === 22);
check("waits for data, 12 threads: 92 s of work against 33, in 39 s against 37", io12.T === 39 && io12.total === 92 && io4.total === 33);
check("waits for data: each thread computes 1 s in every 4", BURST === 1 && WAIT === 3);
check("Python threads, 4 cores: busy 25%, one core at a time", Math.round(100 * run({ threads: 12, cores: 4, org: "gil" }).busy) === 25);
check("one process per thread, 12 threads: 48 GB against 4 GB", run({ threads: 12, cores: 4, org: "procs" }).memory === 48 && t12.memory === 4);
const pr = run({ org: "procs" });
check("the example's switches: 0.2% of the time between threads, 1.7% between processes", (100 * nb.switchShare).toFixed(1) === "0.2" && (100 * pr.switchShare).toFixed(1) === "1.7");
check("one switch in a 3 ms slice: 0.2% for a thread, 1.8% for a process", (100 * costOf("thread") / 3000).toFixed(1) === "0.2" && (100 * costOf("process") / 3000).toFixed(1) === "1.8");
const eq = run({ threads: 8, work: "eq" });
check("all 8 s, 8 threads on 1 core: none finishes before 50 s, the last at 64", Math.min(...eq.th.map((x) => x.done)) === 50 && eq.T === 64);

console.log(`scheduling: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
