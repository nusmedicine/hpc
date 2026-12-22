/* hierarchy — slot 6, "The Memory Hierarchy: Levels, Hits and Misses".
 * DRAFT 2026-12-22, for notebook 03 (Memory · Hierarchy and Caching): the
 * levels of memory and their latencies, what a cache, a hit and a miss are,
 * and the notebook's example of a read of 0x100 passed down from L1 to RAM.
 *
 * The misconception: a cache that answers 95% of reads makes memory about 95%
 * as fast as the cache, and a miss costs a little more than a hit. A read that
 * misses everywhere walks down four levels and costs about a hundred L1 reads;
 * at the defaults the 5 reads in 100 that miss L1 take more than half the time.
 *
 * Designed in `_lab/hierarchy-mock.html` over four rounds, every call the
 * recommendation (catalogue § Slot 6):
 *   1. two pages, Read by read and Many reads; storage named, never read;
 *   2. typical times: L1 1 ns, L2 4, L3 12, RAM 80;
 *   3. each level looked in adds its time (97 ns from RAM);
 *   4. one linear time scale;
 *   5. a human scale: if one L1 read took a second;
 *   6. Many reads: three rates, 100 reads in exact proportion, shuffled;
 *   7. a read lasts as long as it costs on Many reads (25 ms a ns at Normal);
 *   8. four new colour roles, --c-from-l1 … --c-from-ram;
 *   9. the title;
 *  10. Read by read: a press is one level looked in, the copy up, or a hit;
 *  11. a sentence at the top saying what just happened, and why it matters;
 *  12. RAM close up: memory as 4-byte values with their addresses;
 *  13. the line moving: sixteen values lifted together, level by level;
 *  14. four controls: Reads, Step, Read them once or twice, Caches;
 *  15. caches that fill, least recently used pushed out, each line copied
 *      into every level above where it was found;
 *  16. on the right, the time bars of the reads around the current one and a
 *      square per read coloured by where it was served, a row per pass.
 *
 * compute() runs every read (model.js); the animation is a clock, `anim.k`
 * steps begun and `anim.p` how far the last has got (1 = finished), revealing
 * the precomputed steps. Every position comes from layoutOne()/layoutMany(),
 * which height() shares with draw().
 */
import { defineWidget } from "../core/index.js";
import { LEVELS, RAM, costTo, LINE, VALUE, START, SIZES, lineOf, readList, simulate, manyReads } from "./model.js";

/* Read by read: a look or a hit holds the screen 1.3 s at Normal, a copy
   0.6 s plus 1 s for each level the line climbs (call 10). Many reads: a read
   lasts its cost times MS_PER_NS, an L1 hit 25 ms and a trip to RAM 2.4 s
   (call 7). Motion fills the first 60% of a step; the rest is time to read. */
const STEP_MS = 1300, COPY_MS = 600, CLIMB_MS = 1000, MS_PER_NS = 25, MOVE = 0.6;
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "a step takes about a second; on Many reads, 25 ms for each ns a read costs", x: 1 },
  fast: { label: "Fast", detail: "two and a half times as fast", x: 2.5 },
};
const TONES = ["fromL1", "fromL2", "fromL3", "fromRam"];
const STRIDES = [4, 8, 16, 32, 64, 128];
const one = { param: "page", equals: "one" }, many = { param: "page", equals: "many" };

