/* scheduling — slot 10, "Processes, Threads and Scheduling".
 * DRAFT 2026-12-23, for notebook 05-2 (Process Management): processes and
 * threads, the life cycle (ready, running, waiting), round-robin time slicing,
 * context switches, and its simulation of three threads needing 10, 5 and 8 s
 * on one core with 2 s slices.
 *
 * The misconception: running more threads than there are cores makes a task
 * faster. For threads that only compute, the total time stops falling once
 * every core is busy; the extra threads take turns and each finishes later.
 * Threads that wait for data are different: while one waits, another uses the
 * core. And a thread is not a small process: a switch between processes costs
 * several times a switch between threads, and each process holds its own copy
 * of its data.
 *
 * Designed in `_lab/scheduling-mock.html`, every call the recommendation
 * (catalogue § Slot 10):
 *   1. threads grouped into processes, with the two consequences drawn: light
 *      and heavy switch marks, and memory per process;
 *   2. organised as one process, one process per thread, or Python threads
 *      (one thread of a process runs at a time, the interpreter lock);
 *   3. a row per core and a row per thread;
 *   4. CPU time 10, 5, 8 s repeating, or all 8 s; each thread's written beside
 *      it, and a mark where it would finish with a core to itself (Kenneth's
 *      review, round 1);
 *   5. each thread only computes, or computes 1 s and waits 3 s for data;
 *   6. switches as marks, not to scale, the time spent switching as a readout,
 *      and one switch magnified, inside a 3 ms slice (review, round 1);
 *   7. 4 GB of data a process; threads share their process's;
 *   8. threads 1–12, cores 1–8, slices 1, 2, 5 s;
 *   9. round robin from one shared queue;
 *  10. readout: total, cores busy, average finish, memory, switches, time
 *      spent switching at real scale;
 *  11. revealed on one clock, about 8 s at Normal, as in bound;
 *  12. running --c-compute, waiting for data --c-io (bound's roles), the
 *      finish-alone mark --c-reference, refilling caches --c-miss;
 *  13. the title.
 *
 * compute() runs the whole schedule (model.js); the animation is a clock,
 * `anim.t` seconds into the run, revealing it. Every position comes from
 * layout(), which height() shares with draw().
 */
import { defineWidget } from "../core/index.js";
import { BURST, WAIT, GB, THREADS, CORES, SLICES, REAL_SLICE_US, COST, costOf, workOf, simulate } from "./model.js";

/* the run takes WATCH_S seconds to watch at Normal, whatever its length (call 11) */
const WATCH_S = 8;
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "the run takes about 8 s to watch", x: 1 },
  fast: { label: "Fast", detail: "two and a half times as fast", x: 2.5 },
};

