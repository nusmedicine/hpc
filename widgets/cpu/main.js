/* cpu — slot 3, "The CPU: Fetch, Decode and Execute".
 * DRAFT 2026-12-22, for notebook 02-1 (CPU · Overview or Architecture): its
 * von Neumann section, the fetch-decode-execute cycle (which the notebook
 * illustrates with an external simulator, the Little Man Computer) and the
 * clock cycle.
 *
 * Designed in `_lab/cpu-mock.html`, three rounds; eight calls, every one the
 * recommendation (catalogue § Slot 3):
 *   1. memory holds numbers only, with the program beside it and the step in
 *      progress lit. Round 1 showed numbers alone and left the reader nothing
 *      to follow: "where are the instructions? i see just numbers" (Kenneth,
 *      2026-12-22). Round 2 put a line-by-line listing there; review of the
 *      built draft asked for "a flow chart depiction if it's simpler to
 *      understand conceptually", mocked in `_lab/cpu-flow-mock.html` and
 *      chosen in place of the listing (call 9, "A, replace the listing"). Each
 *      box keeps its instructions under it and names their addresses;
 *   2. one step is one phase, or one instruction (`unit`), since core drives
 *      with one step button;
 *   3. two fixed programs, the notebook's ADD and a loop, no editor;
 *   4. one clock cycle a phase, as the notebook says; trips are counted, and
 *      real memory latency is left to the caching lesson;
 *   5. two new roles, --c-instruction and --c-data;
 *   6. the title; the mock recommended "Von Neumann Architecture: …", and
 *      review cut it to the CPU: "say CPU, don't need Von Neumann" (Kenneth);
 *   7. every bus trip takes the same time whatever the address, longer than
 *      any move inside the CPU. LMC's dot crawls along the RAM rows, so a far
 *      address takes longer, which is not how memory works;
 *   8. Decode animated: the four hex digits fly from the IR to what they mean.
 *
 * Taken from LMC (watched at slow speed): values travel as labelled tokens
 * along drawn wires, a sentence names the phase, a speed control.
 *
 * The animation reveals an already-computed trace (model.js `trace`): `anim.at`
 * is the snapshot shown, and a move in flight shows the old snapshot with each
 * field switched to the new one only once the token carrying it has landed.
 * What travels is data too (`moves`), in route words this file resolves to
 * coordinates in `geo`, the one place for every position (5.8).
 */
import { defineWidget } from "../core/index.js";
import { MEM, OPS, PROGRAMS, hex4, trace, moves, sentence, subOf, flowLights } from "./model.js";

const H = 480;
/* how long a move takes at Normal, by pace (call 7) */
const PACE_MS = { bus: 900, cpu: 420, decode: 600 };
const PAUSE_MS = 240;   // between phases, so each one reads as its own act
const SPEEDS = {
  slow: { label: "Slow", detail: "half speed", x: 0.5 },
  normal: { label: "Normal", detail: "a bus trip just under a second", x: 1 },
  fast: { label: "Fast", detail: "three times as fast", x: 3 },
};
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

