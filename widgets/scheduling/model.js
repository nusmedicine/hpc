/* scheduling — the model: round-robin time slicing of threads on cores, pure
 * and DOM-free, so widgets/_lab/scheduling-verify.mjs can assert it with no
 * browser. Ported from `_lab/scheduling-mock.html`.
 *
 * Time is in whole seconds, as in the example the widget reproduces (three
 * threads needing 10, 5 and 8 s of CPU time on one core with 2 s slices). A
 * real slice is a few milliseconds; the switch costs below are at that scale.
 */

/* CPU time each thread needs, repeating for threads past the list's length */
export const WORKSETS = { nb: [10, 5, 8], eq: [8] };
/* a thread that waits for data computes BURST s, then waits WAIT s for a read */
export const BURST = 1, WAIT = 3;
/* each process holds its own copy of the data; threads share their process's */
export const GB = 4;

export const THREADS = [1, 2, 3, 4, 6, 8, 12];
export const CORES = [1, 2, 4, 8];
export const SLICES = [1, 2, 5];

/* What a switch really costs, typical figures in µs, against a real time slice
   of 3 ms. A thread switch saves one thread's registers and loads another's; a
   process switch also changes the memory mapping, and the new process then finds
   the caches full of the old one's data: refilling about 2 MB of cache from RAM
   at about 40 GB/s is some 50 µs. Threads of one process share their data, so
   less of the cache goes cold. */
export const REAL_SLICE_US = 3000;
export const COST = {
  thread: [["save and load registers", 1.5], ["refill caches", 5]],
  process: [["save and load registers", 1.5], ["change memory mapping", 1], ["refill caches", 50]],
};
export function costOf(kind) { return COST[kind].reduce((a, [, us]) => a + us, 0); }
export function workOf(set, i) { const W = WORKSETS[set] ?? WORKSETS.nb; return W[i % W.length]; }

/* When thread i would finish with a core to itself: its work, plus every wait
   between its bursts when it waits for data. */
export function aloneTime(set, i, io) { const w = workOf(set, i); return io ? w + WAIT * Math.ceil(w / BURST - 1) : w; }

/* Round robin in whole seconds, from one shared queue. Each second: free cores
   take the first thread in the queue they may run (Python threads: not one
   whose process already has a thread running, the interpreter lock); every
   running thread does a second of work; a thread that finishes, starts waiting
   for data, or uses up its slice while others are queued gives up its core.
   Threads that finish waiting join the queue before the ones just preempted.
   A thread with no one waiting keeps its core for another slice.

   org: "threads" (one process, its threads), "procs" (one process per thread),
        "gil" (one process, Python threads).
   kind: "cpu" (only computes) or "io" (waits for data).

   Returns, per thread, its state segments { s, e, k: run|ready|wait, x: core };
   per core, its segments { s, e, k: run, x: thread }; every switch { t, c,
   heavy } (heavy: between processes); and the totals. */
export function simulate({ threads: n, cores: C, slice: q, org, kind, work = "nb" }) {
  const io = kind === "io";
  const th = Array.from({ length: n }, (_, i) => ({ proc: org === "procs" ? i : 0, rem: workOf(work, i), burst: BURST, wake: -1, done: -1 }));
  const queue = th.map((_, i) => i);
  const core = Array.from({ length: C }, () => ({ tid: -1, left: 0, last: -1 }));
  const rows = th.map(() => []), crow = core.map(() => []), switches = [];
  const push = (arr, s, e, k, x) => { const L = arr.at(-1); if (L && L.e === s && L.k === k && L.x === x) L.e = e; else arr.push({ s, e, k, x }); };
  let t = 0;
  while (th.some((x) => x.done < 0) && t < 5000) {
    for (let c = 0; c < C; c++) {
      if (core[c].tid >= 0) continue;
      const busy = new Set(core.filter((k) => k.tid >= 0).map((k) => th[k.tid].proc));
      const j = queue.findIndex((id) => org !== "gil" || !busy.has(th[id].proc));
      if (j < 0) continue;
      const id = queue.splice(j, 1)[0];
      if (core[c].last >= 0 && core[c].last !== id) switches.push({ t, c, heavy: th[core[c].last].proc !== th[id].proc });
      Object.assign(core[c], { tid: id, left: q, last: id });
    }
    const on = new Map(core.map((k, c) => [k.tid, c]).filter(([id]) => id >= 0));
    th.forEach((x, i) => {
      if (x.done >= 0) return;
      push(rows[i], t, t + 1, on.has(i) ? "run" : x.wake > t ? "wait" : "ready", on.has(i) ? on.get(i) : -1);
    });
    core.forEach((k, c) => { if (k.tid >= 0) push(crow[c], t, t + 1, "run", k.tid); });
    const pre = [];
    core.forEach((k) => {
      if (k.tid < 0) return;
      const x = th[k.tid]; x.rem--; x.burst--; k.left--;
      if (x.rem === 0) { x.done = t + 1; k.tid = -1; }
      else if (io && x.burst === 0) { x.wake = t + 1 + WAIT; x.burst = BURST; k.tid = -1; }
      else if (k.left === 0) pre.push(k);
    });
    th.forEach((x, i) => { if (x.wake === t + 1) queue.push(i); });
    pre.forEach((k) => { if (queue.length) { queue.push(k.tid); k.tid = -1; } else k.left = q; });
    t++;
  }
  const T = Math.max(...th.map((x) => x.done));
  const total = th.reduce((a, _, i) => a + workOf(work, i), 0);
  const alone = th.map((_, i) => aloneTime(work, i, io));
  const procs = new Set(th.map((x) => x.proc)).size;
  const light = switches.filter((s) => !s.heavy).length, heavy = switches.length - light;
  return {
    th, rows, crow, switches, T, total, procs, C, n, q, alone, light, heavy,
    busy: total / (C * T),
    avg: th.reduce((a, x) => a + x.done, 0) / n,
    memory: procs * GB,
    switchShare: switchShare({ T, C, q, light, heavy }),
  };
}

/* The share of the cores' time spent switching, at real scale: each modelled
   second stands for a real slice's share, REAL_SLICE_US / q. */
export function switchShare({ T, C, q, light, heavy }) {
  const realUs = T * (REAL_SLICE_US / q) * C;
  return (light * costOf("thread") + heavy * costOf("process")) / realUs;
}
