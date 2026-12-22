/* placement — slot 12, "Thread Placement: CPU Affinity and NUMA".
 * DRAFT 2026-12-23, for notebooks 05-2 (Process Management: core migration and
 * CPU affinity) and 05-3 (Memory Management: NUMA).
 *
 * The misconception: which core a thread runs on does not matter, and all of a
 * machine's RAM is equally fast. On a server with two sockets each socket has
 * its own memory, and a thread's data sits in the memory of the socket where it
 * was loaded. Moved to the other socket, the thread reaches every byte across
 * the link, about 1.6 times as slowly; the move itself is cheap. Pinning to a
 * core keeps it beside its data but makes it wait whenever its core is busy;
 * pinning to a socket keeps the memory local and still lets it move.
 *
 * Designed in `_lab/placement-mock.html`, every call the recommendation
 * (catalogue § Slot 12):
 *   1. one widget joining core migration and affinity to NUMA;
 *   2. two sockets of four cores, each socket with its own L3 and memory;
 *   3. half of each slice computing, half on memory; remote memory 1.6×;
 *      a cache refill after a move, 3% of a slice within a socket, 8% across;
 *   4. placement Free / a socket / a core, default Free; a click on a core
 *      pins to it, a click elsewhere on a socket pins to that socket
 *      (Kenneth's review, round 1). One parameter, `pin`, carries both, as
 *      regions require. The mock's buttons kept the chosen place when the kind
 *      changed; core has no control that does that, so the rail offers the
 *      eleven places as one grouped dropdown, its keyboard path;
 *  4a. data loaded by this thread where it starts, or another thread on
 *      socket 0, default this thread;
 *   5. other work None / Some / Heavy: the chance before each slice that other
 *      work wants the thread's core, 0, 25 or 50%; a free thread moves, a
 *      thread pinned to a core waits a slice;
 *   6. pages follow the thread, off by default: after four slices on the other
 *      socket the OS moves the data, a one-off 10% of a slice;
 *   7. the randomness from the seed, three offered;
 *   8. a second strip on the same scale, the ideal: never moved, never
 *      waiting, its data local;
 *   9. the strip revealed on a clock; the thread's memory accesses as dots
 *      from its data to its core, along the link and slower when remote; the
 *      data sliding across when the OS moves it (review, round 1);
 *  10. two new colour roles, --c-local and --c-remote;
 *  11. the title.
 *
 * compute() runs the whole thread (model.js); the animation is a clock,
 * `anim.t` slices' time into the run. Every position comes from layout(),
 * which height(), draw() and regions() share.
 */
import { defineWidget } from "../core/index.js";
import { SLICES, PER, CORES, REMOTE_X, IDEAL, PINS, sock, pinKind, pinIdx, allowedCore, simulate, summary } from "./model.js";

/* the run takes WATCH_S seconds to watch at Normal */
const WATCH_S = 8;
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "the run takes about 8 s to watch", x: 1 },
  fast: { label: "Fast", detail: "two and a half times as fast", x: 2.5 },
};