defineWidget({
  slug: "cpu",
  title: "The CPU: Fetch, Decode and Execute",
  subtitle:
    "Instructions and data are stored together in one memory, as numbers. The CPU runs a program one "
    + "instruction at a time: it fetches the word at the address in the program counter, decodes what it "
    + "means, then executes it. Instructions and data travel over the same bus, so every instruction must "
    + "cross it before it can run; this is called the von Neumann bottleneck.",
  layout: "side",
  status: "draft",
  height: H,

  params: {
    machine: { type: "section", label: "The program" },
    program: {
      type: "segmented", label: "Program",
      options: Object.entries(PROGRAMS).map(([value, p]) => ({ value, label: p.label })),
      default: "add",
      detail: "both are already in memory, instructions and data together",
    },
    unit: {
      type: "segmented", label: "One step is",
      options: [{ value: "phase", label: "One phase" }, { value: "instruction", label: "One instruction" }],
      default: "phase",
      detail: "a phase is fetch, decode or execute; an instruction is all three",
      display: true,
    },
    ghz: {
      type: "segmented", label: "Clock rate",
      options: [{ value: "1", label: "1 GHz" }, { value: "3", label: "3 GHz" }],
      default: "3",
      detail: "cycles per second. The time below is the cycles divided by this",
      display: true,
    },
    speed: {
      type: "choice", label: "Speed",
      options: Object.entries(SPEEDS).map(([value, s]) => ({ value, label: s.label, detail: s.detail })),
      default: "normal",
      display: true,
      afterDrive: true,
    },
    /* authoring escape hatch, first render only: phases already run */
    shown: { type: "int", min: 0, max: 200, default: 0, hidden: true },
  },

  legend: [
    { token: "highlight", label: "An address sent out, and what is active in this phase", mark: "dot" },
    { token: "instruction", label: "A word fetched as an instruction", mark: "dot" },
    { token: "data", label: "A word read, written or computed as data", mark: "dot" },
  ],

  compute: ({ params }) => {
    const prog = PROGRAMS[params.program];
    return { prog, T: trace(prog.memory) };
  },

  animation: {
    stepLabel: { param: "unit", labels: { phase: "Next phase", instruction: "Next instruction" }, default: "Next phase" },
    stepTitle: {
      param: "unit",
      labels: { phase: "Run one phase: fetch, decode or execute", instruction: "Run one whole instruction: fetch, decode and execute" },
      default: "Run one phase",
    },
    runLabel: "Run",
    runTitle: "Run the program to its HALT at the chosen speed",

    init: ({ params, state, fromScratch }) => {
      const last = state.T.length - 1;
      const at = fromScratch ? 0 : Math.min(last, Math.max(0, Number(params.shown) || 0));
      return { at, move: null, wait: 0, done: at >= last };
    },

    advance: (anim, { dt, params, state }) => {
      const T = state.T, last = T.length - 1;
      dt *= SPEEDS[params.speed]?.x ?? 1;
      if (!anim.move) {
        if (anim.wait > 0) { anim.wait -= dt; return true; }
        if (anim.at >= last) { anim.done = true; return false; }
        anim.move = { to: anim.at + 1, list: moves(T[anim.at], T[anim.at + 1]), k: 0, t: 0, landed: [] };
      }
      const m = anim.move;
      if (m.k < m.list.length) {
        m.t += dt;
        const g = m.list[m.k];
        if (m.t >= PACE_MS[g.pace]) { m.landed.push(...(g.reveal ?? [])); m.k += 1; m.t = 0; }
        return true;
      }
      /* the phase is complete */
      anim.at = m.to; anim.move = null;
      if (anim.at >= last) { anim.done = true; return false; }
      const unitEnds = params.unit === "phase" || T[anim.at].phase === "execute";
      if (anim.mode === "step" && unitEnds) return false;
      anim.wait = PAUSE_MS;
      return true;
    },
  },

  draw: (args) => drawMachine(args),

  readout: ({ params, state, anim }) => {
    const s = state.T[anim ? anim.at : 0];
    const ns = s.cycle / Number(params.ghz);
    return [
      { label: "Clock cycles", value: String(s.cycle), note: `one per phase: ${ns.toFixed(2)} ns at ${params.ghz} GHz` },
      { label: "Instructions finished", value: String(s.done), note: s.done ? `${(s.cycle / s.done).toFixed(1)} cycles each` : "none yet" },
      { label: "Trips over the bus", value: String(s.trips), note: `${s.fetches} to fetch an instruction, ${s.trips - s.fetches} for data` },
    ];
  },
});

/* --- geometry: every position anything is drawn at or travels to ---------- */