defineWidget({
  slug: "scheduling",
  title: "Processes, Threads and Scheduling",
  subtitle:
    "The operating system shares the cores among threads by giving each a time slice in turn. With more threads "
    + "than cores, threads that only compute take turns, and each one finishes later; threads that wait for data "
    + "let others use the core meanwhile. Switching between threads of one process is cheaper than switching "
    + "between processes, and threads share their process's memory.",
  layout: "side",
  status: "draft",
  height: (v) => layout(Number(v.cores) || 1, Number(v.threads) || 3, v.w ?? 760).H,

  params: {
    thsec: { type: "section", label: "The threads" },
    threads: {
      type: "choice", label: "Threads",
      options: THREADS.map((n) => ({ value: String(n), label: String(n) })),
      default: "3",
    },
    work: {
      type: "segmented", label: "CPU time each thread needs",
      options: [{ value: "nb", label: "10, 5, 8 s" }, { value: "eq", label: "All 8 s" }],
      default: "nb",
      detail: "repeating for threads past three; each thread's is written beside it",
    },
    kind: {
      type: "segmented", label: "Each thread",
      options: [{ value: "cpu", label: "Only computes" }, { value: "io", label: "Waits for data" }],
      default: "cpu",
      detail: `waits for data: computes ${BURST} s, then waits ${WAIT} s for a read, until its work is done`,
    },
    org: {
      type: "segmented", label: "Run as",
      options: [
        { value: "threads", label: "Threads" },
        { value: "procs", label: "Processes" },
        { value: "gil", label: "Python" },
      ],
      default: "threads",
      detail: "threads of one process; one process per thread; or Python threads, of which only the one holding the interpreter lock runs",
    },
    machsec: { type: "section", label: "The machine" },
    cores: {
      type: "choice", label: "Cores",
      options: CORES.map((n) => ({ value: String(n), label: String(n) })),
      default: "1",
    },
    slice: {
      type: "choice", label: "Time slice",
      options: SLICES.map((s) => ({ value: String(s), label: `${s} s` })),
      default: "2",
      detail: "how long a thread runs before the next in the queue gets the core",
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: how far into the run, in percent */
    shown: { type: "int", min: 0, max: 100, default: 0, hidden: true },
  },

  legend: [
    { token: "compute", label: "Running on a core", mark: "bar" },
    { token: "io", label: "Waiting for data", mark: "bar" },
    { token: "reference", label: "Where the thread would finish with a core to itself", mark: "line" },
    { token: "highlight", label: "Now", mark: "line" },
  ],

  compute: ({ params }) => {
    const S = simulate({ threads: Number(params.threads), cores: Number(params.cores), slice: Number(params.slice), org: params.org, kind: params.kind, work: params.work });
    return { S, org: params.org, kind: params.kind, work: params.work, q: Number(params.slice), T: S.T };
  },

  animation: {
    stepLabel: null,
    runLabel: "Run",
    runTitle: "Run the threads",

    init: ({ params, state, fromScratch }) => {
      const t = fromScratch ? 0 : (state.T * Math.min(100, Math.max(0, Number(params.shown) || 0))) / 100;
      return { t, done: t >= state.T };
    },

    advance: (anim, { dt, params, state }) => {
      anim.t = Math.min(state.T, anim.t + (dt / 1000) * (SPEEDS[params.speed]?.x ?? 1) * (state.T / WATCH_S));
      if (anim.t >= state.T) { anim.done = true; return false; }
      return true;
    },
  },

  draw: (args) => drawFigure(args),

  readout: ({ state, anim }) => {
    const { S } = state, ended = (anim ? anim.t : 0) >= S.T - 1e-9;
    return [
      { label: "Total time", value: ended ? `${S.T} s` : "…", note: ended ? `cores busy ${Math.round(100 * S.busy)}% of it` : `${S.total} s of CPU time on ${S.C} core${S.C > 1 ? "s" : ""}` },
      { label: "Average finish", value: ended ? `${S.avg.toFixed(1)} s` : "…", note: "when a thread finishes, averaged over the threads" },
      { label: "Memory", value: `${S.memory} GB`, note: state.org === "procs" ? `${S.procs} process${S.procs > 1 ? "es" : ""}, each with its own ${GB} GB copy` : `one process; its threads share ${GB} GB` },
      {
        label: "Time spent switching",
        value: ended ? `${pctSmall(100 * S.switchShare)}%` : "…",
        note: ended ? `${S.light} switch${S.light === 1 ? "" : "es"} between threads, ${S.heavy} between processes` : `at real scale, with ${REAL_SLICE_US / 1000} ms slices`,
      },
    ];
  },
});

/* --- helpers and layout: FUNCTION DECLARATIONS, not consts. defineWidget paints
   before the module body below it has run, and a const is still in its dead zone. */

function pctSmall(v) { return v === 0 ? "0" : v < 0.1 ? v.toFixed(2) : v.toFixed(1); }
/* round steps for the time axis */
function ticks(max, n) {
  const raw = max / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw);
  const out = [];
  for (let v = 0; v <= max + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

/* A row per core, then a row per thread grouped into its process box, then the
   key and notes, then the magnified switch. Below 600 px the label column
   narrows and the notes are given more lines. */
function layout(C, n, w) {
  const narrow = w < 600, CP = 24, TP = 26, top = narrow ? 120 : 88;
  const ax = narrow ? 150 : 196, aw = w - ax - (narrow ? 40 : 56);
  const thrHead = top + C * CP + 14, thrY = thrHead + 12, rowsEnd = thrY + n * TP;
  const keyY = rowsEnd + 18, notesY = keyY + (narrow ? 54 : 30);
  const zoomY = notesY + (narrow ? 118 : 66);
  const zx = 12 + (narrow ? 96 : 120), zw = w - zx - (narrow ? 64 : 90);
  const sliceY = zoomY + (narrow ? 140 : 104);
  return { narrow, CP, TP, top, ax, aw, thrHead, thrY, rowsEnd, keyY, notesY, zoomY, zx, zw, sliceY, H: sliceY + (narrow ? 96 : 66) };
}

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
function measure(ctx, colors, s, opts) { label(ctx, colors, "", 0, 0, opts); return ctx.measureText(s).width; }
function rect(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
function outline(ctx, x, y, w, h, stroke, lw = 1) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); }
function vline(ctx, x, y0, y1, stroke, lw) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); }
/* text broken at spaces to fit `room` px; returns the y after it */
function wrapped(ctx, colors, s, x, y, room, lead, opts) {
  label(ctx, colors, "", x, y, opts);
  const out = [];
  for (const word of s.split(" ")) {
    const tryLine = out.length ? `${out.at(-1)} ${word}` : word;
    if (out.length && ctx.measureText(tryLine).width <= room) out[out.length - 1] = tryLine; else out.push(word);
  }
  out.forEach((line, i) => label(ctx, colors, line, x, y + i * lead, opts));
  return y + out.length * lead;
}
/* key entries laid left to right, onto a new line when one would not fit */
function flow(ctx, colors, items, x0, y, room) {
  let x = x0;
  for (const it of items) {
    const tw = 18 + measure(ctx, colors, it.text, { size: "fsXs" });
    if (x > x0 && x + tw > x0 + room) { x = x0; y += 18; }
    it.mark(x, y);
    label(ctx, colors, it.text, x + 18, y, { size: "fsXs", base: "middle" });
    x += tw + 16;
  }
  return y;
}

