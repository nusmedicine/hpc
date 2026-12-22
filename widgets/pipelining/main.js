/* pipelining — slot 4, "Instruction Pipelining: Overlap and Hazards".
 * DRAFT 2026-12-22, for notebook 02-2 (CPU · Instruction Parallelism): its
 * non-pipelined and pipelined cycle tables, the 2-way superscalar table, and
 * its data and control hazards.
 *
 * The misconception: pipelining makes each instruction faster. It does not;
 * every instruction still takes three cycles. What changes is how many are in
 * flight at once, so the program finishes sooner, by up to the number of
 * stages and never more, and by less for a short program, whose first and
 * last cycles fill and empty the pipeline.
 *
 * Designed in `_lab/pipeline-mock.html`, two rounds; eleven calls, every one
 * the recommendation (catalogue § Slot 4):
 *   1. the schedule as a staircase, a row per instruction and a column per
 *      cycle, with the stages as boxes above it in the one-CPU view;
 *   2. the first page races all four CPUs on one clock (Show), one CPU with
 *      its boxes as the other setting;
 *   3. two pages, Overlap (a fact about the CPU) and Hazards (a fact about
 *      the program);
 *   4. operands are read at Decode and a result is ready the cycle after its
 *      Execute; no forwarding (model.js header says why);
 *   5. after a branch, fetching waits; guessing is the next widget's;
 *   6. three new roles, --c-fetch, --c-decode, --c-execute;
 *   7. 1 to 8 register-to-register instructions, default 4;
 *   8. the title;
 *   9. the CPU is two settings, Pipelined and Instructions in each stage, not
 *      a list of three: round 1's list read superscalar as a rival technique,
 *      and review asked "are both combined?" (Kenneth, 2026-12-22). Every
 *      real superscalar CPU is pipelined;
 *  10. the "not pipelined, two at once" corner kept, tagged a thought
 *      experiment, so the race shows each setting alone and then both;
 *  11. an empty stage is a "bubble" when pipelined and "idle" when not.
 *
 * compute() schedules the program on all four CPUs (model.js); the animation
 * is the clock, `anim.c` cycles run, revealing the schedule one column at a
 * time, with `anim.p` gliding the stage tokens from the last cycle to this.
 * Every position is computed by the layout functions below, which height()
 * shares with draw() so the canvas is exactly as tall as what it holds.
 */
import { defineWidget } from "../core/index.js";
import {
  STAGES, STAGE_NAMES, MODES, MAX_N, modeOf, overlapProgram, HAZARD_PROGRAMS,
  allSchedules, at, total, holdAt, lostCycles,
} from "./model.js";

/* one clock cycle at Normal: the tokens glide, then the cycle holds */
const GLIDE_MS = 420;
const HOLD_MS = 330;
const ROW = 24;        // a staircase row in the one-CPU view
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "a clock cycle about every ¾ second", x: 1 },
  fast: { label: "Fast", detail: "three times as fast", x: 3 },
};
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const cpuShown = { any: [{ param: "page", equals: "hazards" }, { param: "show", equals: "one" }] };