defineWidget({
  slug: "hierarchy",
  title: "The Memory Hierarchy: Levels, Hits and Misses",
  subtitle:
    "Each read checks L1 first, then L2, L3 and RAM, each level larger and slower than the one before, and "
    + "the access time adds up at each level checked. When the value is found, the whole cache line holding it "
    + "is copied into the levels above, so later reads of nearby data are hits. A small fraction of misses can "
    + "account for most of the total access time.",
  layout: "side",
  status: "draft",
  height: (v) => (v.page === "many" ? layoutMany(v.w ?? 760).H : layoutOne(v.w ?? 760).H),

  params: {
    page: {
      type: "segmented", label: "Page",
      options: [{ value: "one", label: "Read by read" }, { value: "many", label: "Many reads" }],
      default: "one",
      detail: "follow each read down the levels, or see what 100 reads cost together",
    },
    readsec: { type: "section", label: "The reads", when: one },
    n: {
      type: "int", label: "Reads", min: 1, max: 16, default: 4, when: one,
      detail: `values read one after another, starting at address 0x${START.toString(16).toUpperCase()}`,
    },
    stride: {
      type: "segmented", label: "Step between reads (bytes)",
      options: STRIDES.map((s) => ({ value: String(s), label: String(s) })),
      default: "4", when: one,
      detail: `how far apart the values sit; a line is ${LINE} bytes`,
    },
    passes: {
      type: "segmented", label: "Read them",
      options: [{ value: "1", label: "Once" }, { value: "2", label: "Twice" }],
      default: "1", when: one,
      detail: "twice reads the same values again, in the same order",
    },
    cachesec: { type: "section", label: "The caches", when: one },
    size: {
      type: "segmented", label: "Lines in L1 · L2 · L3",
      options: Object.entries(SIZES).map(([value, c]) => ({ value, label: c.join(" · ") })),
      default: "medium", when: one,
      detail: "scaled down: a real L1 holds about 500 lines, a real L3 hundreds of thousands",
    },
    ratesec: { type: "section", label: "Where reads are found", when: many },
    h1: { type: "int", label: "L1 catches (%)", min: 50, max: 100, default: 95, when: many, detail: "of all reads" },
    h2: { type: "int", label: "L2 catches (%)", min: 0, max: 100, step: 5, default: 50, when: many, detail: "of the reads L1 misses" },
    h3: { type: "int", label: "L3 catches (%)", min: 0, max: 100, step: 5, default: 50, when: many, detail: "of the reads L1 and L2 miss; RAM has the rest" },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: steps already made */
    shown: { type: "int", min: 0, max: 200, default: 0, hidden: true },
  },

  legend: [
    { token: "from-l1", label: "Found in L1: 1 ns", mark: "bar" },
    { token: "from-l2", label: "Found in L2: 5 ns", mark: "bar" },
    { token: "from-l3", label: "Found in L3: 17 ns", mark: "bar" },
    { token: "from-ram", label: "Found in RAM: 97 ns", mark: "bar" },
    { token: "highlight", label: "The read being made", mark: "line" },
  ],

  compute: ({ params, rng }) => {
    if (params.page === "many") {
      const reads = manyReads(params.h1, params.h2, params.h3, rng.next);
      return { page: "many", reads, total: reads.length };
    }
    const n = params.n, stride = Number(params.stride), passes = Number(params.passes), cap = SIZES[params.size];
    const list = readList(n, stride, passes), steps = simulate(list, cap);
    return { page: "one", n, stride, passes, cap, list, steps, total: steps.length, lines: new Set(list.map(lineOf)).size };
  },

  animation: {
    stepLabel: "Next step",
    stepTitle: "Read by read: look in the next level. Many reads: make the next read",
    runLabel: "Run",
    runTitle: "Play every step to the end",

    init: ({ params, state, fromScratch }) => {
      const k = fromScratch ? 0 : Math.min(state.total, Math.max(0, Number(params.shown) || 0));
      return { k, p: 1, done: k >= state.total };
    },

    /* the frame that begins a step also moves it on, as in the cache widget */
    advance: (anim, { dt, params, state }) => {
      if (anim.p >= 1) {
        if (anim.k >= state.total) { anim.done = true; return false; }
        anim.k += 1; anim.p = 0;
      }
      anim.p = Math.min(1, anim.p + (dt * (SPEEDS[params.speed]?.x ?? 1)) / durOf(state, anim.k - 1));
      if (anim.p < 1) return true;
      if (anim.k >= state.total) { anim.done = true; return false; }
      return anim.mode !== "step";
    },
  },

  draw: (args) => (args.state.page === "many" ? drawMany(args) : drawOne(args)),

  readout: ({ state, anim }) => {
    const k = finished(anim);
    if (state.page === "many") {
      const done = state.reads.slice(0, k), t = done.reduce((s, lv) => s + costTo(lv), 0);
      const missed = done.filter((lv) => lv > 0), mt = missed.reduce((s, lv) => s + costTo(lv), 0);
      return [
        { label: "Reads", value: `${k} of ${state.total}`, note: "in the proportions the three rates give" },
        { label: "Misses", value: String(missed.length), note: k ? `reads not found in L1: ${t ? Math.round((100 * mt) / t) : 0}% of the time${k < state.total ? " so far" : ""}` : "reads not found in L1" },
        { label: "Average", value: k ? `${(t / k).toFixed(1)} ns` : "…", note: k ? `${(t / k / LEVELS[0].ns).toFixed(1)}× an L1 read` : "a read's time, averaged over the reads made" },
      ];
    }
    const served = state.steps.slice(0, k).filter(serving), t = served.reduce((s, x) => s + costTo(x.lv), 0);
    const by = LEVELS.map((l, i) => [l.name, served.filter((x) => x.lv === i).length]).filter(([, c]) => c);
    const { n, stride, passes, cap, lines } = state;
    return [
      { label: "Reads", value: `${served.length} of ${state.list.length}`, note: `${n === 1 ? "one value" : `${n} values, ${stride} bytes apart`}${passes === 2 ? ", read twice" : ""}` },
      { label: "Lines", value: `${lines} line${lines === 1 ? "" : "s"}`, note: `the data spans; the caches hold ${cap[0]}, ${cap[1]} and ${cap[2]}` },
      { label: "Found in", value: by.length ? by.map(([name, c]) => `${name} ${c}`).join(" · ") : "…", note: "reads so far, by the level that had the value" },
      { label: "Time", value: `${t} ns`, note: served.length ? `${(t / served.length).toFixed(1)} ns a read on average` : "each level looked in adds its time" },
    ];
  },
});