function drawFigure({ ctx, colors, w, state, anim }) {
  const { S, org, kind, work, q } = state;
  const G = layout(S.C, S.n, w), { top, CP, TP, ax, aw, thrY, narrow } = G;
  const t = anim ? anim.t : 0, T = S.T, started = t > 0, ended = t >= T - 1e-9, X = (s) => ax + (s / T) * aw, lx = 12;

  /* the sentence: before, during, after */
  let say, sub;
  if (!started) {
    say = `${S.n} thread${S.n > 1 ? "s" : ""} on ${S.C} core${S.C > 1 ? "s" : ""}, ${q} s time slices, taking turns from one queue.`;
    sub = kind === "io" ? `Each thread computes for ${BURST} s, then waits ${WAIT} s for data, until its work is done.`
      : `Each thread only computes; ${work === "eq" ? "each needs 8 s" : "they need 10, 5 and 8 s in turn"} of CPU time.`;
  } else if (!ended) {
    say = `${t.toFixed(1)} s`;
    sub = "A thread that is ready but has no core waits its turn in the queue.";
  } else {
    say = `All done at ${T} s; the cores were busy ${Math.round(100 * S.busy)}% of that time.`;
    sub = `${S.total} s of CPU time in all; a thread finished on average at ${S.avg.toFixed(1)} s.`;
  }
  const y1 = wrapped(ctx, colors, say, lx, 22, w - 24, 19, { size: "fsMd", weight: "600" });
  wrapped(ctx, colors, sub, lx, y1 + 2, w - 24, 16, { fill: colors.ink2 });

  /* the time axis, in seconds */
  const bottom = G.rowsEnd - 4;
  ticks(T, narrow ? 4 : 8).forEach((v) => {
    const x = X(v);
    vline(ctx, x, top - 4, bottom, colors.grid, 1);
    label(ctx, colors, `${v} s`, x, top - 10, { size: "fsXs", fill: colors.ink3, align: "center" });
  });
  label(ctx, colors, "Cores", lx, top - 10, { size: "fsXs", weight: "600", fill: colors.ink2 });

  /* core rows: which thread each core runs, and a mark at each switch (call 3, 6) */
  S.crow.forEach((segs, c) => {
    const y = top + c * CP;
    rect(ctx, ax, y, aw, 20, colors.surface2);
    label(ctx, colors, `Core ${c + 1}`, ax - 8, y + 10, { size: "fsXs", fill: colors.ink2, align: "right", base: "middle" });
    segs.forEach((g) => {
      if (t <= g.s) return;
      const x0 = X(g.s), x1 = X(Math.min(g.e, t));
      rect(ctx, x0, y, Math.max(0.8, x1 - x0), 20, colors.compute);
      if (x1 - x0 > 22) label(ctx, colors, `T${g.x + 1}`, (x0 + x1) / 2, y + 10, { size: "fsXs", weight: "600", fill: colors.surface, align: "center", base: "middle" });
    });
  });
  S.switches.forEach((s) => {
    if (s.t > t) return;
    const y = top + s.c * CP;
    vline(ctx, X(s.t), y - (s.heavy ? 4 : 0), y + 20 + (s.heavy ? 4 : 0), colors.ink1, s.heavy ? 3 : 1.25);
  });

  /* thread rows, grouped by process (call 1) */
  label(ctx, colors, "Threads", lx, G.thrHead, { size: "fsXs", weight: "600", fill: colors.ink2 });
  const groups = [];
  S.th.forEach((x, i) => { const g = groups.find((k) => k.p === x.proc); if (g) g.ids.push(i); else groups.push({ p: x.proc, ids: [i] }); });
  groups.forEach((g, k) => {
    const y0 = thrY + g.ids[0] * TP - 3, y1 = thrY + (g.ids.at(-1) + 1) * TP - 3;
    rect(ctx, lx, y0, ax - lx - 8, y1 - y0 - 2, colors.surface2);
    outline(ctx, lx, y0, ax - lx - 8, y1 - y0 - 2, colors.grid);
    const name = narrow ? `P${k + 1}` : `Process ${k + 1}`;
    if (g.ids.length > 1) {
      label(ctx, colors, narrow ? `${name} · ${GB} GB` : name, lx + 8, y0 + 14, { size: "fsXs", weight: "600" });
      label(ctx, colors, narrow ? "shared" : `${GB} GB, shared`, lx + 8, y0 + 28, { size: "fsXs", fill: colors.ink2 });
    } else {
      const nw = measure(ctx, colors, name, { size: "fsXs", weight: "600" });
      label(ctx, colors, name, lx + 8, y0 + 14, { size: "fsXs", weight: "600" });
      label(ctx, colors, `${GB} GB`, lx + 8 + nw + 8, y0 + 14, { size: "fsXs", fill: colors.ink2 });
    }
  });
  S.th.forEach((x, i) => {
    const y = thrY + i * TP;
    label(ctx, colors, `T${i + 1}`, ax - 16, y + 10, { size: "fsXs", weight: "600", align: "right", base: "middle" });
    label(ctx, colors, `${workOf(work, i)} s`, ax - 40, y + 10, { size: "fsXs", fill: colors.ink2, align: "right", base: "middle" });
    S.rows[i].forEach((g) => {
      if (t <= g.s) return;
      const x0 = X(g.s), x1 = X(Math.min(g.e, t)), gw = Math.max(0.8, x1 - x0);
      if (g.k === "run") {
        rect(ctx, x0, y, gw, 20, colors.compute);
        if (S.C > 1 && x1 - x0 > 24) label(ctx, colors, `C${g.x + 1}`, (x0 + x1) / 2, y + 10, { size: "fsXs", fill: colors.surface, align: "center", base: "middle" });
      } else if (g.k === "wait") rect(ctx, x0, y + 4, gw, 12, colors.io);
      else outline(ctx, x0, y + 6, gw, 8, colors.ink3);
    });
    /* where it would have finished with a core to itself (call 4) */
    vline(ctx, X(S.alone[i]), y - 3, y + 23, colors.reference, 3);
    if (x.done <= t) label(ctx, colors, `${x.done} s`, ax + aw + 8, y + 10, { size: "fsXs", mono: true, weight: "700", base: "middle" });
  });

  if (started && !ended) vline(ctx, X(t), top - 4, bottom, colors.highlight, 2);

  /* what the legend cannot draw: ready, and the two switch marks */
  flow(ctx, colors, [
    { text: "ready, waiting for a core", mark: (x, y) => outline(ctx, x, y - 4, 12, 8, colors.ink3) },
    { text: "switch, same process", mark: (x, y) => vline(ctx, x + 6, y - 7, y + 7, colors.ink1, 1.25) },
    { text: "switch, another process", mark: (x, y) => vline(ctx, x + 6, y - 9, y + 9, colors.ink1, 3) },
  ], lx, G.keyY, w - 24);

  let ny = G.notesY;
  ny = wrapped(ctx, colors, "Times in seconds; a real time slice is a few milliseconds. The number beside each thread is the CPU time it needs.", lx, ny, w - 24, 15, { size: "fsXs", fill: colors.ink2 });
  ny = wrapped(ctx, colors, "Switch marks are not to scale: a switch takes microseconds, more between processes, which change the memory mapping and refill caches.", lx, ny, w - 24, 15, { size: "fsXs", fill: colors.ink3 });
  wrapped(ctx, colors, org === "gil" ? "Python threads: only the thread holding the interpreter lock runs Python code; a thread waiting for data releases it."
    : "Each process holds its own copy of the data; threads share their process's.", lx, ny, w - 24, 15, { size: "fsXs", fill: colors.ink3 });

  /* one switch, magnified, then at the scale of a slice (call 6) */
  const y = G.zoomY, { zx, zw } = G, US = 60, Z = (us) => (us / US) * zw;
  ctx.strokeStyle = colors.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx, y - 18); ctx.lineTo(w - lx, y - 18); ctx.stroke();
  label(ctx, colors, "One switch, magnified", lx, y + 4, { size: "fsXs", weight: "600" });
  (narrow ? [0, 20, 40, 60] : [0, 10, 20, 30, 40, 50, 60]).forEach((us) => label(ctx, colors, `${us} µs`, zx + Z(us), y + 22, { size: "fsXs", fill: colors.ink3, align: "center" }));
  const tone = { "save and load registers": colors.ink3, "change memory mapping": colors.ink2, "refill caches": colors.miss };
  const mine = org === "procs" ? "process" : "thread";
  ["thread", "process"].forEach((k, r) => {
    const ry = y + 32 + r * 28, on = k === mine;
    label(ctx, colors, k === "thread" ? "Thread switch" : "Process switch", zx - 10, ry + 10, { size: "fsXs", weight: on ? "600" : "", fill: on ? colors.ink1 : colors.ink3, align: "right", base: "middle" });
    let x0 = zx;
    COST[k].forEach(([name, us]) => { rect(ctx, x0, ry, Math.max(1, Z(us) - 1), 20, tone[name]); x0 += Z(us); });
    label(ctx, colors, `${costOf(k)} µs`, x0 + 8, ry + 10, { size: "fsXs", mono: true, weight: "700", base: "middle", fill: on ? colors.ink1 : colors.ink3 });
  });
  flow(ctx, colors, Object.entries(tone).map(([name, c]) => ({ text: name, mark: (x, yy) => rect(ctx, x, yy - 6, 12, 12, c) })), narrow ? lx : zx, y + 98, narrow ? w - 24 : w - zx - 12);

  const sy = G.sliceY, us = costOf(mine), sw = Math.max(1.5, (us / REAL_SLICE_US) * zw);
  label(ctx, colors, `In a ${REAL_SLICE_US / 1000} ms slice`, zx - 10, sy + 10, { size: "fsXs", align: "right", base: "middle" });
  rect(ctx, zx, sy, zw, 20, colors.compute);
  rect(ctx, zx, sy, sw, 20, colors.miss);
  ny = wrapped(ctx, colors, `The ${mine} switch at the start of the slice takes ${((100 * us) / REAL_SLICE_US).toFixed(1)}% of it.`, zx, sy + 36, w - zx - 12, 15, { size: "fsXs", fill: colors.ink2 });
  wrapped(ctx, colors, "Typical costs, not measured. Refilling caches depends on how much data the process uses.", lx, ny + 6, w - 24, 15, { size: "fsXs", fill: colors.ink3 });
}