defineWidget({
  slug: "placement",
  title: "Thread Placement: CPU Affinity and NUMA",
  subtitle:
    "On a server with two sockets, each socket has its own memory, and a thread's data is placed in the memory of "
    + "the socket where it was loaded. If the scheduler moves the thread to the other socket, every memory access "
    + "crosses the link between sockets and takes longer. Pinning a thread to a core or a socket (CPU affinity) "
    + "keeps it on the socket that holds its data.",
  layout: "side",
  status: "draft",
  height: (v) => layout(v.w ?? 760).H,

  params: {
    pin: {
      type: "select", label: "Placement",
      options: PINS.map((p) => (p === "free" ? { value: p, label: "Free: the OS may move it" }
        : pinKind(p) === "socket" ? { value: p, label: `Socket ${pinIdx(p)}`, group: "Pinned to a socket" }
        : { value: p, label: `Core ${pinIdx(p)}`, group: "Pinned to a core" })),
      default: "free",
      detail: "or click a core or a socket in the figure",
    },
    data: {
      type: "segmented", label: "Data loaded by",
      options: [{ value: "self", label: "This thread" }, { value: "other", label: "Another thread" }],
      default: "self",
      detail: "memory goes to the socket of the thread that first writes it: this thread's starting socket, or socket 0 for another thread",
    },
    load: {
      type: "segmented", label: "Other work on the machine",
      options: [{ value: "none", label: "None" }, { value: "some", label: "Some" }, { value: "heavy", label: "Heavy" }],
      default: "heavy",
      detail: "the chance before each slice that other work wants the thread's core: 0, 25 or 50%",
    },
    follow: {
      type: "segmented", label: "Pages follow the thread",
      options: [{ value: "off", label: "Off" }, { value: "on", label: "On" }],
      default: "off",
      detail: "on: after four slices on the other socket, the OS moves the data there",
    },
    seed: {
      type: "segmented", label: "Seed",
      options: [{ value: "1", label: "1" }, { value: "2", label: "2" }, { value: "3", label: "3" }],
      default: "3",
      detail: "which slices other work disturbs, and where the thread goes",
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
    { token: "local", label: "Data in its own socket's memory", mark: "bar" },
    { token: "remote", label: "Data in the other socket's memory", mark: "bar" },
    { token: "highlight", label: "The thread's data", mark: "bar" },
  ],

  compute: ({ params, rng }) => {
    const S = simulate({ pin: params.pin, load: params.load, follow: params.follow, data: params.data }, () => rng.next());
    return { ...S, end: Math.max(S.T, S.ideal), sum: summary(S) };
  },

  animation: {
    stepLabel: null,
    runLabel: "Run",
    runTitle: "Run the thread's 20 time slices",

    init: ({ params, state, fromScratch }) => {
      const t = fromScratch ? 0 : (state.end * Math.min(100, Math.max(0, Number(params.shown) || 0))) / 100;
      return { t, done: t >= state.end };
    },

    advance: (anim, { dt, params, state }) => {
      anim.t = Math.min(state.end, anim.t + (dt / 1000) * (SPEEDS[params.speed]?.x ?? 1) * (state.end / WATCH_S));
      if (anim.t >= state.end) { anim.done = true; return false; }
      return true;
    },
  },

  /* sockets first, cores after: the last region under the pointer wins, so a
     click on a core pins to the core and anywhere else on a socket to the socket */
  regions: ({ w }) => {
    const G = layout(w);
    return [
      ...G.sockets.map((r, s) => ({ ...r, label: `Socket ${s}`, set: { pin: `s${s}` } })),
      ...G.cores.map((r, c) => ({ ...r, label: `Core ${c}`, set: { pin: `c${c}` } })),
    ];
  },

  draw: (args) => drawFigure(args),

  readout: ({ state, anim }) => {
    const ended = (anim ? anim.t : 0) >= state.end - 1e-9, m = state.sum;
    const v = (s) => (ended ? s : "…");
    return [
      { label: "Finished", value: v(`${state.T.toFixed(1)} slices`), note: ended ? (m.late < 0.005 ? "the same as the ideal" : `${Math.round(100 * m.late)}% later than the ideal ${IDEAL}`) : "the time 20 slices of work took" },
      { label: "Moves", value: v(String(m.near + m.far)), note: ended ? `${m.near} within a socket, ${m.far} across` : "to another core" },
      { label: "Waiting", value: v(`${m.waits} slice${m.waits === 1 ? "" : "s"}`), note: "while other work held its core" },
      { label: "Remote memory", value: v(`${Math.round((100 * m.remote) / SLICES)}%`), note: ended && m.pageMoves ? "of slices; then the OS moved the data" : "of slices, every access crossing the link" },
    ];
  },
});

/* --- helpers and layout: FUNCTION DECLARATIONS, not consts. defineWidget paints
   before the module body below it has run, and a const is still in its dead zone. */

/* The machine's geometry, shared by drawing and clicking. Below 600 px the
   cores shrink to their numbers and the header gets room to wrap. */
function layout(w) {
  const narrow = w < 600, lx = 12, my = narrow ? 128 : 74, gap = narrow ? 22 : 40, cg = narrow ? 4 : 8;
  const sw = (w - 2 * lx - gap) / 2, cw = (sw - 20 - (PER - 1) * cg) / PER;
  const sockets = [0, 1].map((s) => ({ x: lx + s * (sw + gap), y: my, w: sw, h: 196 }));
  const cores = Array.from({ length: CORES }, (_, c) => { const s = sockets[sock(c)]; return { x: s.x + 10 + (c % PER) * (cw + cg), y: my + 28, w: cw, h: 44 }; });
  const l3 = sockets.map((s) => ({ x: s.x + 10, y: my + 82, w: s.w - 20, h: 22 }));
  const mem = sockets.map((s) => ({ x: s.x + 10, y: my + 116, w: s.w - 20, h: 66 }));
  const chipW = Math.min(130, sw - 40);
  const chip = (s) => ({ x: mem[s].x + 10, y: mem[s].y + 28, w: chipW, h: 26 });
  const sy = my + 226, ax = lx + (narrow ? 80 : 120), aw = w - ax - 20, ky = sy + 96;
  return {
    narrow, lx, my, sockets, cores, l3, mem, chip, sy, ax, aw, ky,
    link: { x0: sockets[0].x + sw, x1: sockets[1].x, y: my + 157 },
    H: ky + (narrow ? 124 : 66),
  };
}

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
function box(ctx, r, fill, stroke, lw = 1) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(r.x, r.y, r.w, r.h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(r.x + lw / 2, r.y + lw / 2, r.w - lw, r.h - lw); }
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
/* a point a fraction f along a polyline */
function along(pts, f) {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), L = seg.reduce((a, b) => a + b, 0);
  let d = f * L;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i]) { const u = seg[i] ? d / seg[i] : 0; return [pts[i][0] + u * (pts[i + 1][0] - pts[i][0]), pts[i][1] + u * (pts[i + 1][1] - pts[i][1])]; }
    d -= seg[i];
  }
  return pts.at(-1);
}
/* the share of a slice during which the data slides across, when the OS moves it */
function slideOf(g, t) { return g && g.moved && t < g.s + 0.6 * (g.e - g.s) ? (t - g.s) / (0.6 * (g.e - g.s)) : null; }