/* --- the clock --------------------------------------------------------------------
   FUNCTION DECLARATIONS, not consts: defineWidget paints before the module body
   below it has run, and a const helper is still in its dead zone then. */

function durOf(state, i) {
  if (state.page === "many") return MS_PER_NS * costTo(state.reads[i]);
  const s = state.steps[i];
  return s.kind === "copy" ? COPY_MS + CLIMB_MS * s.from : STEP_MS;
}
/* steps finished: the one in flight is not counted until it lands */
function finished(anim) { return anim ? anim.k - (anim.p < 1 ? 1 : 0) : 0; }
function serving(s) { return s.kind === "hit" || s.kind === "found"; }
function ease(x) { return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; }
function hex(n) { return "0x" + n.toString(16).toUpperCase(); }
function lineName(L) { return `${hex(L)}–${hex(L + LINE - 1)}`; }
function human(s) { return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`; }
function plural(n, word) { return `${n} ${word}${n === 1 ? "" : "s"}`; }

/* --- layout: shared by height() and draw() ------------------------------------------ */

/* The footnotes under RAM, by setting. Here so height() can count their lines. */
function footnotes(cap) {
  return [
    `Addresses are written in hexadecimal: ${hex(START)} is ${START}, and ${hex(START + VALUE)}, four bytes on, is ${START + VALUE}.`,
    `Caches scaled down: L1 holds ${plural(cap[0], "line")}, L2 ${cap[1]}, L3 ${cap[2]}; a real L1 holds about 500, a real L3 hundreds of thousands. A full cache pushes out the line used longest ago.`,
    "Times typical of a current CPU, a few ns either way. Storage is slower still and never read here: an SSD takes about 100 µs, a disk about 5 ms.",
  ];
}
/* lines a footnote wraps to, from a generous 6.4 px a character at --fs-xs */
function noteRows(w) {
  return footnotes([4, 8, 16]).reduce((t, s) => t + Math.ceil((s.length * 6.4) / (w - 24)), 0);
}

/* Levels on the left and the time of each read on the right from 700 px;
   below that the time column goes under RAM. The narration has room for two
   lines of each sentence at every width. */
function layoutOne(w) {
  const two = w >= 700, rowH = 64, y0 = 140;
  const colW = two ? Math.min(600, Math.max(420, Math.round(w * 0.6))) : w - 24;
  const my = y0 + 4 * rowH + 40, noteY = my + 88, notesEnd = noteY + noteRows(w) * 14;
  const tx = two ? colW + 28 : 12, bw = two ? w - tx - 12 : w - 24, ty = two ? y0 : notesEnd + 40;
  const sq = Math.min(20, Math.floor((bw - 30) / 16));
  return { two, rowH, y0, colW, my, noteY, tx, bw, ty, sq, H: two ? notesEnd + 6 : ty + 204 + 2 * (sq + 3) + 8 };
}

/* the grid of 100 reads beside where the time went, or above it below 600 px */
function layoutMany(w) {
  const narrow = w < 600, cs = Math.min(26, Math.floor((w - 24) / 10)), gx = 12, gy = 96;
  const keyY = gy + 10 * cs + 16;
  const tx = narrow ? 12 : gx + 10 * cs + 40, by = narrow ? keyY + 64 : gy, bw = w - tx - 12;
  const timeY = Math.max(keyY + 60, by + 4 * 58 + 24) + (narrow ? 0 : 0);
  return { narrow, cs, gx, gy, keyY, tx, by, bw, timeY, H: timeY + 52 };
}

/* where each level and its slots sit; shared by the drawing and the line's
   flight. L1 holds one row of slots; L2 and L3 two rows once they hold more
   than four lines. The slots take what the box leaves after its labels. */
function geom(G) {
  const widths = [0.78, 0.86, 0.93, 1], lx = 12 + 70, lw = G.colW - 70;
  return LEVELS.map((l, i) => {
    const bw = lw * widths[i], x = lx + (lw - bw) / 2, y = G.y0 + i * G.rowH;
    const sw = Math.max(60, Math.min(320, bw - 160));
    return { x, bw, y, sw, sx: x + bw - sw - 10, sy: y + 8 };
  });
}
function slotRect(L, G, cap, i, j) {
  const rows = i > 0 && cap[i] > 4 ? 2 : 1, per = cap[i] / rows, g = L[i];
  const h = (G.rowH - 16 - (rows - 1) * 4) / rows, w = (g.sw - (per - 1) * 4) / per;
  return { x: g.sx + (j % per) * (w + 4), y: g.sy + Math.floor(j / per) * (h + 4), w, h };
}

/* --- drawing ---------------------------------------------------------------------- */

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
function rect(ctx, x, y, w, h, fill, stroke, lw = 1) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); }
}
function measure(ctx, colors, s, opts) { label(ctx, colors, "", 0, 0, opts); return ctx.measureText(s).width; }
/* text broken at spaces to fit `room` px, a line every `lead` px; returns the y after it */
function wrapped(ctx, colors, s, x, y, room, lead, opts) {
  label(ctx, colors, "", x, y, opts);   // sets the font measureText uses
  const out = [];
  for (const word of s.split(" ")) {
    const tryLine = out.length ? `${out.at(-1)} ${word}` : word;
    if (out.length && ctx.measureText(tryLine).width <= room) out[out.length - 1] = tryLine; else out.push(word);
  }
  out.forEach((line, i) => label(ctx, colors, line, x, y + i * lead, opts));
  return y + out.length * lead;
}
/* the sentence at the top: what is happening, said the way you would say it */
function narrate(ctx, colors, w, say, sub, tone) {
  const y = wrapped(ctx, colors, say, 12, 22, w - 24, 19, { size: "fsMd", weight: "600", fill: tone ?? colors.ink1 });
  if (sub) wrapped(ctx, colors, sub, 12, y + 2, w - 24, 16, { fill: colors.ink2 });
}

/* what a step says: the sentence, and the second line with the time or the idea */
function said(s) {
  const L = LEVELS;
  if (s.kind === "miss") return [`It looks in ${L[s.lv].name}: the line ${lineName(s.line)} is not there. A miss.`, `${s.spent} ns so far.`];
  if (s.kind === "found") return [`RAM holds every address, so the value is found, but looking took ${L[RAM].ns} ns.`,
    s.seenLine ? `${s.spent} ns. This line was read before, but every cache has pushed it out since.` : `${s.spent} ns in all, with the CPU waiting the whole time: a memory stall.`];
  if (s.kind === "hit") {
    const why = s.lv === 0 ? (s.seenAddr ? "Data used once is often used again soon: temporal locality." : "It came in with an earlier read's line: spatial locality.")
      : s.lv === 1 ? "L1 had pushed this line out to make room, but L2 still had it."
      : "L1 and L2 had pushed this line out, but L3 still had it.";
    return [`${L[s.lv].name} has it: a hit${s.lv ? ` after missing ${s.lv === 1 ? "L1" : "L1 and L2"}` : ""}.`, `${s.spent} ns. ${why}`];
  }
  const into = [...Array(s.from).keys()].reverse().map((i) => L[i].name).join(", ").replace(/, ([^,]*)$/, " and $1");
  const gone = s.evicted.map((e, i) => (e === null ? null : `${hex(e)}'s line from ${L[i].name}`)).filter(Boolean);
  return [`Its whole line, ${lineName(s.line)}, sixteen values, is copied up into ${into}.`,
    gone.length ? `${gone.length > 1 ? "Full caches" : "A full cache"} pushed out the line used longest ago: ${gone.join(", ")}.`
      : "A cache never takes one value, always the 64-byte line it sits in. The level below keeps its copy."];
}