defineWidget({
  slug: "pipelining",
  title: "Instruction Pipelining: Overlap and Hazards",
  subtitle:
    "A CPU runs each instruction in three stages, fetch, decode and execute, one clock cycle each. "
    + "Pipelining overlaps them: while one instruction executes, the next is decoded and the one after "
    + "is fetched. Each instruction still takes three cycles, but several are in flight at once. A "
    + "superscalar CPU is also two wide. An instruction that needs the one before it, or follows a "
    + "branch, has to wait.",
  layout: "side",
  status: "draft",
  height: (v) => figureHeight(v),

  params: {
    look: { type: "section", label: "What to look at" },
    page: {
      type: "segmented", label: "Page",
      options: [{ value: "overlap", label: "Overlap" }, { value: "hazards", label: "Hazards" }],
      default: "overlap",
      detail: "overlap: how many instructions are in flight at once. Hazards: what stops them overlapping",
    },
    show: {
      type: "segmented", label: "Show",
      options: [{ value: "all", label: "All four CPUs" }, { value: "one", label: "One CPU" }],
      default: "all",
      detail: "all four on one clock, or one CPU with its stages drawn as boxes",
      when: { param: "page", equals: "overlap" },
    },
    n: {
      type: "int", label: "Instructions", min: 1, max: MAX_N, default: 4,
      detail: "none needs another's result, so nothing has to wait",
      when: { param: "page", equals: "overlap" },
    },
    prog: {
      type: "segmented", label: "Program",
      options: Object.entries(HAZARD_PROGRAMS).map(([value, p]) => ({ value, label: p.label })),
      default: "chain",
      detail: "four statements; x and y are already loaded",
      when: { param: "page", equals: "hazards" },
    },
    cpu: { type: "section", label: "The CPU", when: cpuShown },
    pipe: {
      type: "segmented", label: "Pipelined",
      options: [{ value: "no", label: "No" }, { value: "yes", label: "Yes" }],
      default: "yes",
      detail: "whether the next instruction starts before this one has finished",
      when: cpuShown,
    },
    width: {
      type: "segmented", label: "Instructions in each stage",
      options: [{ value: "1", label: "One at a time" }, { value: "2", label: "Two at once" }],
      default: "1",
      detail: "two at once needs two of every stage. Pipelined and two at once is superscalar",
      when: cpuShown,
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: clock cycles already run */
    shown: { type: "int", min: 0, max: 30, default: 0, hidden: true },
  },

  legend: [
    { token: "fetch", label: "Fetch", mark: "bar" },
    { token: "decode", label: "Decode", mark: "bar" },
    { token: "execute", label: "Execute", mark: "bar" },
    { token: "highlight", label: "The clock, and what is waiting", mark: "line" },
  ],

  compute: ({ params }) => {
    const P = params.page === "overlap" ? overlapProgram(params.n) : HAZARD_PROGRAMS[params.prog].prog;
    const S = allSchedules(P), race = racing(params), mode = modeOf(params.pipe === "yes", Number(params.width));
    const end = race ? Math.max(...Object.values(S).map(total)) : total(S[mode]);
    return { P, S, race, mode, end };
  },

  animation: {
    stepLabel: "Next cycle",
    stepTitle: "Advance the clock one cycle",
    runLabel: "Run",
    runTitle: "Run the clock until every instruction has finished",

    init: ({ params, state, fromScratch }) => {
      const c = fromScratch ? 0 : Math.min(state.end, Math.max(0, Number(params.shown) || 0));
      return { c, p: 1, rest: 0, done: c >= state.end };
    },

    advance: (anim, { dt, params, state }) => {
      dt *= SPEEDS[params.speed]?.x ?? 1;
      if (anim.p < 1) {
        anim.p = Math.min(1, anim.p + dt / GLIDE_MS);
        if (anim.p < 1) return true;
        if (anim.c >= state.end) { anim.done = true; return false; }
        if (anim.mode === "step") return false;
        anim.rest = HOLD_MS;
        return true;
      }
      if (anim.c >= state.end) { anim.done = true; return false; }
      if (anim.rest > 0) { anim.rest -= dt; return true; }
      anim.c += 1; anim.p = 0;
      return true;
    },
  },

  draw: (args) => drawFigure(args),

  readout: ({ params, state, anim }) => {
    const { P, S, race, mode } = state, n = P.length, c = anim ? anim.c : 0, T = (m) => total(S[m]);
    const x = (m) => `${(T("none") / T(m)).toFixed(2)}×`;
    if (race) {
      return [
        { label: "Not pipelined, one at a time", value: `${T("none")} cycles`, note: `3 × ${n}: the baseline` },
        { label: "Not pipelined, two at once", value: `${T("wide")} cycles`, note: `${x("wide")} faster: two of every stage` },
        { label: "Pipelined, one at a time", value: `${T("pipe")} cycles`, note: `${x("pipe")} faster: 3 + ${n} − 1, not 3 × ${n}` },
        { label: "Pipelined, two at once", value: `${T("super")} cycles`, note: `${x("super")} faster: both, heading for 2 × 3 = 6× as programs grow` },
        { label: "Cycles each instruction takes", value: "3", note: "in all four: what changes is how many are in flight" },
      ];
    }
    const sch = S[mode], lat = sch.map((s) => s.E - s.F + 1), lo = Math.min(...lat), hi = Math.max(...lat);
    return [
      { label: "Clock cycle", value: `${c} of ${total(sch)}`, note: `not pipelined, one at a time would take ${T("none")}` },
      { label: "Instructions finished", value: `${sch.filter((s) => s.E <= c).length} of ${n}`, note: `${(n / total(sch)).toFixed(2)} a cycle, once all are done` },
      { label: "Cycles each instruction takes", value: lo === hi ? String(lo) : `${lo}–${hi}`, note: hi > 3 ? "3, plus any cycles spent waiting" : "from its fetch to its execute, on every CPU" },
      params.page === "hazards"
        ? { label: "Cycles lost to hazards", value: String(lostCycles(sch, mode)), note: `against ${n} instructions with none, on this CPU` }
        : { label: "Speed-up", value: x(mode), note: "against not pipelined, one at a time" },
    ];
  },
});

/* --- layout: shared by height() and draw() ---------------------------------- */

function racing(params) { return params.page === "overlap" && params.show === "all"; }

/* the race as a 2×2 grid, or stacked four high where two panels side by side
   would leave cells too thin to read (under 560 px) */
function raceLayout(n, w) {
  const narrow = w < 560, rowH = n > 5 ? 17 : 22;
  if (narrow) {
    const block = 32 + n * rowH + 14;
    return { narrow, rowH, block, H: 4 + 4 * block };
  }
  const head = 30, block = 44 + n * rowH + 16;
  return { narrow, rowH, head, block, H: head + 2 * block + 4 };
}

/* FUNCTION DECLARATIONS, not consts: defineWidget paints before the module
   body below it has run, and a const helper is still in its dead zone then. */

/* the stage boxes are two slots deep when two instructions share a stage */
function stageH(mode) { return MODES[mode].width === 2 ? 84 : 60; }
function singleH(n, mode) { return 30 + stageH(mode) + 26 + 22 + n * ROW + 12; }

function figureHeight(v) {
  const n = v.page === "overlap" ? Number(v.n) : HAZARD_PROGRAMS[v.prog].prog.length;
  if (racing(v)) return raceLayout(n, v.w ?? 760).H;
  return singleH(n, modeOf(v.pipe === "yes", Number(v.width)));
}

/* --- drawing ------------------------------------------------------------------ */

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}

