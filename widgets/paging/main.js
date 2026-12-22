/* paging — slot 11, "Virtual Memory: Pages, Frames and Swapping".
 * DRAFT 2026-12-23, for notebook 05-3 (Memory Management): its two processes
 * with four 4 KB pages each, eight frames and two page tables, and its swapping
 * simulation with random replacement.
 *
 * Two misconceptions. First, that the address a program uses is where its data
 * sits in RAM, so two programs using the same address would collide. Each
 * process has its own page table, and the same virtual address in two
 * processes lands in two different frames. Second, that a program needing more
 * memory than the machine has just runs a little slower. Pages that do not fit
 * go to the drive, and with random access a program that overflows RAM by a
 * tenth makes its memory accesses about 60 times slower on an SSD.
 *
 * Designed in `_lab/paging-mock.html`, every call the recommendation
 * (catalogue § Slot 11):
 *   1. one widget, two pages, Translation and Swapping;
 *   2. the notebook's processes A and B, 4 KB pages, eight frames, its two
 *      tables, addresses 0x0000–0x3FFF;
 *   3. the address in hex and binary, page number and offset apart, both
 *      processes translating it at once;
 *   4. isolation said in a sentence, not a control;
 *   5. random accesses; the share that fault is 1 − RAM ÷ memory needed; RAM
 *      100 ns; a fault one 4 KB read from widget 8's drives;
 *   6. 16 GB of RAM; 1, 2, 4 or 8 copies, each 1, 2, 3, 4 or 6 GB;
 *   7. swap on an SSD or a hard disk, default SSD;
 *   8. average access time against memory needed, log scale, RAM marked;
 *   9. motion. Translation: the address pops in beside each process's entry
 *      for its page, follows that entry's line to the frame, its page digit
 *      turning into the frame number as it arrives; nothing crosses the figure
 *      (Kenneth's review, round 2, version A of `_lab/translation-mock.html`).
 *      Swapping: 40 random accesses over 1 GB blocks, a fault bringing a block
 *      in from the drive while a random one goes out, a fault drawn about six
 *      times as long as a hit and the tally at real times;
 *  10. the time is a memory access past the caches, said on the figure;
 *  11. colours: processes --c-group-a/b, blocks in RAM --c-hit, on the drive
 *      --c-miss; no new roles;
 *  12. the title.
 *
 * compute() builds the access stream from the seeded rng (model.js); the
 * animation is a clock, `anim.t`, revealing it. Every position comes from
 * layoutTr() and layoutSw(), which height() shares with draw().
 */
import { defineWidget } from "../core/index.js";
import {
  PAGE, SPACE, FRAMES, PROCS, TABLE, translate, RAM_GB, MEM_S, DRIVES, COPIES, EACH_GB,
  faultTime, faultShare, access, ACCESSES, stream, ownerOf,
} from "./model.js";

/* Seconds of watching: the translation, and a hit and a fault on Swapping. A
   fault really takes about a thousand times as long as a hit; drawn at that
   ratio the hits would not be seen, so it is about six, said on the figure. */
const TR_S = 3.2, HIT_S = 0.18, FAULT_S = 1.1;
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "a page fault takes about a second to watch", x: 1 },
  fast: { label: "Fast", detail: "two and a half times as fast", x: 2.5 },
};
const tr = { param: "page", equals: "tr" }, sw = { param: "page", equals: "sw" };