function drawSlot(ctx, colors, r, L, i, readAddr, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha;
  if (L === undefined || L === null) { rect(ctx, r.x, r.y, r.w, r.h, colors.surface, colors.grid); ctx.restore(); return; }
  const mine = readAddr !== null && lineOf(readAddr) === L;
  rect(ctx, r.x, r.y, r.w, r.h, colors.surface3, mine ? colors.highlight : colors.grid, mine ? 2 : 1);
  if (i === 0) {
    /* L1 shows the line's sixteen values; the one being read lights */
    const per = LINE / VALUE, tw = (r.w - 8) / per;
    for (let j = 0; j < per; j++) {
      const on = mine && (readAddr - L) / VALUE === j;
      rect(ctx, r.x + 4 + j * tw, r.y + 4, Math.max(1, tw - 1), 12, on ? colors.highlight : colors.surface2);
    }
    const name = r.w > 90 ? lineName(L) : r.w > 38 ? hex(L) : "";
    if (name) label(ctx, colors, name, r.x + r.w / 2, r.y + r.h - 10, { size: "fsXs", mono: true, align: "center", base: "middle" });
  } else if (r.w > 34) label(ctx, colors, hex(L), r.x + r.w / 2, r.y + r.h / 2, { size: "fsXs", mono: true, weight: mine ? "700" : "", align: "center", base: "middle" });
  ctx.restore();
}

