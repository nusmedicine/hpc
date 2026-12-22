/* bound — slot 8, "Compute-Bound and I/O-Bound Tasks".
 * DRAFT 2026-12-22, for notebook 04 (Storage · Data Movement): compute-bound
 * and I/O-bound tasks, and its test of running the same program with its file
 * on a hard disk and in RAM (/dev/shm).
 *
 * The misconception: a faster drive makes a program faster. It shortens only
 * the time spent waiting for data. A program that mostly computes barely
 * changes when its file moves to RAM; one that mostly reads gets many times
 * faster. Timing it with the file on each drive tells you which you have.
 *
 * Designed in `_lab/bound-mock.html`, every call the recommendation
 * (catalogue § Slot 8):
 *   1. all three drives in lanes on one clock, not one run at a time;
 *   2. hard disk 150 MB/s and 8 ms, SSD 2 GB/s and 0.1 ms, RAM 10 GB/s;
 *   3. a 1 GB file in eight 128 MB chunks;
 *   4. five settings of CPU work per chunk, 0.01 to 10 s;
 *   5. read ahead, off by default: the next chunk read during this one's work;
 *   6. two rows per run, the drive's and the CPU's, an idle CPU left empty;
 *   7. a verdict when the runs end: the speed-up, and I/O- or compute-bound;
 *   8. the runs revealed on one clock, the slowest about 8 s at Normal;
 *   9. two new colour roles, --c-io and --c-compute;
 *  10. the title.
 *
 * compute() schedules every chunk (model.js); the animation is a clock,
 * `anim.t` seconds into the runs, revealing the precomputed schedules. Every
 * position comes from layout(), which height() shares with draw().
 */
import { defineWidget } from "../core/index.js";
import { CHUNKS, CHUNK_MB, readTime, WORK, runs, busyBy, rate, delay } from "./model.js";

/* the slowest run takes WATCH_S seconds to watch at Normal, whatever its length (call 8) */
const WATCH_S = 8;
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "the slowest run takes about 8 s to watch", x: 1 },
  fast: { label: "Fast", detail: "two and a half times as fast", x: 2.5 },
};

