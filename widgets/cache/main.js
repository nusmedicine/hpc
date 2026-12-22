/* cache — slot 7, "CPU Caches: Hits, Misses and Access Order".
 * DRAFT 2026-12-22, for notebook 03 (Memory · Hierarchy and Caching): cache
 * hits and misses, spatial and temporal locality, row-major and column-major
 * storage, and summing a matrix by rows against by columns.
 *
 * The misconception: a cache keeps the values you used, so the order you read
 * them in hardly matters. It loads whole lines. Read along the storage order
 * and every value of each line loaded gets used; read across it and each line
 * gives up one value, and is pushed out before the rest are wanted unless the
 * cache can hold a line for every row. Each of those misses is a wait.
 *
 * Designed in `_lab/cache-mock.html` (calls 1–9) and
 * `_lab/cache-motion-mock.html` (10–13), every call the recommendation
 * (catalogue § Slot 7):
 *   1. scaled down: an 8 × 8 matrix, lines of 4 values, 2 to 16 lines, the
 *      real sizes said on the figure;
 *   2. one fully associative cache, least recently used line pushed out;
 *   3. cache size a control (every read misses up to 7 lines, 16 from 8);
 *   4. storage order and reading order both choosable;
 *   5. three views: the grid, the memory strip, the cache;
 *   6. hits and misses counted (time added by 11–13);
 *   7. two new colour roles, --c-hit and --c-miss;
 *   8. one read per step, Run, and a speed;
 *   9. the title;
 *  10. retrieval and eviction drawn: on a miss the line travels up from
 *      memory into the top of the cache, the rest move down and the oldest
 *      drops out; on a hit the line moves to the top;
 *  11. a miss lasts ten times a hit on screen, the same 1 : 10 as the costs;
 *  12. a time bar of read costs on a fixed scale (the full bar is 64 misses);
 *  13. a readout tile for the time, compared with reading in storage order.
 *
 * compute() runs the whole trace (model.js); the animation is a clock, `anim.k`
 * reads begun and `anim.p` how far the last one has got (1 = finished),
 * revealing the precomputed steps. Every position comes from layout(), which
 * height() shares with draw().
 */
import { defineWidget } from "../core/index.js";
import { N, LINE, HIT_COST, MISS_COST, address, trace, lineCells } from "./model.js";

/* A read lasts its cost times this at Normal: a hit 60 ms, a miss 600 ms, so
   64 misses take about 40 s and reading in storage order about 13 s. One
   number, so the time on screen and the time bar cannot disagree (call 11). */
const MS_PER_UNIT = 60;
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "a hit takes 0.06 s, a miss 0.6 s", x: 1 },
  fast: { label: "Fast", detail: "three times as fast", x: 3 },
};
const LINES = (N * N) / LINE;