function drawOne({ ctx, colors, w, state, anim }) {
  const G = layoutOne(w), { rowH, y0, colW } = G, { steps, list, cap, n } = state, twice = state.passes === 2;
  const k = anim ? anim.k : 0, fly = anim && anim.p < 1 && k > 0, p = fly ? Math.min(1, anim.p / MOVE) : 1, e = ease(p);
  const cur = k ? steps[k - 1] : null, Lv = geom(G), tone = (lv) => colors[TONES[lv]];
  const copying = cur && cur.kind === "copy" && fly;
  const cp = copying ? Math.min(1, anim.p / 0.85) * cur.from : 0;    // phases: one per level copied into
  const marks = [null, null, null, null];
  if (cur) steps.slice(0, k).forEach((s) => { if (s.read === cur.read && s.lv >= 0) marks[s.lv] = s.kind; });
  const readAddr = cur ? cur.a : null;
  /* a slot holding the line lights only once the read has reached its level, or
     the figure would answer "where will it be found?" before the read gets there */
  const reached = !cur ? -1 : cur.kind === "copy" ? RAM : cur.kind === "miss" ? -1 : cur.lv;
  const litAt = (i) => (i <= reached ? readAddr : null);

  /* the sentence, then which read this is */
  if (!cur) narrate(ctx, colors, w, `The CPU will read ${n === 1 ? "one value" : `${n} values, ${state.stride} bytes apart,`} starting at address ${hex(START)}${twice ? ", then read them all again" : ""}.`,
    "An address says where in memory a value is: RAM is drawn close up under the levels. Press Next step to follow the first read.");
  else { const [say, sub] = said(cur); narrate(ctx, colors, w, say, sub, cur.kind === "miss" ? colors.miss : cur.kind === "copy" ? null : colors.hit); }
  if (cur) label(ctx, colors, `read ${cur.read + 1} of ${list.length}: ${hex(cur.a)}` + (w >= 600 ? `, in the line ${lineName(cur.line)}` : "")
    + (twice && cur.read >= n ? "  ·  second time through" : ""), 12, 104, { mono: true, weight: "600", fill: colors.highlight });
  else {
    const first = list.slice(0, n), shown = first.length > 6 ? [...first.slice(0, 5).map(hex), "…", hex(first.at(-1))] : first.map(hex);
    label(ctx, colors, `reads: ${shown.join(", ")}${twice ? ", then the same again" : ""}`, 12, 104, { mono: true, fill: colors.ink2 });
  }

  /* the caches: as before the copy for levels it has not reached, after for those it has */
  const caches = cur ? (copying ? cur.before.map((c, i) => (i >= cur.from - cp + 1e-9 ? cur.caches[i] : c)) : cur.caches) : [[], [], []];
  const phase = copying ? Math.min(cur.from - 1, Math.floor(cp)) : null, dst = copying ? cur.from - 1 - phase : null, u = copying ? ease(cp - phase) : 0;
  const moving = copying && cp < cur.from;
  label(ctx, colors, "CPU", 62, y0 - 26, { weight: "700", base: "middle" });   // beside where the dot returns
  LEVELS.forEach((l, i) => {
    const { x, bw, y } = Lv[i], on = cur && cur.lv === i;
    rect(ctx, x, y + 3, bw, rowH - 6, colors.surface2, on ? colors.highlight : colors.grid, on ? 2.5 : 1);
    rect(ctx, x, y + 3, 6, rowH - 6, tone(i));
    label(ctx, colors, l.long, x + 14, y + rowH / 2 - 8, { weight: "600", base: "middle" });
    label(ctx, colors, i < RAM ? `${l.ns} ns to look · ${plural(cap[i], "line")}` : `${l.ns} ns to look`, x + 14, y + rowH / 2 + 10, { size: "fsXs", fill: colors.ink3, base: "middle" });
    if (i < RAM) { if (!(moving && dst === i)) for (let j = 0; j < cap[i]; j++) drawSlot(ctx, colors, slotRect(Lv, G, cap, i, j), caches[i][j], i, litAt(i)); }
    else label(ctx, colors, "every address: close up below", x + bw - 12, y + rowH / 2, { size: "fsXs", fill: colors.ink3, align: "right", base: "middle" });
    if (marks[i]) {
      const mx = x + 14 + measure(ctx, colors, l.long, { weight: "600" }) + 10;
      label(ctx, colors, marks[i], mx, y + rowH / 2 - 8, { weight: "700", fill: marks[i] === "miss" ? colors.miss : colors.hit, base: "middle" });
    }
  });
  if (moving) {
    /* the level being reached: its old lines shift along to make room; the one pushed out fades */
    for (let j = 0; j < cap[dst]; j++) drawSlot(ctx, colors, slotRect(Lv, G, cap, dst, j), undefined, dst, null);   // empty slots first
    cur.before[dst].forEach((L, j) => {
      const r0 = slotRect(Lv, G, cap, dst, j);
      if (j + 1 < cap[dst]) {
        const r1 = slotRect(Lv, G, cap, dst, j + 1);
        drawSlot(ctx, colors, { x: r0.x + (r1.x - r0.x) * u, y: r0.y + (r1.y - r0.y) * u, w: r0.w, h: r0.h }, L, dst, readAddr);
      } else {
        drawSlot(ctx, colors, r0, L, dst, readAddr, 1 - u);
        label(ctx, colors, "pushed out", r0.x + r0.w / 2, r0.y + r0.h + 9, { size: "fsXs", weight: "600", fill: colors.miss, align: "center", base: "middle" });
      }
    });
  }

  /* the read, a dot in the lane: down to the level being looked in, then back up */
  if (cur) {
    const prev = k >= 2 && steps[k - 2].read === cur.read ? steps[k - 2].lv : -0.9;
    const to = cur.kind === "copy" ? -0.9 : cur.lv, from = cur.kind === "copy" ? cur.from : prev;
    const f = cur.kind === "copy" ? (copying ? ease(Math.min(1, cp / cur.from)) : 1) : e;
    const y = y0 + (from + (to - from) * f) * rowH + rowH / 2;
    ctx.beginPath(); ctx.arc(46, y, 7, 0, Math.PI * 2); ctx.fillStyle = colors.highlight; ctx.fill();
  }

  /* RAM close up: the two lines of memory around the address being read */
  const base = Math.floor((cur ? cur.a : START) / (2 * LINE)) * 2 * LINE;
  const my = G.my, cells = (2 * LINE) / VALUE, cw = (w - 24) / cells, cellX = (j) => 12 + j * cw;
  const held = new Set(caches.flat());
  const head = `RAM, close up: memory numbered byte by byte. Each box is one ${VALUE}-byte value.`, headOpts = { weight: "600", fill: colors.ink2 };
  label(ctx, colors, measure(ctx, colors, head, headOpts) < w - 24 ? head : `RAM, close up: a box per ${VALUE}-byte value`, 12, my - 24, headOpts);
  for (let j = 0; j < cells; j++) {
    const addr = base + j * VALUE;
    rect(ctx, cellX(j) + 1, my, cw - 2, 26, held.has(lineOf(addr)) ? colors.surface3 : colors.surface2, colors.grid);
    if (j % 4 === 0) label(ctx, colors, hex(addr), cellX(j) + 1, my + 38, { size: "fsXs", mono: true, fill: colors.ink3 });
    if (cur && addr === cur.a) {
      rect(ctx, cellX(j), my - 2, cw, 30, null, colors.highlight, 2.5);
      label(ctx, colors, hex(addr), cellX(j) + cw / 2, my - 9, { size: "fsXs", mono: true, weight: "700", fill: colors.highlight, align: "center" });
    }
  }
  const per = LINE / VALUE;
  for (let h = 0; h < 2; h++) {
    const bx0 = cellX(h * per) + 1, bx1 = cellX(h * per + per) - 1, by = my + 46;
    ctx.strokeStyle = colors.ink2; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(bx0, by); ctx.lineTo(bx0, by + 6); ctx.lineTo(bx1, by + 6); ctx.lineTo(bx1, by); ctx.stroke();
    const long = `one line: ${lineName(base + h * LINE)}, ${LINE} bytes, always moved together`, opts = { size: "fsXs", weight: "600", align: "center" };
    label(ctx, colors, measure(ctx, colors, long, opts) < bx1 - bx0 - 8 ? long : `one line: ${lineName(base + h * LINE)}`, (bx0 + bx1) / 2, by + 20, opts);
  }
  let ny = G.noteY;
  footnotes(cap).forEach((s, i) => { ny = wrapped(ctx, colors, s, 12, ny, w - 24, 14, { size: "fsXs", fill: i < 2 ? colors.ink2 : colors.ink3 }); });

  /* the line in flight, from the level below to the level being reached */
  if (moving) {
    const to = slotRect(Lv, G, cap, dst, 0);
    const fr = dst + 1 === RAM ? { x: cellX((cur.line - base) / VALUE), y: my, w: cw * per, h: 26 } : slotRect(Lv, G, cap, dst + 1, 0);
    const r = { x: fr.x + (to.x - fr.x) * u, y: fr.y + (to.y - fr.y) * u, w: fr.w + (to.w - fr.w) * u, h: fr.h + (to.h - fr.h) * u };
    rect(ctx, r.x, r.y, r.w, r.h, colors.surface3, colors.highlight, 2);
    if (r.w > 80) label(ctx, colors, lineName(cur.line), r.x + r.w / 2, r.y + r.h / 2, { size: "fsXs", mono: true, weight: "600", align: "center", base: "middle" });
  }

  /* the time of the reads around the current one, on one scale; in brackets, the
     time if an L1 read took a second (calls 4, 5) */
  const { tx, bw, ty, sq } = G, max = costTo(RAM);
  label(ctx, colors, "Time of each read, on one scale", tx, ty - 26, { weight: "600", fill: colors.ink2 });
  label(ctx, colors, `the full bar is ${max} ns; in brackets, if an L1 read took 1 s`, tx, ty - 10, { size: "fsXs", fill: colors.ink3 });
  const at = cur ? cur.read : 0, first = Math.max(0, Math.min(at - 2, list.length - 4));
  list.slice(first, first + 4).forEach((a, rr) => {
    const r = first + rr, y = ty + 18 + rr * 46;
    const mine = steps.map((s, i) => ({ s, i })).filter(({ s }) => s.read === r && s.ns > 0), begun = mine.filter(({ i }) => i < k);
    let x = tx, spent = 0;
    rect(ctx, tx, y, bw, 16, colors.surface2);
    for (const { s, i } of begun) {
      const frac = i === k - 1 && fly ? p : 1, ww = ((s.ns * frac) / max) * bw;
      rect(ctx, x, y, ww, 16, tone(s.lv)); x += ww; spent += s.ns * frac;
    }
    const landed = begun.length === mine.length && !(fly && mine.at(-1).i === k - 1 && p < 1);
    label(ctx, colors, `${r + 1}. ${hex(a)}` + (begun.length ? `   ${Math.round(spent)} ns` : "") + (landed ? `   (${human(Math.round(spent))})` : ""),
      tx, y - 5, { size: "fsXs", mono: true, fill: begun.length ? colors.ink1 : colors.ink3 });
  });

  /* every read as a square, coloured by where it was served: a row per pass, so
     the second pass sits under the first, value by value (call 16) */
  const sy = ty + 18 + 3 * 46 + 34, inset = twice ? 30 : 0;
  label(ctx, colors, "Where each read was found", tx, sy, { size: "fsXs", fill: colors.ink2 });
  list.forEach((a, r) => {
    const row = twice && r >= n ? 1 : 0, x = tx + inset + (r - row * n) * sq, y = sy + 8 + row * (sq + 3);
    if (twice && r - row * n === 0) label(ctx, colors, row ? "2nd" : "1st", tx, y + sq / 2, { size: "fsXs", fill: colors.ink3, base: "middle" });
    const s = steps.findIndex((x) => x.read === r && serving(x));
    const lit = s < k && !(s === k - 1 && fly && p < 1);
    rect(ctx, x + 1, y, sq - 2, sq - 2, lit ? tone(steps[s].lv) : colors.surface2);
    if (cur && r === cur.read) rect(ctx, x, y - 1, sq, sq, null, colors.highlight, 2);
  });
}