function hatch(ctx, x, y, w, h, col) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = col; ctx.lineWidth = 1;
  for (let k = -h; k < w; k += 5) { ctx.beginPath(); ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + h, y); ctx.stroke(); }
  ctx.restore(); ctx.strokeStyle = col; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function stageColors(colors) { return { F: colors.fetch, D: colors.decode, E: colors.execute }; }

function drawFigure({ ctx, colors, w, state, anim }) {
  const c = anim ? anim.c : 0, p = anim ? anim.p : 1;
  if (state.race) { drawRace(ctx, colors, w, state, c); return; }
  const sch = state.S[state.mode], n = sch.length;
  const yGrid = drawStages(ctx, colors, sch, w, 8, state.mode, c, p);
  drawStaircase(ctx, colors, sch, { x: 12, y: yGrid + 22, w: w - 24, rowH: ROW, axis: 3 * n, labelW: 110, c });
  label(ctx, colors, "Cycle by cycle", 12, yGrid + 14, { weight: "600", fill: colors.ink2 });
  label(ctx, colors, `cycle ${c} of ${total(sch)}`, w - 12, yGrid + 14, { size: "fsXs", fill: colors.ink3, align: "right" });
}

/** One schedule as a staircase: a row per instruction, a column per cycle up to `axis`. */
function drawStaircase(ctx, colors, sched, { x, y, w, rowH, axis, labelW, c }) {
  const S = stageColors(colors), cw = (w - labelW) / axis, rows = sched.length * rowH;
  for (let k = 1; k <= axis; k++) {
    const cx = x + labelW + (k - 1) * cw;
    if (k === c) { ctx.fillStyle = colors.surface3; ctx.fillRect(cx, y, cw, rows); }
    ctx.strokeStyle = colors.grid; ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(cx) + 0.5, y + 0.5, Math.round(cw), rows);
  }
  sched.forEach((s, i) => {
    const ry = y + i * rowH;
    if (labelW) label(ctx, colors, s.text, x, ry + rowH / 2, { size: "fsXs", mono: true, fill: colors.ink2, base: "middle" });
    for (let k = s.F; k <= Math.min(s.E, c); k++) {
      const cx = x + labelW + (k - 1) * cw + 1.5, st = k === s.F ? "F" : k < s.D ? "wait" : k === s.D ? "D" : "E";
      if (st === "wait") { hatch(ctx, cx, ry + 2, cw - 3, rowH - 4, colors.ink3); continue; }
      ctx.fillStyle = S[st]; ctx.fillRect(cx, ry + 2, cw - 3, rowH - 4);
      if (cw > 14) label(ctx, colors, st, cx + (cw - 3) / 2, ry + rowH / 2, { size: "fsXs", weight: "600", fill: colors.surface, align: "center", base: "middle" });
    }
  });
  if (c > 0) {
    const cx = x + labelW + Math.min(c, axis) * cw;
    ctx.strokeStyle = colors.highlight; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, y - 2); ctx.lineTo(cx, y + rows + 2); ctx.stroke();
  }
}