function drawFigure({ ctx, colors, w, params, state, anim }) {
  const G = layout(w), { lx, narrow } = G, S = state, m = S.sum, end = S.end;
  const t = anim ? anim.t : 0, started = t > 0, ended = t >= end - 1e-9;
  const cur = started ? [...S.seq].reverse().find((g) => g.s <= t) ?? S.seq[0] : null;
  const node = cur ? cur.node : S.node0, coreNow = cur ? cur.core : S.start;
  const kind = pinKind(params.pin), pinned = kind === "free" ? -1 : pinIdx(params.pin);
  const slide = cur ? slideOf(cur, t) : null;
  const idealCore = params.data === "other" ? 0 : S.start;

  /* the sentence: before, during, after */
  let say, sub;
  if (!started) {
    say = `One thread, ${SLICES} time slices of work, starting on core ${S.start}; its data is in socket ${S.node0}'s memory.`;
    sub = `${{ free: "The OS may move it to any core.", socket: `Pinned to socket ${pinned}: it may move only between that socket's cores.`, core: `Pinned to core ${pinned}: it runs only there.` }[kind]} Click a core or a socket to pin it there.`;
  } else if (!ended) {
    say = cur.k === "wait" ? `Waiting: other work holds core ${cur.core}.`
      : slide !== null ? `The OS moves the thread's data to socket ${cur.node}.`
      : `On core ${cur.core}, socket ${sock(cur.core)}; its data is in socket ${node}'s memory${cur.remote ? ", so every access crosses the link." : "."}`;
    sub = "Each slice's width in the strip below is the time it took.";
  } else {
    say = m.late < 0.005 ? `Done in ${S.T.toFixed(1)} slices' time, as fast as the ideal.`
      : `Done in ${S.T.toFixed(1)} slices' time, ${Math.round(100 * m.late)}% later than a thread never moved, never waiting, with its data local.`;
    sub = `${m.near} move${m.near === 1 ? "" : "s"} within a socket, ${m.far} across; ${m.waits} slice${m.waits === 1 ? "" : "s"} waiting; ${Math.round((100 * m.remote) / SLICES)}% of slices with remote memory.`;
  }
  const y1 = wrapped(ctx, colors, say, lx, 22, w - 24, 19, { size: "fsMd", weight: "600" });
  wrapped(ctx, colors, sub, lx, y1 + 2, w - 24, 16, { fill: colors.ink2 });

  /* the machine */
  const counts = Array(CORES).fill(0);
  S.seq.forEach((g) => { if (g.k === "run" && g.s < t) counts[g.core] += 1; });
  for (let s = 0; s < 2; s++) {
    const R = G.sockets[s], here = kind === "socket" && pinned === s;
    box(ctx, R, colors.surface2, here ? colors.highlight : colors.grid, here ? 2 : 1);
    label(ctx, colors, `Socket ${s}${here ? (narrow ? " · pinned" : " · pinned here") : ""}`, R.x + 10, R.y + 18, { size: "fsXs", weight: "600", fill: here ? colors.highlight : colors.ink1 });
    box(ctx, G.l3[s], colors.surface, colors.grid);
    box(ctx, G.mem[s], colors.surface, node === s ? colors.ink1 : colors.grid, node === s ? 1.5 : 1);
    label(ctx, colors, narrow ? `Memory ${s}` : `Memory, socket ${s}`, G.mem[s].x + 10, G.mem[s].y + 18, { size: "fsXs", weight: "600" });
  }
  G.cores.forEach((R, c) => {
    const here = coreNow === c, waiting = cur?.k === "wait", allowed = allowedCore(params.pin, c), pinHere = kind === "core" && pinned === c;
    const running = here && started && !waiting && !ended;
    box(ctx, R, running ? (cur.remote ? colors.remote : colors.local) : colors.surface,
      here || pinHere ? colors.highlight : allowed ? colors.ink3 : colors.grid, here || pinHere ? 2.5 : 1);
    const ink = running ? colors.surface : allowed ? colors.ink1 : colors.ink3;
    label(ctx, colors, narrow ? String(c) : `Core ${c}`, R.x + R.w / 2, R.y + 16, { size: "fsXs", weight: "600", align: "center", fill: ink });
    const note = counts[c] ? (narrow ? String(counts[c]) : `${counts[c]} slice${counts[c] > 1 ? "s" : ""}`)
      : here && !started ? (narrow ? "" : "starts here") : here && waiting ? (narrow ? "" : "waiting") : "";
    label(ctx, colors, note, R.x + R.w / 2, R.y + 33, { size: "fsXs", align: "center", fill: running ? colors.surface : colors.ink2 });
  });
  ctx.strokeStyle = colors.ink2; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(G.link.x0, G.link.y); ctx.lineTo(G.link.x1, G.link.y); ctx.stroke();
  label(ctx, colors, "link", (G.link.x0 + G.link.x1) / 2, G.link.y - 8, { size: "fsXs", align: "center", fill: colors.ink2 });

  /* the data: at its socket, or sliding across the link while the OS moves it */
  let chip = G.chip(node);
  if (slide !== null) {
    const a = G.chip(cur.from), b = G.chip(cur.node), e2 = slide * slide * (3 - 2 * slide);
    chip = { ...a, x: a.x + e2 * (b.x - a.x) };
  }
  box(ctx, chip, colors.highlight);
  label(ctx, colors, narrow ? "its data" : "the thread's data", chip.x + chip.w / 2, chip.y + chip.h / 2, { size: "fsXs", weight: "600", align: "center", base: "middle", fill: colors.surface });

  /* accesses: dots running from the data to the core, across the link when remote, slower */
  if (cur && cur.k === "run" && !ended && slide === null) {
    const C = G.cores[cur.core], cx = C.x + C.w / 2, ds = sock(cur.core), ch = G.chip(node);
    const y3 = G.l3[ds].y + G.l3[ds].h / 2, cy = ch.y + ch.h / 2, up = ch.x + ch.w - 12, tone = cur.remote ? colors.remote : colors.local;
    /* local: up from the data through the L3 to the core; remote: out along the
       link, then up the near edge of the other socket and through its L3 */
    const pts = cur.remote
      ? (node === 0
        ? [[ch.x + ch.w, cy], [G.link.x1 + 5, cy], [G.link.x1 + 5, y3], [cx, y3], [cx, C.y + C.h]]
        : [[ch.x, cy], [G.link.x0 - 5, cy], [G.link.x0 - 5, y3], [cx, y3], [cx, C.y + C.h]])
      : [[up, ch.y], [up, y3], [cx, y3], [cx, C.y + C.h]];
    ctx.strokeStyle = tone; ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.globalAlpha = 1;
    const pace = cur.remote ? 1 / REMOTE_X : 1, N = 5;
    for (let k = 0; k < N; k++) {
      const f = (((t * 3 * pace) + k / N) % 1 + 1) % 1, [x, y] = along(pts, f);
      ctx.fillStyle = tone; ctx.beginPath(); ctx.arc(x, y, 4, 0, 2 * Math.PI); ctx.fill();
    }
  }

  /* the L3 labels last, on a backing, so the access path runs under them */
  for (let s = 0; s < 2; s++) {
    const r = G.l3[s], cx = r.x + r.w / 2;
    label(ctx, colors, "", 0, 0, { size: "fsXs" });
    const tw = ctx.measureText("L3 cache").width + 8;
    box(ctx, { x: cx - tw / 2, y: r.y + 4, w: tw, h: r.h - 8 }, colors.surface);
    label(ctx, colors, "L3 cache", cx, r.y + 11, { size: "fsXs", align: "center", base: "middle", fill: colors.ink2 });
  }

  /* the strips: this run against the ideal, on one scale (call 8) */
  const { sy, ax, aw } = G, X = (s) => ax + (s / end) * aw;
  label(ctx, colors, "This run", lx, sy + 15, { size: "fsXs", weight: "600", base: "middle" });
  label(ctx, colors, "Ideal", lx, sy + 57, { size: "fsXs", weight: "600", base: "middle" });
  box(ctx, { x: ax, y: sy, w: aw, h: 30 }, colors.surface2);
  box(ctx, { x: ax, y: sy + 42, w: aw, h: 30 }, colors.surface2);
  S.seq.forEach((g) => {
    if (g.s >= t) return;
    const x0 = X(g.s), x1 = X(Math.min(g.e, t));
    if (g.k === "wait") { box(ctx, { x: x0 + 1, y: sy + 4, w: Math.max(1, x1 - x0 - 2), h: 22 }, null, colors.ink3); return; }
    box(ctx, { x: x0, y: sy, w: Math.max(0.8, x1 - x0 - 1), h: 30 }, g.remote ? colors.remote : colors.local);
    if (x1 - x0 > 14) label(ctx, colors, String(g.core), (x0 + x1) / 2, sy + 15, { size: "fsXs", weight: "600", fill: colors.surface, align: "center", base: "middle" });
    if (g.move) {
      const far = g.move === "far";
      ctx.strokeStyle = colors.ink1; ctx.lineWidth = far ? 3 : 1.25; ctx.beginPath(); ctx.moveTo(x0, sy - (far ? 7 : 4)); ctx.lineTo(x0, sy); ctx.stroke();
    }
    if (g.moved) box(ctx, { x: x0, y: sy + 31, w: 8, h: 6 }, colors.highlight);
  });
  for (let i = 0; i < SLICES && i < t; i++) {
    const x0 = X(i), x1 = X(Math.min(i + 1, t));
    box(ctx, { x: x0, y: sy + 42, w: Math.max(0.8, x1 - x0 - 1), h: 30 }, colors.local);
    if (x1 - x0 > 14) label(ctx, colors, String(idealCore), (x0 + x1) / 2, sy + 57, { size: "fsXs", weight: "600", fill: colors.surface, align: "center", base: "middle" });
  }
  if (started && !ended) {
    const x = X(t);
    ctx.strokeStyle = colors.highlight; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, sy - 8); ctx.lineTo(x, sy + 76); ctx.stroke();
  }
  if (ended) label(ctx, colors, S.T.toFixed(1), X(S.T) - 2, sy - 10, { size: "fsXs", mono: true, weight: "700", align: "right" });

  /* what the marks are, and what the costs are */
  let ny = wrapped(ctx, colors, "The dots are the thread's memory accesses. The number in a slice is the core it ran on; a mark above a slice is a move, thin within a socket, thick across; an outlined slice is waiting for its core; a mark below, the OS moving the data.", lx, G.ky, w - 24, 15, { size: "fsXs", fill: colors.ink2 });
  wrapped(ctx, colors, "Typical costs, not measured: half of each slice waits on memory; remote memory takes 1.6 times as long; a move refills the caches (3% of a slice, 8% across sockets).", lx, ny + 2, w - 24, 15, { size: "fsXs", fill: colors.ink3 });
}