function drawMany({ ctx, colors, w, state, anim }) {
  const G = layoutMany(w), { cs, gx, gy } = G, reads = state.reads, tone = (lv) => colors[TONES[lv]];
  const k = anim ? anim.k : 0, fly = anim && anim.p < 1 && k > 0, f = fly ? k - 1 : null, t = fly ? anim.p : 0;
  const done = reads.slice(0, finished(anim));
  const count = [0, 0, 0, 0]; reads.forEach((lv) => count[lv]++);
  const tot = (xs) => xs.reduce((s, lv) => s + costTo(lv), 0), full = tot(reads);
  const misses = reads.filter((lv) => lv > 0), mt = tot(misses);

  /* the sentence: before, during, after */
  if (!fly && done.length === reads.length) narrate(ctx, colors, w, `${count[0]} of 100 reads were L1 hits and took ${count[0] * costTo(0)} ns. The other ${misses.length} took ${mt} ns.`,
    `The ${misses.length} misses took ${full ? Math.round((100 * mt) / full) : 0}% of the time. Average ${(full / 100).toFixed(1)} ns a read: ${(full / 100 / LEVELS[0].ns).toFixed(1)}× an L1 read.`);
  else if (fly) {
    const lv = reads[f];
    const what = lv === 0 ? "found in L1: a hit" : lv === RAM ? "missed L1, L2 and L3: waiting on RAM…" : `missed ${lv === 1 ? "L1" : "L1 and L2"}, found in ${LEVELS[lv].name}`;
    narrate(ctx, colors, w, `Read ${f + 1}: ${what}`, `${costTo(lv)} ns`, tone(lv));
  } else narrate(ctx, colors, w, `100 reads: L1 finds ${count[0]} of them, L2 ${count[1]}, L3 ${count[2]}, and RAM the other ${count[3]}.`,
    "Each read takes as long as it costs. Press Run, or Next step to go one read at a time.");

  /* the grid, then how to read it */
  for (let i = 0; i < 100; i++) {
    const x = gx + (i % 10) * cs, y = gy + Math.floor(i / 10) * cs;
    rect(ctx, x + 1, y + 1, cs - 2, cs - 2, i < done.length ? tone(reads[i]) : colors.surface2);
    if (f !== null && i === f) rect(ctx, x, y, cs, cs, null, colors.highlight, 2.5);
  }
  label(ctx, colors, "Each square is one read, coloured by where its value was found.", gx, G.keyY, { size: "fsXs", fill: colors.ink2 });

  /* the time of the reads found at each level, on one scale */
  const { tx, by, bw } = G, maxT = Math.max(...count.map((c, lv) => c * costTo(lv)), 1);
  label(ctx, colors, "Time by level", tx, by - 30, { weight: "600", fill: colors.ink2 });
  label(ctx, colors, "total time of the reads found at each level, on one scale", tx, by - 14, { size: "fsXs", fill: colors.ink3 });
  LEVELS.forEach((l, i) => {
    const y = by + 8 + i * 58, m = done.filter((lv) => lv === i).length, part = f !== null && reads[f] === i ? t : 0;
    label(ctx, colors, `${l.name}: ${plural(m, "read")} × ${costTo(i)} ns = ${m * costTo(i)} ns`, tx, y + 10, { mono: true });
    rect(ctx, tx, y + 18, bw, 16, colors.surface2);
    rect(ctx, tx, y + 18, (((m + part) * costTo(i)) / maxT) * bw, 16, tone(i));
  });

  /* time, read after read: the bar ends where these 100 reads end */
  const ty = G.timeY, tw = w - 24, spent = tot(done), part = f !== null ? costTo(reads[f]) * t : 0;
  label(ctx, colors, "Time, read after read", 12, ty - 8, { weight: "600", fill: colors.ink2 });
  label(ctx, colors, `${Math.round(spent + part)} ns`, 12 + tw, ty - 8, { size: "fsXs", mono: true, weight: "600", align: "right" });
  rect(ctx, 12, ty, tw, 22, colors.surface2);
  let x = 12;
  for (const lv of done) { const ww = (costTo(lv) / full) * tw; rect(ctx, x, ty, Math.max(0.6, ww - (ww > 3 ? 0.6 : 0)), 22, tone(lv)); x += ww; }
  if (f !== null) rect(ctx, x, ty, (part / full) * tw, 22, tone(reads[f]));
  label(ctx, colors, `the bar ends where these 100 reads end, ${full} ns`, 12, ty + 38, { size: "fsXs", fill: colors.ink3 });
}