function geo(w) {
  const narrow = w < 640;
  const G = { narrow, PY: 40, RH: 24, MY: 46 };
  /* the flow chart's column: boxes from FX, the back-arrow of a test at loopX */
  G.FX = narrow ? 30 : 44; G.FW = narrow ? 128 : 156; G.loopX = G.FX - 26;
  /* address numbers end at MX + 18; the gap before them holds the PC marker */
  G.MX = G.FX + G.FW + (narrow ? 14 : 30);
  /* the cells: four hex digits, and a data cell's name where there is room */
  G.CX = G.MX + 22; G.CW = narrow ? 84 : 110;
  G.cell = (i) => ({ x: G.CX, y: G.MY + i * G.RH + 1, w: G.CW, h: G.RH - 2 });
  G.trunkA = G.CX + G.CW + 20; G.trunkD = G.trunkA + 12;
  G.PX = Math.max(G.trunkD + 70, Math.round(w * 0.47)); G.PW = w - G.PX - 12;
  G.laneA = G.PY + 76; G.laneD = G.PY + 96;
  const x = G.PX + 12, iw = G.PW - 24;
  G.inner = x; G.iw = iw;
  G.phase = (k) => ({ x: x + k * (iw / 3) + 2, y: G.PY + 12, w: iw / 3 - 4, h: 28 });
  G.pc = { x, y: G.PY + 70, w: Math.round(iw * 0.36), h: 34 };
  G.ir = { x: x + Math.round(iw * 0.4), y: G.PY + 70, w: iw - Math.round(iw * 0.4), h: 34 };
  G.meaning = { x, y: G.PY + 134 };
  G.reg = (r) => ({ x: x + (r - 1) * (iw / 3), y: G.PY + 192, w: iw / 3 - 8, h: 34 });
  G.alu = { x, y: G.PY + 256, w: iw, h: 36 };
  G.flags = { x, y: G.PY + 314 };
  G.say = { x, y: H - 94, w: iw };
  return G;
}
const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];

/** A named point inside the CPU. `ctx` measures where the IR's digits sit. */
function point(G, ctx, colors, key, s) {
  if (key === "pc") return mid(G.pc);
  if (key === "ir") return mid(G.ir);
  if (key === "alu") return mid(G.alu);
  if (key === "flags") return [G.flags.x + 70, G.flags.y - 4];
  if (key.startsWith("reg")) return mid(G.reg(Number(key.slice(3))));
  if (key.startsWith("alu")) { const [ax, ay] = mid(G.alu); return [ax + (Number(key.slice(3)) ? 44 : -44), ay]; }
  ctx.font = `600 ${colors.fsSm} ${colors.mono}`;
  const cw = ctx.measureText("0").width, k = Number(key.slice(-1));
  if (key.startsWith("digit")) return [G.ir.x + G.ir.w - 8 - (3.5 - k) * cw, G.ir.y + G.ir.h / 2];
  /* means: digit 0 lands on the operation's name, the rest spread over the operands */
  ctx.font = `600 ${colors.fsMd} ${colors.mono}`;
  const text = s.d ? s.d.text : "", name = text.split(" ")[0];
  const nameW = ctx.measureText(name).width, restW = ctx.measureText(text).width - nameW;
  if (k === 0) return [G.meaning.x + nameW / 2, G.meaning.y - 6];
  return [G.meaning.x + nameW + 8 + ((k - 0.5) / 3) * Math.max(60, restW), G.meaning.y - 6];
}

/** The polyline a token follows. A bus route runs box → lane → trunk → the cell's row. */
function path(G, ctx, colors, route, s) {
  if (route.stay) { const p = point(G, ctx, colors, route.stay, s); return [p, p]; }
  if (route.from) return [point(G, ctx, colors, route.from, s), point(G, ctx, colors, route.to, s)];
  const [bx, by] = point(G, ctx, colors, route.box, s), c = G.cell(route.cell), ry = c.y + c.h / 2;
  const trunk = route.bus === "address" ? G.trunkA : G.trunkD, ly = route.bus === "address" ? G.laneA : G.laneD;
  const out = [[bx, by], [bx, ly], [G.PX, ly], [trunk, ly], [trunk, ry], [c.x + c.w, ry]];
  return route.toward === "memory" ? out : out.reverse();
}