defineWidget({
  slug: "paging",
  title: "Virtual Memory: Pages, Frames and Swapping",
  subtitle:
    "A program uses virtual addresses. Memory is divided into pages, and each process has a page table that "
    + "maps each of its pages to a frame of physical memory, so the same address in two processes maps to two "
    + "different physical addresses. Pages that do not fit in RAM are kept on a drive, and each access to one is a page "
    + "fault that waits for the drive.",
  layout: "side",
  status: "draft",
  height: (v) => (v.page === "sw" ? layoutSw(v.w ?? 760, Number(v.copies) * Number(v.each)).H : layoutTr(v.w ?? 760).H),

  params: {
    page: {
      type: "segmented", label: "Page",
      options: [{ value: "tr", label: "Translation" }, { value: "sw", label: "Swapping" }],
      default: "tr",
      detail: "follow one address through two page tables, or run more programs than RAM can hold",
    },
    trsec: { type: "section", label: "The address", when: tr },
    addr: {
      type: "int", label: "Virtual address", min: 0, max: SPACE - 4, step: 4, default: 0x2a3c, when: tr,
      format: (v) => hex(v),
      detail: "used by both processes; four pages of 4 KB, 0x0000 to 0x3FFF",
    },
    swsec: { type: "section", label: "The programs", when: sw },
    copies: {
      type: "segmented", label: "Copies of the program",
      options: COPIES.map((c) => ({ value: String(c), label: String(c) })),
      default: "2", when: sw,
      detail: "each copy is a separate process with its own memory",
    },
    each: {
      type: "segmented", label: "Memory each",
      options: EACH_GB.map((g) => ({ value: String(g), label: `${g} GB` })),
      default: "6", when: sw,
      detail: `the machine has ${RAM_GB} GB of RAM`,
    },
    drive: {
      type: "segmented", label: "Swap on",
      options: [{ value: "ssd", label: "SSD" }, { value: "hdd", label: "Hard disk" }],
      default: "ssd", when: sw, display: true,
      detail: "where the pages that do not fit in RAM are kept",
    },
    seed: {
      type: "int", label: "Seed", min: 1, max: 10, default: 3, when: sw,
      detail: "which blocks start in RAM, and which are accessed",
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: how far into the animation, in percent */
    shown: { type: "int", min: 0, max: 100, default: 0, hidden: true },
  },

  legend: ({ params }) => (params.page === "sw"
    ? [
      { token: "hit", label: "A block of memory in RAM", mark: "bar" },
      { token: "miss", label: "A block swapped out to the drive", mark: "bar" },
      { token: "highlight", label: "The block being accessed", mark: "line" },
    ]
    : [
      { token: "group-a", label: "Process A", mark: "bar" },
      { token: "group-b", label: "Process B", mark: "bar" },
      { token: "highlight", label: "The address being translated", mark: "line" },
    ]),

  compute: ({ params, rng }) => {
    if (params.page !== "sw") return { page: "tr", addr: params.addr, T: TR_S };
    const n = Number(params.copies), each = Number(params.each), S = stream(n, each, rng.next);
    let t = 0;
    const seq = S.seq.map((g) => { const d = g.hit ? HIT_S : FAULT_S, x = { ...g, s: t, e: t + d }; t += d; return x; });
    return { page: "sw", n, each, need: S.need, start: S.start, seq, T: t };
  },

  animation: {
    stepLabel: null,
    runLabel: { param: "page", labels: { tr: "Translate", sw: "Run" }, default: "Run" },
    runTitle: { param: "page", labels: { tr: "Follow the address through both page tables", sw: `Play ${ACCESSES} memory accesses` }, default: "Play" },

    init: ({ params, state, fromScratch }) => {
      const t = fromScratch ? 0 : (state.T * Math.min(100, Math.max(0, Number(params.shown) || 0))) / 100;
      return { t, done: t >= state.T };
    },

    advance: (anim, { dt, params, state }) => {
      anim.t = Math.min(state.T, anim.t + (dt / 1000) * (SPEEDS[params.speed]?.x ?? 1));
      if (anim.t >= state.T) { anim.done = true; return false; }
      return true;
    },
  },

  draw: (args) => (args.state.page === "sw" ? drawSw(args) : drawTr(args)),

  readout: ({ params, state, anim }) => {
    const t = anim ? anim.t : 0;
    if (state.page === "tr") {
      const a = state.addr, done = t >= state.T - 1e-9, x = translate("A", a);
      return [
        { label: "Virtual address", value: hex(a), note: `page ${x.page}, offset ${hex(x.off, 3)}` },
        ...PROCS.map((P) => {
          const y = translate(P, a);
          return { label: `Process ${P}`, value: done ? hex(y.phys) : "…", note: done ? `page ${y.page} is in frame ${y.frame}` : "the physical address, once translated" };
        }),
      ];
    }
    const { n, each, need } = state, key = params.drive, D = DRIVES[key], tavg = access(need, key);
    const done = state.seq.filter((g) => g.e <= t + 1e-9), faults = done.filter((g) => !g.hit).length;
    return [
      { label: "Memory needed", value: `${need} GB`, note: `${n} × ${each} GB; ${need <= RAM_GB ? "all of it fits in RAM" : `${need - RAM_GB} GB does not fit in ${RAM_GB} GB of RAM`}` },
      { label: "Accesses", value: `${done.length} of ${ACCESSES}`, note: done.length ? `${faults} page fault${faults === 1 ? "" : "s"} so far` : "to random places in the memory in use" },
      { label: "Average access", value: time(tavg), note: need <= RAM_GB ? "RAM's time: nothing is on the drive" : `${times(tavg / MEM_S)} RAM's 100 ns, swapping to the ${inSentence(D.name)}` },
    ];
  },
});

/* --- helpers and layout: FUNCTION DECLARATIONS, not consts. defineWidget paints
   before the module body below it has run, and a const is still in its dead zone. */

function hex(n, d = 4) { return `0x${n.toString(16).toUpperCase().padStart(d, "0")}`; }
function H(n) { return n.toString(16).toUpperCase(); }
/* the drive as it reads inside a sentence: "the SSD", "the hard disk" */
function inSentence(name) { return name === name.toUpperCase() ? name : name.toLowerCase(); }
function time(s) {
  return s < 1e-6 ? `${Math.round(s * 1e9)} ns` : s < 1e-3 ? `${(s * 1e6).toPrecision(s < 1e-5 ? 2 : 3)} µs`
    : s < 1 ? `${(s * 1e3).toPrecision(3)} ms` : `${s.toPrecision(3)} s`;
}
function times(x) { return `${Math.round(x).toLocaleString("en-US")} times`; }
function clamp(u) { return Math.max(0, Math.min(1, u)); }
function ease(u) { u = clamp(u); return u * u * (3 - 2 * u); }
function lerp(a, b, u) { return a + (b - a) * u; }
function bez(p0, p1, p2, p3, u) { const v = 1 - u; return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3; }
/* a pop: overshoot to 1.25 and settle at 1 */
function pop(u) { u = clamp(u); return u < 0.6 ? 1.25 * ease(u / 0.6) : 1.25 - 0.25 * ease((u - 0.6) / 0.4); }
/* a point a share `t` of the way along a polyline, by length */
function walk(pts, t) {
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  let need = clamp(t) * L;
  for (let i = 0; i < seg.length; i++) {
    if (need <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, need / seg[i]) : 1; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; }
    need -= seg[i];
  }
  return pts.at(-1);
}

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
  return ctx.measureText(s).width;
}
function box(ctx, x, y, w, h, fill, stroke, lw = 1) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); }
}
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