defineWidget({
  slug: "cache",
  title: "CPU Caches: Hits, Misses and Access Order",
  subtitle:
    "Every read checks the cache first. A hit finds the value there at once; a miss stalls while its whole "
    + "line of neighbouring values is copied in from memory, often pushing an older line out. The order data "
    + "is read in decides whether those neighbours are used before they are pushed out, and so how much of "
    + "the time goes on waiting.",
  layout: "side",
  status: "draft",
  height: (v) => layout(Number(v.lines), v.w ?? 760).H,

  params: {
    look: { type: "section", label: "The matrix" },
    stored: {
      type: "segmented", label: "Stored",
      options: [{ value: "row", label: "Row-major" }, { value: "col", label: "Column-major" }],
      default: "row",
      detail: "the order the values sit in memory: row after row, or column after column",
    },
    read: {
      type: "segmented", label: "Read",
      options: [{ value: "row", label: "By rows" }, { value: "col", label: "By columns" }],
      default: "col",
      detail: "which loop is inside: by rows reads along each row before moving down",
    },
    cachesec: { type: "section", label: "The cache" },
    lines: {
      type: "int", label: "Cache size (lines)", min: 2, max: 16, default: 4,
      detail: `each line holds ${LINE} neighbouring values; a real L1 cache holds about 512 lines of 64 bytes`,
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: reads already made */
    shown: { type: "int", min: 0, max: N * N, default: 0, hidden: true },
  },

  legend: [
    { token: "hit", label: "Hit: its line was in the cache", mark: "bar" },
    { token: "miss", label: "Miss: its line was copied in", mark: "bar" },
    { token: "surface-3", label: "In the cache, not read yet", mark: "bar" },
    { token: "highlight", label: "The read being made", mark: "line" },
  ],

  compute: ({ params }) => {
    const C = Number(params.lines);
    /* the same reads in storage order, for the time tile to compare against */
    return { steps: trace(params.stored, params.read, C), C, stored: params.stored, best: trace(params.stored, params.stored, C).at(-1).time };
  },

  animation: {
    stepLabel: "Next read",
    stepTitle: "Read the next value of the matrix",
    runLabel: "Run",
    runTitle: "Read the whole matrix",

    init: ({ params, fromScratch }) => {
      const k = fromScratch ? 0 : Math.min(N * N, Math.max(0, Number(params.shown) || 0));
      return { k, p: 1, done: k >= N * N };
    },

    /* the frame that begins a read also moves it on, or every read would
       lose a frame and a 60 ms hit would last a quarter longer */
    advance: (anim, { dt, params, state }) => {
      if (anim.p >= 1) {
        if (anim.k >= N * N) { anim.done = true; return false; }
        anim.k += 1; anim.p = 0;
      }
      const s = state.steps[anim.k - 1];
      anim.p = Math.min(1, anim.p + (dt * (SPEEDS[params.speed]?.x ?? 1)) / (MS_PER_UNIT * costOf(s)));
      if (anim.p < 1) return true;
      if (anim.k >= N * N) { anim.done = true; return false; }
      return anim.mode !== "step";
    },
  },

  draw: (args) => drawFigure(args),

  readout: ({ params, state, anim }) => {
    const k = finished(anim), s = k ? state.steps[k - 1] : { hits: 0, misses: 0, time: 0 };
    const done = k >= N * N, loads = state.steps.at(-1).misses / LINES, { best } = state;
    /* Read across the storage order with a cache of N lines or more, every
       line one pass touches is still there when the next pass comes back,
       so the order stops mattering. Said here, or a reader who has the cache
       at 16 sees two orders cost the same and concludes order never mattered. */
    const pass = params.read === "col" ? "column" : "row", across = params.read !== params.stored;
    return [
      { label: "Reads", value: `${k} of ${N * N}`, note: `an ${N} × ${N} matrix in ${LINES} lines of ${LINE}` },
      { label: "Hits", value: String(s.hits), note: k ? `hit rate ${Math.round((100 * s.hits) / k)}%` : "none read yet" },
      { label: "Misses", value: String(s.misses), note: `each copies a line of ${LINE} values in from memory` },
      {
        label: "Time",
        value: `${s.time} units`,
        note: !done ? `a hit costs ${HIT_COST}, a miss ${MISS_COST}`
          : s.time === best && across ? `the same as in storage order: the cache holds the ${N} lines each ${pass} touches`
          : s.time === best ? "the least it can be: each line loaded once"
          : `${(s.time / best).toFixed(1)}× the ${best} it takes in storage order`,
      },
      {
        label: "Each line",
        value: !done ? "…" : loads === 1 ? "loaded once" : `loaded ${loads} times`,
        note: !done ? "read the whole matrix to see"
          : loads === 1 && across ? `still in the cache each time the next ${pass} came back for its next value`
          : loads === 1 ? `all ${LINE} of its values read while it was in the cache`
          : "pushed out each time before the next of its values was read",
      },
    ];
  },
});

/* --- layout: shared by height() and draw() -------------------------------------
   FUNCTION DECLARATIONS, not consts: defineWidget paints before the module
   body below it has run, and a const helper is still in its dead zone then. */

/* grid and cache side by side, or the cache under the grid below 600 px,
   where a slot would be too narrow for its four values; there the outcome
   line and the scale note get room for more lines */
function layout(C, w) {
  const narrow = w < 600, cs = narrow ? Math.min(30, (w - 50) / N) : 32, gridW = N * cs;
  const gx = 30, gy = narrow ? 82 : 66, slotH = C <= 8 ? 28 : 20;
  const cx = narrow ? 12 : gx + gridW + 40, cw = w - 12 - cx;
  const cy = narrow ? gy + gridW + 46 : gy;
  const bottom = narrow ? cy + C * slotH + 18 : gy + Math.max(gridW + 18, C * slotH + 18);
  const stripY = bottom + 32, timeY = stripY + 80;
  return { narrow, cs, gx, gy, slotH, cx, cw, cy, stripY, timeY, H: timeY + (narrow ? 98 : 70) };
}

/* --- the clock ------------------------------------------------------------------ */

function costOf(s) { return s.hit ? HIT_COST : MISS_COST; }
/* reads finished: the one in flight is not counted until it lands */
function finished(anim) { return anim ? anim.k - (anim.p < 1 ? 1 : 0) : 0; }
function ease(x) { return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; }

/* --- drawing -------------------------------------------------------------------- */

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
function rect(ctx, x, y, w, h, fill, stroke, lw = 1) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); }
}
/* text broken at spaces to fit `room` px, a line every `lead` px */
function wrapped(ctx, colors, s, x, y, room, lead, opts) {
  label(ctx, colors, "", x, y, opts);   // sets the font measureText uses
  const out = [];
  for (const word of s.split(" ")) {
    const tryLine = out.length ? `${out.at(-1)} ${word}` : word;
    if (out.length && ctx.measureText(tryLine).width <= room) out[out.length - 1] = tryLine; else out.push(word);
  }
  out.forEach((line, i) => label(ctx, colors, line, x, y + i * lead, opts));
}
/* (r, c) at an address, for the memory strip */
function cellAt(a, stored) { return stored === "row" ? [Math.floor(a / N), a % N] : [a % N, Math.floor(a / N)]; }