/** The three stages as boxes and the instructions in them at cycle c, gliding from c − 1. Returns the y below. */
function drawStages(ctx, colors, sched, w, y0, mode, c, p) {
  const S = stageColors(colors), width = MODES[mode].width, piped = MODES[mode].pipelined;
  /* two side columns and three boxes share the width, and a box must hold a
     token with room to spare: 2 (TW + 8) + 3 (TW + 12) + 4 gap = w − 24, for
     TW capped at 104. A fixed 104 put tokens past their boxes at 566 px. */
  const gap = w < 640 ? 16 : 26, TH = 20, TW = Math.min(104, Math.floor((w - 24 - 4 * gap - 52) / 5));
  const QW = TW + 8, DW = TW + 8, bw = (w - 24 - QW - DW - gap * 4) / 3, bh = stageH(mode), top = y0 + 22;
  const box = (k) => ({ x: 12 + QW + gap + k * (bw + gap), y: top, w: bw, h: bh });
  label(ctx, colors, "waiting to start", 12, y0 + 10, { size: "fsXs", fill: colors.ink3 });
  label(ctx, colors, "finished", w - 12 - DW, y0 + 10, { size: "fsXs", fill: colors.ink3 });

  const now = at(sched, c), order = ["queued", "F", "wait", "D", "E", "done"], idx = (x) => order.indexOf(x);
  STAGES.forEach((st, k) => {
    const b = box(k), here = now.filter((x) => x === st || (st === "F" && x === "wait")).length;
    ctx.fillStyle = colors.surface2; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = S[st]; ctx.lineWidth = 2; ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    label(ctx, colors, STAGE_NAMES[st], b.x + b.w / 2, b.y - 6, { size: "fsXs", weight: "600", fill: S[st], align: "center" });
    /* an empty stage with work both past it and still to come. A half-full
       one is visible in the staircase, and a label there read as "empty" */
    const past = now.some((x) => idx(x) > idx(st === "F" ? "wait" : st)), ahead = now.some((x) => idx(x) < idx(st));
    if (c > 0 && here === 0 && past && ahead) {
      /* a bubble is a slot a hazard emptied; a CPU that is not pipelined leaves
         two stages idle every cycle by design (call 11) */
      const word = piped ? (bw > 150 ? "bubble: nothing to do" : "bubble") : "idle";
      label(ctx, colors, word, b.x + b.w / 2, b.y + b.h - 9, { size: "fsXs", fill: colors.ink3, align: "center", base: "middle" });
    }
    if (k < 2) {
      const ax = b.x + b.w + 4, ay = b.y + b.h / 2;
      ctx.strokeStyle = colors.axis; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + gap - 8, ay); ctx.stroke();
      ctx.fillStyle = colors.axis;
      ctx.beginPath(); ctx.moveTo(ax + gap - 6, ay); ctx.lineTo(ax + gap - 12, ay - 4); ctx.lineTo(ax + gap - 12, ay + 4); ctx.fill();
    }
  });

  /* where instruction i sits at a cycle. The side columns hold only as many
     tokens as the boxes are tall, the next to start and the latest to finish
     on top; the rest are hidden and counted, or eight ran into the staircase */
  const SLOTS = Math.floor((bh + 4) / (TH + 4));
  function where(cc) {
    const st = at(sched, cc), slot = { F: 0, D: 0, E: 0 }, out = [];
    const done = st.map((s, i) => (s === "done" ? i : -1)).filter((i) => i >= 0).reverse();
    let qi = 0;
    st.forEach((s, i) => {
      if (s === "queued" || s === "done") {
        const k = s === "queued" ? qi++ : done.indexOf(i), x = s === "queued" ? 16 + TW / 2 : w - 12 - DW + 4 + TW / 2;
        out[i] = [x, top + TH / 2 + Math.min(k, SLOTS - 1) * (TH + 4), s, k >= SLOTS];
        return;
      }
      const k = s === "E" ? 2 : s === "D" ? 1 : 0, b = box(k), j = slot[s === "wait" ? "F" : s]++;
      out[i] = [b.x + b.w / 2, width === 2 ? b.y + b.h / 2 + (j - 0.5) * (TH + 10) : b.y + b.h / 2 - 8, s, false];
    });
    return { out, queued: qi, done: done.length };
  }
  const WA = where(Math.max(0, c - 1)), WB = where(c), f = ease(p);
  for (const [k, x] of [[WB.queued, 12], [WB.done, w - 12 - DW]]) {
    if (k > SLOTS) label(ctx, colors, `+ ${k - SLOTS} more`, x + 4, top + (SLOTS - 1) * (TH + 4) + TH + 10, { size: "fsXs", fill: colors.ink3, base: "middle" });
  }
  sched.forEach((s, i) => {
    const [x0, y0a, , hidA] = WA.out[i], [x1, y1, st, hidB] = WB.out[i];
    const x = x0 + (x1 - x0) * f, y = y0a + (y1 - y0a) * f;
    /* a hidden token fades as it comes into view or leaves it */
    const alpha = (hidA ? f : 1) * (hidB ? 1 - f : 1);
    if (alpha <= 0.02) return;
    const plain = st === "queued" || st === "done" || st === "wait";
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = st === "wait" ? colors.surface : plain ? colors.surface3 : S[st];
    ctx.beginPath(); ctx.roundRect(x - TW / 2, y - TH / 2, TW, TH, TH / 2); ctx.fill();
    if (st === "wait") { ctx.setLineDash([3, 3]); ctx.strokeStyle = colors.ink3; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]); }
    label(ctx, colors, s.text, x, y + 0.5, { size: "fsXs", mono: true, weight: "600", fill: plain ? colors.ink2 : colors.surface, align: "center", base: "middle" });
    ctx.restore();
  });

  /* what is holding things up, under Fetch, where nothing else is drawn */
  const hold = p > 0.6 ? holdAt(sched, c, mode) : null;
  if (hold) {
    const b = box(0);
    ctx.font = `600 ${colors.fsXs} ${colors.font}`;
    /* centred under Fetch, but never off the canvas's left edge */
    label(ctx, colors, hold, Math.max(12 + ctx.measureText(hold).width / 2, b.x + b.w / 2), b.y + b.h + 14, { size: "fsXs", weight: "600", fill: colors.highlight, align: "center" });
  }
  return top + bh + 26;
}