/* ---------------------------------------------------------------- Translation */

/* The tables either side of the frames from 680 px, the lines running across;
   below that A's table above the frames and B's below, the lines running down,
   because the address needs a gap wider than itself to travel in. */
function layoutTr(w) {
  if (w >= 680) {
    const top = 146, FH = 30, FP = 34, PP = (FRAMES * FP) / 4, PH = 44, pw = 150, fw = 170, fx = (w - fw) / 2;
    const entry = (P, p) => ({ x: P === "A" ? 12 : w - 12 - pw, y: top + p * PP + (PP - PH) / 2 - 2, w: pw, h: PH });
    const frame = (f) => ({ x: fx, y: top + f * FP, w: fw, h: FH });
    const resY = top + FRAMES * FP + 30;
    return {
      narrow: false, axis: 0, addrY: 82, entry, frame, resY, H: resY + 104,
      heads: [["A", 12, top - 12], ["mem", fx, top - 12], ["B", w - 12 - pw, top - 12]],
      ends: (P, e, f) => (P === "A"
        ? { x0: e.x + e.w, y0: e.y + e.h / 2, x1: f.x, y1: f.y + f.h / 2 }
        : { x0: e.x, y0: e.y + e.h / 2, x1: f.x + f.w, y1: f.y + f.h / 2 }),
    };
  }
  const top = 164, EH = 40, GAP = 76, FH = 44, ew = (w - 24 - 18) / 4, cw = (w - 24 - 28) / FRAMES;
  const fy = top + EH + GAP, by = fy + FH + GAP;
  const entry = (P, p) => ({ x: 12 + p * (ew + 6), y: P === "A" ? top : by, w: ew, h: EH });
  const frame = (f) => ({ x: 12 + f * (cw + 4), y: fy, w: cw, h: FH });
  const resY = by + EH + 50;
  return {
    narrow: true, axis: 1, addrY: 106, entry, frame, resY, H: resY + 124,
    heads: [["A", 12, top - 10], ["B", 12, by + EH + 18]],
    ends: (P, e, f) => (P === "A"
      ? { x0: e.x + e.w / 2, y0: e.y + e.h, x1: f.x + f.w / 2, y1: f.y }
      : { x0: e.x + e.w / 2, y0: e.y, x1: f.x + f.w / 2, y1: f.y + f.h }),
  };
}
function curvePts(c, axis, n = 32) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    if (axis === 0) { const m = (c.x0 + c.x1) / 2; return [bez(c.x0, m, m, c.x1, u), bez(c.y0, c.y0, c.y1, c.y1, u)]; }
    const m = (c.y0 + c.y1) / 2; return [bez(c.x0, c.x0, c.x1, c.x1, u), bez(c.y0, m, m, c.y1, u)];
  });
}
function curve(ctx, c, axis) {
  ctx.beginPath(); ctx.moveTo(c.x0, c.y0);
  if (axis === 0) { const m = (c.x0 + c.x1) / 2; ctx.bezierCurveTo(m, c.y0, m, c.y1, c.x1, c.y1); }
  else { const m = (c.y0 + c.y1) / 2; ctx.bezierCurveTo(c.x0, m, c.x1, m, c.x1, c.y1); }
  ctx.stroke();
}
/* the address as a chip, its page or frame digit in the highlight colour; returns its width */
function chip(ctx, colors, x, y, digit, off, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.font = `700 ${colors.fsSm} ${colors.mono}`;
  const parts = ["0x", digit, off], ws = parts.map((p) => ctx.measureText(p).width), tw = ws[0] + ws[1] + ws[2] + 12;
  box(ctx, -tw / 2, -12, tw, 24, colors.surface, colors.highlight, 2);
  let tx = -tw / 2 + 6;
  [colors.ink3, colors.highlight, colors.ink1].forEach((f, i) => { label(ctx, colors, parts[i], tx, 1, { mono: true, weight: "700", base: "middle", fill: f }); tx += ws[i]; });
  ctx.restore();
}
function chipWidth(ctx, colors, off) { ctx.font = `700 ${colors.fsSm} ${colors.mono}`; return ctx.measureText(`0x0${off}`).width + 12; }