defineWidget({
  slug: "bound",
  title: "Compute-Bound and I/O-Bound Tasks",
  subtitle:
    "A program that processes a file alternates between reading data from storage and computing on it. A task "
    + "that spends most of its time reading is I/O-bound, and faster storage makes it much faster. A task that "
    + "spends most of its time computing is compute-bound, and faster storage changes its run time very little.",
  layout: "side",
  status: "draft",
  height: (v) => layout(v.w ?? 760).H,

  params: {
    work: {
      type: "choice", label: "Work per chunk (CPU seconds)",
      options: WORK.map((s) => ({ value: String(s), label: String(s) })),
      default: "0.1",
      detail: `the computing each ${CHUNK_MB} MB chunk needs; reading one from the hard disk takes 0.86 s`,
    },
    ahead: {
      type: "segmented", label: "Read ahead",
      options: [{ value: "off", label: "Off" }, { value: "on", label: "On" }],
      default: "off",
      detail: "on: the drive reads the next chunk while the CPU works on this one",
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: how far into the runs, in percent */
    shown: { type: "int", min: 0, max: 100, default: 0, hidden: true },
  },

  legend: [
    { token: "io", label: "The drive reading a chunk", mark: "bar" },
    { token: "compute", label: "The CPU working on it", mark: "bar" },
    { token: "highlight", label: "Now", mark: "line" },
  ],

  compute: ({ params }) => {
    const work = Number(params.work), R = runs(work, params.ahead === "on");
    return { runs: R, work, ahead: params.ahead === "on", T: Math.max(...R.map((r) => r.T)) };
  },

  animation: {
    stepLabel: null,
    runLabel: "Run",
    runTitle: "Run the program with its file on each drive",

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
    const t = anim ? anim.t : 0, R = state.runs, ended = t >= state.T;
    const tiles = R.map((r) => {
      const done = t >= r.T;
      return { label: r.d.name, value: done ? secs(r.T) : "…", note: done ? `CPU busy ${Math.round(100 * r.busy)}% of the run` : `${secs(readTime(r.d))} to read a chunk` };
    });
    const hdd = R[0], x = hdd.T / R[2].T;
    tiles.push({
      label: "Hard disk → RAM",
      value: ended ? `${x.toFixed(x < 2 ? 2 : 1)}× faster` : "…",
      note: !ended ? "how much moving the file to RAM helps"
        : hdd.busy < 0.5 ? `I/O-bound: on the hard disk the CPU waited ${Math.round(100 * (1 - hdd.busy))}% of the time`
        : `compute-bound: on the hard disk the CPU was busy ${Math.round(100 * hdd.busy)}% of the time`,
    });
    return tiles;
  },
});

/* --- helpers and layout: FUNCTION DECLARATIONS, not consts. defineWidget paints
   before the module body below it has run, and a const is still in its dead zone. */

function secs(s) { return s < 1 ? `${s.toFixed(2)} s` : s < 100 ? `${s.toFixed(1)} s` : `${Math.round(s)} s`; }
/* round steps for the time axis, about six of them */
function ticks(max) {
  const raw = max / 6, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw);
  const out = [];
  for (let v = 0; v <= max + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

/* Lane labels in a column on the left from 600 px; below that each lane's
   label goes on a line above its rows. */
function layout(w) {
  const narrow = w < 600, top = narrow ? 118 : 96, LH = narrow ? 120 : 104;
  const ax = narrow ? 48 : 176, aw = w - ax - (narrow ? 74 : 96), keyY = top + 3 * LH + 6;
  return { narrow, top, LH, ax, aw, keyY, H: keyY + (narrow ? 84 : 66) };
}

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
function rect(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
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

function drawFigure({ ctx, colors, w, state, anim }) {
  const G = layout(w), { top, LH, ax, aw } = G, T = state.T, t = anim ? anim.t : 0;
  const started = t > 0, ended = t >= T - 1e-9, X = (s) => ax + (s / T) * aw;

  /* the sentence: before, during, after */
  let say, sub;
  if (!started) {
    say = `Read a 1 GB file in ${CHUNKS} chunks of ${CHUNK_MB} MB, working ${secs(state.work)} on each, with the file on three drives.`;
    sub = state.ahead ? "Read ahead is on: the drive reads the next chunk while the CPU works on this one." : "Each chunk is read, then worked on, then the next is read.";
  } else if (!ended) {
    say = `${secs(t)} into the runs`;
    sub = "An empty stretch in a CPU row is the CPU waiting for the drive.";
  } else {
    const hdd = state.runs[0], ram = state.runs[2], x = hdd.T / ram.T;
    say = `Hard disk ${secs(hdd.T)}, RAM ${secs(ram.T)}: moving the file to RAM made it ${x.toFixed(x < 2 ? 2 : 1)}× faster.`;
    sub = hdd.busy < 0.5 ? `On the hard disk the CPU waited ${Math.round(100 * (1 - hdd.busy))}% of the time: this task is I/O-bound.`
      : `On the hard disk the CPU was busy ${Math.round(100 * hdd.busy)}% of the time: this task is compute-bound.`;
  }
  const y1 = wrapped(ctx, colors, say, 12, 22, w - 24, 19, { size: "fsMd", weight: "600" });
  wrapped(ctx, colors, sub, 12, y1 + 2, w - 24, 16, { fill: colors.ink2 });

  /* the time axis, in seconds of the run */
  const bottom = top + 3 * LH - 14;
  ticks(T).forEach((v) => {
    const x = X(v);
    ctx.strokeStyle = colors.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
    label(ctx, colors, `${v} s`, x, top - 8, { size: "fsXs", fill: colors.ink3, align: "center" });
  });

  /* the three runs: the drive's row and the CPU's (call 6) */
  state.runs.forEach((run, k) => {
    const y = top + 8 + k * LH, spec = `${rate(run.d.bw)}${run.d.key === "ram" ? "" : `, ${delay(run.d.lat)} a read`}`;
    const ry = G.narrow ? y + 20 : y, rowH = 28;
    if (G.narrow) {
      label(ctx, colors, run.d.name, 12, y + 10, { weight: "600" });
      label(ctx, colors, `${spec} · ${secs(readTime(run.d))} a chunk`, 12 + measureW(ctx, colors, run.d.name, { weight: "600" }) + 10, y + 10, { size: "fsXs", fill: colors.ink3 });
    } else {
      label(ctx, colors, run.d.name, 12, y + 14, { weight: "600" });
      label(ctx, colors, spec, 12, y + 30, { size: "fsXs", fill: colors.ink3 });
      label(ctx, colors, `${secs(readTime(run.d))} to read a chunk`, 12, y + 44, { size: "fsXs", fill: colors.ink3 });
    }
    [["drive", ry + 4], ["CPU", ry + 40]].forEach(([nm, rowY]) => {
      rect(ctx, ax, rowY, aw, rowH, colors.surface2);
      label(ctx, colors, nm, ax - 8, rowY + rowH / 2, { size: "fsXs", fill: colors.ink3, align: "right", base: "middle" });
    });
    const bar = (s, e, rowY, fill, n) => {
      if (t <= s) return;
      const x0 = X(s), x1 = X(Math.min(e, t)), bw = x1 - x0;
      rect(ctx, x0, rowY, Math.max(0.8, bw - (bw > 3 ? 1 : 0)), rowH, fill);
      if (bw > 16) label(ctx, colors, String(n), (x0 + x1) / 2, rowY + rowH / 2, { size: "fsXs", weight: "600", fill: colors.surface, align: "center", base: "middle" });
    };
    run.s.forEach((c, i) => { bar(c.rs, c.re, ry + 4, colors.io, i + 1); bar(c.cs, c.ce, ry + 40, colors.compute, i + 1); });
    const done = t >= run.T - 1e-9, tx = ax + aw + 10;
    if (done) label(ctx, colors, secs(run.T), tx, ry + 26, { size: "fsMd", weight: "700", mono: true });
    else if (started) label(ctx, colors, "…", tx, ry + 26, { size: "fsMd", weight: "700" });
    if (started) label(ctx, colors, `${G.narrow ? "busy" : "CPU busy"} ${Math.round((100 * busyBy(run.s, t)) / Math.min(t, run.T))}%`, tx, ry + 46, { size: "fsXs", fill: colors.ink2 });
  });
  if (started && !ended) {
    const x = X(t);
    ctx.strokeStyle = colors.highlight; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, top - 2); ctx.lineTo(x, bottom + 2); ctx.stroke();
  }

  /* what the empty stretches are, and what is scaled */
  let ny = G.keyY + 12;
  ny = wrapped(ctx, colors, "An empty stretch in a CPU row: the CPU waiting for the drive. The axis is seconds of the run, played faster than real time.", 12, ny, w - 24, 15, { size: "fsXs", fill: colors.ink2 });
  wrapped(ctx, colors, "The SSD is an NVMe one; a SATA SSD reads about 500 MB/s. RAM is as a program reading a file from /dev/shm sees it.", 12, ny + 2, w - 24, 15, { size: "fsXs", fill: colors.ink3 });
}

function measureW(ctx, colors, s, opts) { label(ctx, colors, "", 0, 0, opts); return ctx.measureText(s).width; }