/** The race: rows pipelined or not, columns one or two at once, all on one clock and one axis. */
function drawRace(ctx, colors, w, state, c) {
  const { P, S } = state, n = P.length, axis = 3 * n, L = raceLayout(n, w);
  const panelHead = (m, x, y, pw) => {
    const T = total(S[m]), done = c >= T;
    const status = done ? `all ${n} in ${T} cycles` : `${S[m].filter((s) => s.E <= c).length} of ${n} finished`;
    const tag = m === "wide" ? "a thought experiment" : m === "super" ? "superscalar" : "";
    label(ctx, colors, status, x, y, { size: "fsXs", weight: done ? "600" : "", fill: done ? colors.ink1 : colors.ink3 });
    if (tag) label(ctx, colors, tag, x + pw, y, { size: "fsXs", fill: colors.ink3, align: "right" });
  };
  if (L.narrow) {
    const labelW = 86;
    Object.keys(MODES).forEach((m, k) => {
      const y0 = 4 + k * L.block;
      label(ctx, colors, MODES[m].label, 12, y0 + 14, { weight: "600" });
      panelHead(m, 12 + labelW, y0 + 28, w - 24 - labelW);
      drawStaircase(ctx, colors, S[m], { x: 12, y: y0 + 34, w: w - 24, rowH: L.rowH, axis, labelW, c });
    });
    return;
  }
  const labelW = 86, gapC = 22, pw = (w - 24 - labelW - gapC) / 2, colX = [12 + labelW, 12 + labelW + pw + gapC];
  ["One at a time", "Two at once"].forEach((t, j) => label(ctx, colors, t, colX[j] + pw / 2, 18, { weight: "600", align: "center" }));
  [[false, "Not pipelined"], [true, "Pipelined"]].forEach(([piped, rowName], r) => {
    const y0 = L.head + r * L.block;
    label(ctx, colors, rowName, 12, y0 + 16, { weight: "600" });
    [1, 2].forEach((width, j) => {
      const m = modeOf(piped, width);
      panelHead(m, colX[j], y0 + 36, pw);
      drawStaircase(ctx, colors, S[m], j === 0
        ? { x: 12, y: y0 + 44, w: labelW + pw, rowH: L.rowH, axis, labelW, c }
        : { x: colX[1], y: y0 + 44, w: pw, rowH: L.rowH, axis, labelW: 0, c });
    });
  });
}