function drawTr({ ctx, colors, w, state, anim }) {
  const G = layoutTr(w), a = state.addr, u = anim ? anim.t / state.T : 0, lx = 12;
  const pg = Math.floor(a / PAGE), off = a % PAGE, offS = H(off).padStart(3, "0");
  const col = { A: colors.groupA, B: colors.groupB }, hi = colors.highlight;
  /* the stages: the entries light, the address travels, the frames light, the result appears */
  const Prow = ease(u / 0.22), Pline = ease((u - 0.25) / 0.43), Pframe = ease((u - 0.68) / 0.12), Pres = ease((u - 0.82) / 0.18);
  const stage = u === 0 ? 0 : Pline <= 0 ? 1 : Pres <= 0 ? 2 : 3;

  const y1 = wrapped(ctx, colors, `Virtual address ${hex(a)}, used by both processes`, lx, 22, w - 24, 19, { size: "fsMd", weight: "600" });
  wrapped(ctx, colors, [
    "Press Translate to follow the address through each process's page table.",
    `The address is in page ${pg}; each process looks up its own entry for page ${pg}.`,
    `The two entries point to different frames: ${TABLE.A[pg]} for A, ${TABLE.B[pg]} for B.`,
    "The frame number replaces the page number; the offset is unchanged.",
  ][stage], lx, y1 + 3, w - 24, 16, { fill: colors.ink2 });

  /* the address, split; it never moves */
  const y = G.addrY;
  let x = lx;
  x += label(ctx, colors, "0x", x, y, { size: "fsLg", mono: true, fill: colors.ink3 });
  x += label(ctx, colors, H(pg), x, y, { size: "fsLg", mono: true, weight: "700", fill: hi });
  label(ctx, colors, offS, x, y, { size: "fsLg", mono: true, weight: "700" });
  const bits = a.toString(2).padStart(16, "0");
  let bx = lx + 108;
  bx += Math.max(label(ctx, colors, bits.slice(0, 4), bx, y, { mono: true, weight: "700", fill: hi }), 52) + 12;
  label(ctx, colors, bits.slice(4).replace(/(.{4})/g, "$1 ").trim(), bx, y, { mono: true });
  label(ctx, colors, `page ${pg}`, lx + 108, y + 18, { size: "fsXs", fill: hi });
  label(ctx, colors, G.narrow ? `offset ${hex(off, 3)}` : `offset ${hex(off, 3)}: the byte within the 4 KB page`, bx, y + 18, { size: "fsXs", fill: colors.ink2 });

  for (const [k, hx, hy] of G.heads) {
    label(ctx, colors, k === "mem" ? "Physical memory" : `Process ${k}'s page table`, hx, hy, { size: "fsXs", weight: "600", fill: k === "mem" ? colors.ink1 : col[k] });
  }
  const owner = {};
  for (const P of PROCS) TABLE[P].forEach((f, p) => (owner[f] = [P, p]));

  /* the frames */
  for (let f = 0; f < FRAMES; f++) {
    const F = G.frame(f), [P, p] = owner[f], on = p === pg && Pframe > 0;
    box(ctx, F.x, F.y, F.w, F.h, colors.surface2, on ? hi : col[P], on ? 1.25 + 1.25 * Pframe : 1.25);
    if (G.narrow) {
      label(ctx, colors, "frame", F.x + F.w / 2, F.y + 14, { size: "fsXs", fill: colors.ink3, align: "center", base: "middle" });
      label(ctx, colors, String(f), F.x + F.w / 2, F.y + 31, { size: "fsMd", weight: "700", align: "center", base: "middle" });
    } else {
      label(ctx, colors, `Frame ${f}`, F.x + 8, F.y + F.h / 2, { size: "fsXs", weight: "600", base: "middle" });
      label(ctx, colors, `${hex(f * PAGE)}–${hex(f * PAGE + PAGE - 1)}`, F.x + F.w - 8, F.y + F.h / 2, { size: "fsXs", mono: true, fill: colors.ink2, align: "right", base: "middle" });
    }
  }
  /* each process's entries and their lines */
  const ends = {};
  for (const P of PROCS) TABLE[P].forEach((f, p) => {
    const E = G.entry(P, p), sel = p === pg && Prow > 0, c = G.ends(P, E, G.frame(f));
    box(ctx, E.x, E.y, E.w, E.h, colors.surface2, sel ? hi : col[P], sel ? 1.25 + 1.25 * Prow : 1.25);
    if (G.narrow) {
      label(ctx, colors, `Page ${p}`, E.x + 7, E.y + 16, { size: "fsXs", weight: "600" });
      label(ctx, colors, `→ frame ${f}`, E.x + 7, E.y + 31, { size: "fsXs" });
    } else {
      label(ctx, colors, `Page ${p} → frame ${f}`, E.x + 8, E.y + 16, { size: "fsXs", weight: "600" });
      label(ctx, colors, `${hex(p * PAGE)}–${hex(p * PAGE + PAGE - 1)}`, E.x + 8, E.y + 31, { size: "fsXs", mono: true, fill: colors.ink2 });
    }
    ctx.strokeStyle = col[P]; ctx.globalAlpha = 0.4; ctx.lineWidth = 1.25; curve(ctx, c, G.axis); ctx.globalAlpha = 1;
    if (p === pg) ends[P] = { ...c, f };
  });

  /* the address: pops in beside the entry, follows the line, stops beside the frame */
  const gap = G.axis === 0 ? chipWidth(ctx, colors, offS) / 2 + 6 : 18;
  for (const P of PROCS) {
    const c = ends[P], pts = curvePts(c, G.axis), dir = P === "A" ? 1 : -1, ax = G.axis;
    if (Pline > 0) {   /* the lit line is the trail behind the address */
      const n = Math.round(Pline * (pts.length - 1));
      ctx.strokeStyle = hi; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(...pts[0]);
      for (let i = 1; i <= n; i++) ctx.lineTo(...pts[i]);
      ctx.lineTo(...walk(pts, Pline)); ctx.stroke();
    }
    if (Prow > 0) {
      const start = [c.x0, c.y0], end = [c.x1, c.y1];
      const popAt = [...start], park = [...end];
      popAt[ax] += dir * gap; park[ax] -= dir * gap;
      const path = [popAt, ...pts.filter((q) => dir * (q[ax] - popAt[ax]) > 0 && dir * (park[ax] - q[ax]) > 0), park];
      const [tx, ty] = Pline > 0 ? walk(path, Pline) : popAt;
      chip(ctx, colors, tx, ty, H(Pline >= 1 ? c.f : pg), offS, Pline > 0 ? 1 : pop(u / 0.22));
    }
  }

  /* the two translations, where they sit */
  if (Pres > 0) {
    ctx.globalAlpha = Pres;
    let ty = G.resY;
    for (const P of PROCS) {
      const f = TABLE[P][pg];
      let tx = lx;
      tx += label(ctx, colors, `Process ${P}:  `, tx, ty, { weight: "600", fill: col[P] });
      tx += label(ctx, colors, G.narrow ? `${hex(a)} → frame ${f} → ` : `${hex(a)} → page ${pg} → frame ${f} → `, tx, ty, { mono: true });
      tx += label(ctx, colors, "0x", tx, ty, { mono: true, weight: "700", fill: colors.ink3 });
      tx += label(ctx, colors, H(f), tx, ty, { mono: true, weight: "700", fill: hi });
      label(ctx, colors, offS, tx, ty, { mono: true, weight: "700" });
      ty += 22;
    }
    const ny = wrapped(ctx, colors, "The offset is copied unchanged; only the page number is replaced by the frame number.", lx, ty + 4, w - 24, 15, { size: "fsXs", fill: colors.ink2 });
    wrapped(ctx, colors, `Frames ${TABLE.A.join(", ").replace(/, (\d)$/, " and $1")} appear nowhere in B's page table, so no address B can use reaches A's memory.`, lx, ny + 1, w - 24, 15, { size: "fsXs", fill: colors.ink3 });
    ctx.globalAlpha = 1;
  }
}