/** A point a fraction f of the way along a polyline, by length. */
function along(pts, f) {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let d = f * (lens.reduce((a, b) => a + b, 0) || 1);
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const u = lens[i] ? Math.min(1, d / lens[i]) : 1;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u];
    }
    d -= lens[i];
  }
  return pts.at(-1);
}

/** What the figure shows: the snapshot at rest, or mid-move the old one with
    each field switched to the new one once its token has landed. */
function view(T, anim) {
  const at = anim ? anim.at : 0;
  if (!anim?.move) return { s: T[at], target: T[at], move: null };
  const p = T[at], s = T[anim.move.to], has = (k) => anim.move.landed.includes(k);
  return {
    target: s,
    move: anim.move,
    s: {
      ...s,
      pc: has("pc") ? s.pc : p.pc,
      ir: s.phase !== "fetch" || has("ir") ? s.ir : p.ir,
      d: s.phase === "decode" && !has("d") ? null : s.d,
      reg: has("reg") ? s.reg : p.reg,
      mem: has("mem") ? s.mem : p.mem,
      touched: has("touched") ? s.touched : p.touched,
      flags: has("flags") ? s.flags : p.flags,
      alu: has("alu") ? s.alu : null,
    },
  };
}

/* --- drawing ---------------------------------------------------------------- */

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base;
  ctx.fillText(s, x, y);
}
function box(ctx, b, fill, stroke, lw = 1) {
  ctx.fillStyle = fill; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
}
function token(ctx, colors, text, fill, x, y) {
  ctx.font = `600 ${colors.fsSm} ${colors.mono}`;
  const w = Math.max(22, ctx.measureText(text).width + 14), h = 20;
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = colors.surface; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, colors, text, x, y + 0.5, { mono: true, weight: "600", fill: colors.surface, align: "center", base: "middle" });
}
function wrap(ctx, colors, s, width) {
  ctx.font = `${colors.fsSm} ${colors.font}`;
  const out = []; let line = "";
  for (const word of s.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (ctx.measureText(t).width > width && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

function drawMachine({ ctx, colors, w, state, anim }) {
  const { T, prog } = state, G = geo(w), { s, target, move } = view(T, anim);
  const phase = target.phase, hi = colors.highlight;
  const KIND = { address: hi, instruction: colors.instruction, data: colors.data };
  const cur = move && move.k < move.list.length ? move.list[move.k] : null;
  const litCell = cur ? cur.lit ?? null : !move && s.bus ? s.bus.addr : null;

  /* the bus, first, so everything sits on it */
  ctx.strokeStyle = colors.axis; ctx.lineWidth = 2;
  const top = G.cell(0).y + G.RH / 2 - 1, bottom = G.cell(MEM - 1).y + G.RH / 2 - 1;
  for (const [trunk, lane] of [[G.trunkA, G.laneA], [G.trunkD, G.laneD]]) {
    ctx.beginPath(); ctx.moveTo(trunk, Math.min(top, lane)); ctx.lineTo(trunk, bottom); ctx.moveTo(trunk, lane); ctx.lineTo(G.PX, lane); ctx.stroke();
  }
  ctx.strokeStyle = colors.grid; ctx.lineWidth = 1;
  for (let i = 0; i < MEM; i++) {
    const c = G.cell(i), y = Math.round(c.y + c.h / 2) + 0.5;
    ctx.beginPath(); ctx.moveTo(c.x + c.w, y); ctx.lineTo(G.trunkD, y); ctx.stroke();
  }
  const busMid = (G.trunkD + G.PX) / 2;
  label(ctx, colors, "address bus", busMid, G.laneA - 6, { size: "fsXs", fill: colors.ink3, align: "center" });
  label(ctx, colors, "data bus", busMid, G.laneD + 14, { size: "fsXs", fill: colors.ink3, align: "center" });

  /* the program, as a flow chart beside the memory that holds it (calls 1, 9) */
  drawFlow(ctx, colors, G, prog, target);

  /* memory: numbers only */
  label(ctx, colors, "Memory, as stored", G.CX, 28, { weight: "600", fill: colors.ink2 });
  for (let i = 0; i < MEM; i++) {
    const c = G.cell(i), y = c.y + c.h / 2, t = s.touched[i], lit = litCell === i;
    box(ctx, c, lit ? colors.surface3 : colors.surface2, lit ? hi : colors.grid, lit ? 2 : 1);
    if (t) {
      ctx.fillStyle = t === "data" ? colors.data : colors.instruction; ctx.fillRect(c.x, c.y, 4, c.h);
      if (t === "both") { ctx.fillStyle = colors.data; ctx.fillRect(c.x + 4, c.y, 4, c.h); }
    }
    label(ctx, colors, String(i), G.MX + 18, y, { size: "fsXs", mono: true, fill: colors.ink3, align: "right", base: "middle" });
    label(ctx, colors, hex4(s.mem[i]), c.x + 14, y, { mono: true, weight: "600", base: "middle" });
    if (!G.narrow && prog.names[i]) label(ctx, colors, prog.names[i], c.x + c.w - 8, y, { size: "fsXs", fill: colors.ink3, align: "right", base: "middle" });
  }
  /* narrow, there is no room for "PC" between the chart and the addresses */
  if (!s.halted) label(ctx, colors, G.narrow ? "▶" : "PC ▶", G.MX + 2, G.cell(s.pc).y + G.RH / 2 - 1, { size: "fsXs", weight: "600", fill: hi, align: "right", base: "middle" });
  label(ctx, colors, "one memory for instructions and data", G.narrow ? G.MX - 8 : G.CX, bottom + 30, { size: "fsXs", fill: colors.ink3 });

  /* the CPU */
  box(ctx, { x: G.PX, y: G.PY, w: G.PW, h: H - G.PY - 12 }, colors.surface, colors.axis);
  label(ctx, colors, "CPU", G.PX + 2, 28, { weight: "600", fill: colors.ink2 });
  ["fetch", "decode", "execute"].forEach((p, k) => {
    const b = G.phase(k), on = phase === p;
    box(ctx, b, on ? hi : colors.surface2, on ? hi : colors.grid);
    label(ctx, colors, p[0].toUpperCase() + p.slice(1), b.x + b.w / 2, b.y + b.h / 2, { weight: "600", fill: on ? colors.surface : colors.ink3, align: "center", base: "middle" });
  });
  const field = (b, name, val, lit) => {
    box(ctx, b, colors.surface2, lit ? hi : colors.grid, lit ? 2 : 1);
    label(ctx, colors, name, b.x + 8, b.y + b.h / 2, { size: "fsXs", fill: colors.ink3, base: "middle" });
    label(ctx, colors, val, b.x + b.w - 8, b.y + b.h / 2, { mono: true, weight: "600", align: "right", base: "middle" });
  };
  label(ctx, colors, "Control unit", G.pc.x, G.pc.y - 8, { size: "fsXs", fill: colors.ink3 });
  field(G.pc, "PC", String(s.pc), cur?.pulse === "pc");
  field(G.ir, "IR", s.ir === null ? "—" : hex4(s.ir), phase === "fetch" && move?.landed.includes("ir"));
  const meaning = phase === "start" ? "" : phase === "fetch" ? "not decoded yet" : s.d ? s.d.text : "";
  label(ctx, colors, meaning, G.meaning.x, G.meaning.y, {
    size: "fsMd", mono: true, weight: phase === "decode" ? "600" : "",
    fill: phase === "decode" ? hi : phase === "fetch" ? colors.ink3 : colors.ink1,
  });
  if (phase === "decode" && s.d) {
    const w4 = hex4(s.ir);
    label(ctx, colors, `${w4[0]} = ${OPS[parseInt(w4[0], 16)] ?? "?"}, then ${w4.slice(1).split("").join(" ")}`, G.meaning.x, G.meaning.y + 20, { size: "fsXs", fill: colors.ink2 });
  }
  label(ctx, colors, "Registers", G.reg(1).x, G.reg(1).y - 8, { size: "fsXs", fill: colors.ink3 });
  [1, 2, 3].forEach((r) => field(G.reg(r), `R${r}`, String(s.reg[r]), false));
  label(ctx, colors, "ALU", G.alu.x, G.alu.y - 8, { size: "fsXs", fill: colors.ink3 });
  box(ctx, G.alu, colors.surface2, s.alu ? hi : colors.grid, s.alu ? 2 : 1);
  const waiting = phase === "execute" && s.d && (s.d.op === 1 || s.d.op === 2);
  label(ctx, colors, s.alu ?? (waiting ? "idle, waiting on the bus" : "idle"), G.alu.x + 10, G.alu.y + G.alu.h / 2,
    { mono: Boolean(s.alu), size: s.alu ? "fsMd" : "fsXs", fill: s.alu ? colors.ink1 : colors.ink3, base: "middle" });
  label(ctx, colors, `flags: ${s.flags ?? "none yet"}`, G.flags.x, G.flags.y, { size: "fsXs", fill: colors.ink2 });

  /* the phase in one sentence */
  wrap(ctx, colors, sentence(target), G.say.w).slice(0, 5)
    .forEach((l, k) => label(ctx, colors, l, G.say.x, G.say.y + k * 17, { size: "fsSm" }));

  /* the travelling tokens, on top of everything */
  if (cur) {
    const f = ease(Math.min(1, move.t / PACE_MS[cur.pace]));
    for (const t of cur.parts) {
      const [x, y] = along(path(G, ctx, colors, t.route, target), f);
      token(ctx, colors, t.label, KIND[t.kind], x, y);
    }
  }
}

/* --- the flow chart ---------------------------------------------------------

   Down the column: start, the steps, a test as a diamond with its "yes"
   running back up the left side, stop. The node lit is the one holding the
   instruction in progress, read off the snapshot the move is heading to, so
   it lights as the fetch begins; a test's branch lights while its jump
   executes. The gap between nodes shrinks to fit a narrow column, where the
   box text wraps to more lines. */

function wrapAt(ctx, colors, s, width) {
  ctx.font = `${colors.fsXs} ${colors.font}`;
  const out = []; let line = "";
  for (const word of s.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (ctx.measureText(t).width > width && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

function arrow(ctx, pts, col, lw) {
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(...pts[0]);
  pts.slice(1).forEach((p) => ctx.lineTo(...p)); ctx.stroke();
  const [[x1, y1], [x2, y2]] = pts.slice(-2), a = Math.atan2(y2 - y1, x2 - x1);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 8 * Math.cos(a - 0.4), y2 - 8 * Math.sin(a - 0.4));
  ctx.lineTo(x2 - 8 * Math.cos(a + 0.4), y2 - 8 * Math.sin(a + 0.4)); ctx.closePath(); ctx.fill();
}

function drawFlow(ctx, colors, G, prog, s) {
  const flow = prog.flow, hi = colors.highlight, { node: lit, branch } = flowLights(flow, s);
  const LH = 14, cx = G.FX + G.FW / 2;
  label(ctx, colors, "Program, as a flow chart", 12, 28, { weight: "600", fill: colors.ink2 });

  /* each node's lines, and from them its height */
  const laid = flow.map((n) => {
    const subs = n.shape === "oval" ? [] : subOf(n, prog.memory);
    if (n.shape === "oval") return { n, lines: [n.text], subs, h: 26 };
    if (n.shape === "diamond") return { n, lines: [n.text], subs, h: 40 + LH * (1 + subs.length) };
    const lines = wrapAt(ctx, colors, n.text, G.FW - 34);
    return { n, lines, subs, h: 14 + LH * (lines.length + subs.length) };
  });
  const top = 44, avail = H - 16 - top, sum = laid.reduce((a, l) => a + l.h, 0);
  const gap = Math.max(8, Math.min(18, (avail - sum) / (flow.length - 1)));
  let y = top + Math.max(0, (avail - sum - gap * (flow.length - 1)) / 2);
  const boxes = laid.map((l) => {
    const w = l.n.shape === "oval" ? 80 : G.FW;
    const b = { x: cx - w / 2, y, w, h: l.h }; y += l.h + gap; return b;
  });

  /* the arrows down; the one leaving a test is its "no" */
  boxes.slice(0, -1).forEach((b, k) => {
    const isNo = flow[k].shape === "diamond", on = isNo && branch === "no";
    arrow(ctx, [[cx, b.y + b.h], [cx, boxes[k + 1].y - 1]], on ? hi : colors.axis, on ? 2.5 : 1.2);
    if (isNo) label(ctx, colors, "no", cx + 6, b.y + b.h + gap / 2, { size: "fsXs", weight: on ? "600" : "", fill: on ? hi : colors.ink2, base: "middle" });
  });
  /* a test's "yes", back up the left side to the node the jump returns to */
  flow.forEach((n, k) => {
    if (n.shape !== "diamond") return;
    const b = boxes[k], t = boxes[n.yes], on = branch === "yes", ly = b.y + b.h / 2, ty = t.y + t.h / 2;
    arrow(ctx, [[b.x, ly], [G.loopX, ly], [G.loopX, ty], [t.x - 1, ty]], on ? hi : colors.axis, on ? 2.5 : 1.2);
    label(ctx, colors, "yes", (G.loopX + b.x) / 2, ly - 9, { size: "fsXs", weight: on ? "600" : "", fill: on ? hi : colors.ink2, align: "center", base: "middle" });
  });

  laid.forEach((l, k) => {
    const { n } = l, b = boxes[k], on = k === lit, bx = b.x + b.w / 2, by = b.y + b.h / 2;
    ctx.fillStyle = on ? colors.surface3 : colors.surface2; ctx.strokeStyle = on ? hi : colors.axis; ctx.lineWidth = on ? 2.5 : 1.2;
    ctx.beginPath();
    if (n.shape === "oval") ctx.roundRect(b.x, b.y, b.w, b.h, b.h / 2);
    else if (n.shape === "diamond") { ctx.moveTo(bx, b.y); ctx.lineTo(b.x + b.w, by); ctx.lineTo(bx, b.y + b.h); ctx.lineTo(b.x, by); ctx.closePath(); }
    else ctx.rect(b.x, b.y, b.w, b.h);
    ctx.fill(); ctx.stroke();
    const ink = on ? hi : colors.ink1, weight = on ? "600" : "";
    const rows = [...l.lines.map((t) => ({ t, sub: false })), ...l.subs.map((t) => ({ t, sub: true }))];
    const centred = n.shape !== "box" && n.shape !== undefined;
    const tx = centred ? bx : b.x + 8, y0 = by - ((rows.length - 1) * LH) / 2;
    rows.forEach((r, j) => label(ctx, colors, r.t, tx, y0 + j * LH, r.sub
      ? { size: "fsXs", mono: true, fill: colors.ink3, align: centred ? "center" : "left", base: "middle" }
      : { size: "fsXs", weight, fill: ink, align: centred ? "center" : "left", base: "middle" }));
    /* the addresses this node's instructions sit at, since boxes do not line up with memory */
    if (n.cells.length && n.shape !== "oval") {
      const span = n.cells.length === 1 ? String(n.cells[0]) : `${n.cells[0]}–${n.cells.at(-1)}`;
      label(ctx, colors, span, b.x + b.w - 6, b.y + 10, { size: "fsXs", mono: true, fill: colors.ink3, align: "right", base: "middle" });
    }
  });
}