function drawFigure({ ctx, colors, w, state, anim }) {
  const { steps, C, stored } = state, G = layout(C, w), hi = colors.highlight;
  const k = anim ? anim.k : 0, done = finished(anim);
  /* the read being made: in flight (`fly`, `e` how far, eased) or just landed */
  const cur = k ? steps[k - 1] : null, fly = anim && anim.p < 1 ? cur : null, e = fly ? ease(anim.p) : 1;
  const before = k >= 2 ? steps[k - 2].cache : [], cache = cur ? cur.cache : [];
  const tone = (s) => (s.hit ? colors.hit : colors.miss);
  /* each value read so far, by whether its read hit; and what the cache holds */
  const seen = new Map(steps.slice(0, done).map((s) => [`${s.r},${s.c}`, s.hit]));
  const held = new Set(cache.flatMap((l) => lineCells(l, stored).map(([r, c]) => `${r},${c}`)));
  const fillOf = (key) => (seen.has(key) ? (seen.get(key) ? colors.hit : colors.miss) : held.has(key) ? colors.surface3 : colors.surface2);

  /* the read, in the pseudocode's words, then what is happening to it */
  label(ctx, colors, cur ? `sum = sum + matrix[${cur.r}][${cur.c}]` : "sum = 0", 12, 16, { mono: true, weight: "600", fill: cur ? colors.ink1 : colors.ink3 });
  const said = !cur ? "nothing read yet, and the cache is empty"
    : `address ${cur.addr}, in line ${cur.line}: ` + (cur.hit ? "hit, read straight from the cache"
      : fly ? `miss, waiting while line ${cur.line} comes from memory…`
      : `miss, line ${cur.line} copied in${cur.evicted !== null ? `, line ${cur.evicted} pushed out` : ""}`);
  wrapped(ctx, colors, said, 12, 34, w - 24, 15, { size: "fsXs", mono: true, weight: cur ? "600" : "", fill: cur ? tone(cur) : colors.ink3 });

  /* the matrix as pictured; each cell shows its address */
  const { gx, gy, cs } = G;
  label(ctx, colors, "The matrix, as you picture it", 12, gy - 12, { weight: "600", fill: colors.ink2 });
  for (let r = 0; r < N; r++) {
    label(ctx, colors, String(r), gx - 8, gy + r * cs + cs / 2, { size: "fsXs", fill: colors.ink3, align: "right", base: "middle" });
    for (let c = 0; c < N; c++) {
      if (r === 0) label(ctx, colors, String(c), gx + c * cs + cs / 2, gy + N * cs + 11, { size: "fsXs", fill: colors.ink3, align: "center", base: "middle" });
      const key = `${r},${c}`, x = gx + c * cs, y = gy + r * cs;
      rect(ctx, x + 1, y + 1, cs - 2, cs - 2, fillOf(key));
      label(ctx, colors, String(address(r, c, stored)), x + cs / 2, y + cs / 2 + 0.5,
        { size: "fsXs", mono: true, fill: seen.has(key) ? colors.surface : colors.ink3, align: "center", base: "middle" });
    }
  }
  /* which values share a line: a thick outline round each */
  ctx.strokeStyle = colors.ink2; ctx.lineWidth = 1.5;
  for (let l = 0; l < LINES; l++) {
    const cells = lineCells(l, stored), rs = cells.map((p) => p[0]), cl = cells.map((p) => p[1]);
    const r0 = Math.min(...rs), c0 = Math.min(...cl);
    ctx.strokeRect(gx + c0 * cs + 0.75, gy + r0 * cs + 0.75, (Math.max(...cl) - c0 + 1) * cs - 1.5, (Math.max(...rs) - r0 + 1) * cs - 1.5);
  }
  if (cur) rect(ctx, gx + cur.c * cs, gy + cur.r * cs, cs, cs, null, hi, 2.5);

  /* memory, in address order: the strip the matrix really is. Drawn before
     the cache so a line on its way up passes over it, not under it. */
  const sy = G.stripY, gap = 3, mw = (w - 24 - gap * (LINES - 1)) / (N * N), lineX = (l) => 12 + l * (LINE * mw + gap);
  label(ctx, colors, `Memory, in address order: ${N * N} values in lines of ${LINE}`, 12, sy - 10, { weight: "600", fill: colors.ink2 });
  for (let a = 0; a < N * N; a++) {
    const l = Math.floor(a / LINE), x = 12 + a * mw + l * gap, [r, c] = cellAt(a, stored);
    rect(ctx, x, sy, mw - 1, 24, fillOf(`${r},${c}`));
    if (a % LINE === 0) label(ctx, colors, String(l), x + (LINE * mw) / 2, sy + 36, { size: "fsXs", fill: colors.ink3, align: "center", base: "middle" });
    if (cur && cur.addr === a) rect(ctx, x - 1, sy - 2, mw + 1, 28, null, hi, 2);
  }
  if (fly && !fly.hit) rect(ctx, lineX(fly.line) - 2, sy - 3, LINE * mw + 3, 30, null, colors.miss, 2);
  label(ctx, colors, "line", 12, sy + 50, { size: "fsXs", fill: colors.ink3, base: "middle" });

  /* the cache, most recently used line on top. In flight, each line is drawn
     between its old slot and its new one (call 10). */
  const { cx, cw, cy, slotH } = G;
  label(ctx, colors, `The cache: ${C} lines`, cx, cy - 12, { weight: "600", fill: colors.ink2 });
  if (!G.narrow || cw > 300) label(ctx, colors, "most recently used on top", cx + cw, cy - 12, { size: "fsXs", fill: colors.ink3, align: "right" });
  for (let i = 0; i < C; i++) {
    rect(ctx, cx, cy + i * slotH + 1, cw, slotH - 2, colors.surface, colors.grid);
    if (i >= cache.length) label(ctx, colors, "empty", cx + 10, cy + i * slotH + slotH / 2, { size: "fsXs", fill: colors.ink3, base: "middle" });
  }
  const step = Math.min(64, (cw - 80) / LINE);
  const slot = (line, y, alpha, stroke) => {
    ctx.save(); ctx.globalAlpha = alpha;
    rect(ctx, cx, y + 1, cw, slotH - 2, colors.surface2, stroke ?? colors.grid, stroke ? 2 : 1);
    label(ctx, colors, `line ${line}`, cx + 10, y + slotH / 2, { size: "fsXs", weight: "600", base: "middle" });
    lineCells(line, stored).forEach(([r, c], j) => {
      const used = cur && cur.r === r && cur.c === c;
      label(ctx, colors, `[${r}][${c}]`, cx + 70 + j * step, y + slotH / 2,
        { size: "fsXs", mono: true, weight: used ? "600" : "", fill: used ? hi : seen.has(`${r},${c}`) ? colors.ink1 : colors.ink3, base: "middle" });
    });
    ctx.restore();
  };
  const gone = (line, y) => label(ctx, colors, `line ${line} pushed out`, cx + cw, y, { size: "fsXs", weight: "600", fill: colors.miss, align: "right" });
  if (fly) {
    cache.forEach((line, i) => {
      const from = before.indexOf(line);
      if (from >= 0) slot(line, cy + (from + (i - from) * e) * slotH, 1, i === 0 ? tone(fly) : null);
    });
    if (!fly.hit) {
      /* the oldest line drops out of the bottom and fades */
      if (fly.evicted !== null) {
        slot(fly.evicted, cy + (C - 1 + e) * slotH, 1 - e, colors.miss);
        gone(fly.evicted, cy + (C + e) * slotH + 12);
      }
      /* the line coming up from memory: from its place in the strip to the top slot */
      const x0 = lineX(fly.line), x = x0 + (cx - x0) * e, y = sy + (cy - sy) * e, bw = LINE * mw + (cw - LINE * mw) * e;
      ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * e;
      rect(ctx, x, y + 1, bw, slotH - 2, colors.surface2, colors.miss, 2);
      label(ctx, colors, `line ${fly.line}`, x + 6, y + slotH / 2, { size: "fsXs", weight: "600", base: "middle" });
      ctx.restore();
    }
  } else {
    cache.forEach((line, i) => slot(line, cy + i * slotH, 1, i === 0 && cur ? tone(cur) : null));
    if (cur && cur.evicted !== null) gone(cur.evicted, cy + C * slotH + 13);
  }

  /* time: a segment per read as long as it cost, on a fixed scale (call 12) */
  const ty = G.timeY, bw = w - 24, u = bw / (N * N * MISS_COST);
  const spent = done ? steps[done - 1].time : 0, part = fly ? costOf(fly) * anim.p : 0;
  label(ctx, colors, "Time", 12, ty - 8, { weight: "600", fill: colors.ink2 });
  label(ctx, colors, `${Math.round(spent + part)} units`, 12 + bw, ty - 8, { size: "fsXs", mono: true, weight: "600", align: "right" });
  label(ctx, colors, "", 0, 0, { weight: "600" });
  const after = 12 + ctx.measureText("Time").width + 10, note = `a hit ${HIT_COST} unit, a miss ${MISS_COST}; the full bar is ${N * N} misses`;
  label(ctx, colors, "", 0, 0, { size: "fsXs" });
  if (after + ctx.measureText(note).width < 12 + bw - 90) label(ctx, colors, note, after, ty - 8, { size: "fsXs", fill: colors.ink3 });
  rect(ctx, 12, ty, bw, 20, colors.surface2);
  let x = 12;
  for (const s of steps.slice(0, done)) {
    const ww = costOf(s) * u;
    rect(ctx, x, ty, Math.max(0.5, ww - (s.hit ? 0 : 0.6)), 20, tone(s));   // a hairline between misses so they can be counted
    x += ww;
  }
  if (fly) rect(ctx, x, ty, part * u, 20, tone(fly));

  wrapped(ctx, colors, `Scaled down: a real line is 64 bytes, sixteen 4-byte values; a real L1 cache holds about 512 lines; and a miss to main memory costs 50 to 100 hits, not ${MISS_COST}.`,
    12, ty + 38, w - 24, 14, { size: "fsXs", fill: colors.ink3 });
}