/* ------------------------------------------------------------------- Swapping */

/* RAM and the drive side by side from 600 px, RAM above the drive below that.
   Every line of text has a fixed allowance, so the chart does not move as the
   tally under the blocks grows. */
function layoutSw(w, need) {
  const narrow = w < 600, c = Math.min(39, Math.floor(narrow ? (w - 38) / 8 : (w - 76) / 16)), BH = 24, G = 5, BW = c - G;
  const gridW = 8 * c + 14, gy = narrow ? 114 : 96;
  const swRows = Math.max(2, Math.ceil(Math.max(0, need - RAM_GB) / 8));
  const ramH = 2 * (BH + G) + 32, swH = swRows * (BH + G) + 32;
  const ram = { x: 12, y: gy, w: gridW, h: ramH };
  const drive = narrow ? { x: 12, y: gy + ramH + 14, w: gridW, h: swH } : { x: 12 + gridW + 24, y: gy, w: gridW, h: swH };
  const bottom = Math.max(ram.y + ram.h, drive.y + drive.h);
  const noteY = bottom + 20, tallyY = noteY + (narrow ? 3 : 2) * 15 + 12, avgY = tallyY + (narrow ? 3 : 2) * 14 + 8;
  const cy = avgY + (narrow ? 3 : 2) * 17 + 30, ch = narrow ? 150 : 190, cx = 74, cw = w - cx - (narrow ? 66 : 90);
  const footY = cy + ch + 36;
  const slot = (g, i) => [g.x + 10 + (i % 8) * c, g.y + 26 + Math.floor(i / 8) * (BH + G)];
  return { narrow, BW, BH, gy, ram, drive, slot, noteY, tallyY, avgY, cx, cw, cy, ch, footY, H: footY + (narrow ? 3 : 2) * 15 + 8 };
}

function drawSw({ ctx, colors, w, params, state, anim }) {
  const { n, each, need, seq, T } = state, G = layoutSw(w, need), lx = 12, key = params.drive, D = DRIVES[key];
  const p = faultShare(need), ft = faultTime(key), tavg = access(need, key), hi = colors.highlight;
  const t = anim ? anim.t : 0, started = t > 0, ended = t >= T - 1e-9;
  const cur = started ? seq.find((g) => t >= g.s && t < g.e) ?? seq.at(-1) : null;
  const done = seq.filter((g) => g.e <= t + 1e-9), hits = done.filter((g) => g.hit).length, faults = done.length - hits;
  const u = cur ? (t - cur.s) / (cur.e - cur.s) : 0, P = (b) => `P${ownerOf(b, each)}`;

  const y1 = wrapped(ctx, colors, `${n} cop${n > 1 ? "ies" : "y"} × ${each} GB = ${need} GB needed, ${RAM_GB} GB of RAM`, lx, 22, w - 24, 19, { size: "fsMd", weight: "600" });
  wrapped(ctx, colors, !started ? (p === 0 ? `Everything fits in RAM. Press Run to watch ${ACCESSES} memory accesses.` : `${need - RAM_GB} GB does not fit and is kept on the ${inSentence(D.name)}. Press Run to watch ${ACCESSES} memory accesses.`)
    : ended ? `${ACCESSES} accesses: ${hits} found in RAM, ${faults} page fault${faults === 1 ? "" : "s"}.`
    : cur.hit ? `Access ${seq.indexOf(cur) + 1}: in RAM, ${time(MEM_S)}.`
    : `Access ${seq.indexOf(cur) + 1}: a page fault. ${P(cur.b)}'s block is read from the ${inSentence(D.name)} (${time(ft)}), and a block of ${P(cur.ev)} goes out to make room.`,
  lx, y1 + 3, w - 24, 16, { fill: colors.ink2 });

  /* RAM and the drive, as slots of 1 GB blocks */
  box(ctx, G.ram.x, G.ram.y, G.ram.w, G.ram.h, colors.surface2, colors.grid);
  label(ctx, colors, `RAM, ${RAM_GB} GB`, G.ram.x + 10, G.ram.y + 16, { size: "fsXs", weight: "600" });
  box(ctx, G.drive.x, G.drive.y, G.drive.w, G.drive.h, colors.surface2, colors.grid);
  label(ctx, colors, `Swap on the ${inSentence(D.name)}${need > RAM_GB ? `, ${need - RAM_GB} GB` : ", empty"}`, G.drive.x + 10, G.drive.y + 16, { size: "fsXs", weight: "600" });
  const moving = cur && !cur.hit && !ended;
  const shown = cur ? (cur.hit || ended ? cur : u < 1 ? cur.before : cur) : state.start;
  const block = (fill, b, x, y, mark) => {
    box(ctx, x, y, G.BW, G.BH, fill, mark ? hi : null, 2.5);
    label(ctx, colors, P(b), x + G.BW / 2, y + G.BH / 2, { size: "fsXs", weight: "600", align: "center", base: "middle", fill: colors.surface });
  };
  shown.ram.forEach((b, i) => { if (moving && i === cur.slot) return; const [x, y] = G.slot(G.ram, i); block(colors.hit, b, x, y, cur && !ended && cur.hit && cur.b === b); });
  shown.swap.forEach((b, i) => { if (moving && i === cur.si) return; const [x, y] = G.slot(G.drive, i); block(colors.miss, b, x, y, false); });
  for (let i = shown.ram.length; i < RAM_GB; i++) { const [x, y] = G.slot(G.ram, i); box(ctx, x, y, G.BW, G.BH, null, colors.grid); }
  if (moving) {
    /* the wanted block comes in from the drive and the evicted one goes out,
       on arcs bowed to either side of the straight line between them */
    const e = ease((u - 0.15) / 0.7), [rx, ry] = G.slot(G.ram, cur.slot), [sx, sy] = G.slot(G.drive, cur.si);
    const L = Math.hypot(sx - rx, sy - ry) || 1, nx = -(sy - ry) / L, ny = (sx - rx) / L, bow = Math.sin(Math.PI * e) * 16;
    block(colors.miss, cur.ev, lerp(rx, sx, e) + nx * bow, lerp(ry, sy, e) + ny * bow, false);
    block(e >= 1 ? colors.hit : colors.miss, cur.b, lerp(sx, rx, e) - nx * bow, lerp(sy, ry, e) - ny * bow, true);
  }
  wrapped(ctx, colors, "Each block stands for 1 GB of pages, labelled by the copy it belongs to. A page fault is drawn about six times as long as an access to RAM; it really takes about a thousand times as long.", lx, G.noteY, w - 24, 15, { size: "fsXs", fill: colors.ink3 });

  /* the running tally, at real times */
  if (started) {
    wrapped(ctx, colors, `So far: ${hits} × ${time(MEM_S)} + ${faults} × ${time(ft)} = ${time(hits * MEM_S + faults * ft)} for ${done.length} access${done.length === 1 ? "" : "es"}; all in RAM it would be ${time(done.length * MEM_S)}.`,
      lx, G.tallyY, w - 24, 14, { mono: true, size: "fsXs", weight: "600" });
  }
  wrapped(ctx, colors, p === 0 ? `Average access: ${time(MEM_S)}, RAM's time.`
    : `Average access: ${time(MEM_S)} + ${Math.round(100 * p)}% × ${time(ft)} = ${time(tavg)}, ${times(tavg / MEM_S)} RAM's ${time(MEM_S)}.`,
  lx, G.avgY, w - 24, 17, { mono: true, weight: "600" });

  /* the chart: average access time against memory needed, log scale (call 8) */
  const { cx, cw, cy, ch } = G, MAXG = 48, LMIN = -7, LMAX = -2;
  const X = (g) => cx + (g / MAXG) * cw, Y = (s) => cy + ch - ((Math.log10(s) - LMIN) / (LMAX - LMIN)) * ch;
  wrapped(ctx, colors, "Average time of a memory access against memory needed", lx, cy - 14, w - 24, 15, { size: "fsXs", weight: "600", fill: colors.ink2 });
  for (let L = LMIN; L <= LMAX; L++) {
    const yy = Y(10 ** L);
    ctx.strokeStyle = colors.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, yy); ctx.lineTo(cx + cw, yy); ctx.stroke();
    label(ctx, colors, time(10 ** L), cx - 6, yy, { size: "fsXs", fill: colors.ink3, align: "right", base: "middle" });
  }
  (G.narrow ? [0, 16, 32, 48] : [0, 8, 16, 24, 32, 40, 48]).forEach((g) => label(ctx, colors, `${g} GB`, X(g), cy + ch + 16, { size: "fsXs", fill: colors.ink3, align: g === MAXG ? "right" : "center" }));
  ctx.strokeStyle = colors.reference; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(X(RAM_GB), cy); ctx.lineTo(X(RAM_GB), cy + ch); ctx.stroke(); ctx.setLineDash([]);
  label(ctx, colors, "RAM", X(RAM_GB) + 4, cy + 10, { size: "fsXs", fill: colors.ink2 });
  for (const k of Object.keys(DRIVES)) {
    const on = k === key;
    ctx.strokeStyle = on ? colors.ink1 : colors.ink3; ctx.lineWidth = on ? 2.5 : 1.25; ctx.beginPath();
    for (let i = 0; i <= 480; i++) { const g = 0.5 + (i / 480) * (MAXG - 0.5), yy = Y(access(g, k)); if (i) ctx.lineTo(X(g), yy); else ctx.moveTo(X(g), yy); }
    ctx.stroke();
    label(ctx, colors, DRIVES[k].name, cx + cw + 12, Y(access(MAXG, k)), { size: "fsXs", base: "middle", fill: on ? colors.ink1 : colors.ink3 });
  }
  ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(X(need), Y(tavg), 6, 0, 2 * Math.PI); ctx.fill();
  wrapped(ctx, colors, "Random accesses that miss the caches. A program that reads its memory in order faults once per 4 KB page instead, and one that also computes slows down less than its memory accesses do.",
    lx, G.footY, w - 24, 15, { size: "fsXs", fill: colors.ink3 });
}
