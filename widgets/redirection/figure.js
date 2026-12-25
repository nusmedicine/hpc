/* redirection/figure.js — the figure of widget 14: programs as boxes with
 * three numbered streams, the wires the shell connects them with, the lines
 * that travel those wires, the screen, and the folder's files.
 *
 * Every position comes from layout(), which the widget's height() shares with
 * draw(), and every time from timeline(), which compute() builds once. The
 * animation is a clock (`anim.k` the step, `anim.t` how far into it); what is
 * on the canvas at any moment is a function of the clock and these two.
 */
import { readTokens } from "../core/index.js";
import { splitVars } from "../expansion/model.js";
import { SETTING, PRESETS, runLine, filesAfter } from "./model.js";

export const LAST = 2;                     // 1 the shell connects the streams, 2 the programs run
export const SETUP = 700;                  // ms for the wires to appear
const GAP = 240;                           // ms between two lines a program writes
const TRAVEL = 700;                        // ms for a line to travel its wire
const SHOW = 8;                            // lines of a file shown in the card

/* the commands that changed files, kept in the `history` parameter */
export function historyOf(text) { return splitVars(text); }

/* One function for compute() and height(). The files before this command are
   the kept commands replayed, less this one if it is the last kept: entering a
   command that writes a file keeps it, and the figure shows it running on the
   files as they were before it. */
export function stateOf(v) {
  const cmd = (v.cmd ?? "").trim(), hist = historyOf(v.history ?? "");
  const before = filesAfter(hist.at(-1) === cmd ? hist.slice(0, -1) : hist);
  const R = runLine(cmd, before);
  const tl = R.kind === "line" ? timeline(R) : { chips: [], T: 0 };
  return { cmd, R, before, tl, point: PRESETS.find((p) => p.line === cmd)?.point ?? null };
}
export function durOf(state, k) { return k === 1 ? SETUP : state.tl.T; }

/* When each line is written and when it lands. A program writes its errors
   first, then each output line once the input it needs has arrived (the
   model's `after`: grep passes a match on when it arrives, sort and wc wait for
   the last), at most one line per GAP. A line into a pipe is the next
   program's input. A line bash itself prints, for a file it could not open,
   travels no wire: it appears on the screen. */
function timeline(R) {
  const chips = [];
  let arrivals = [];
  R.progs.forEach((p, i) => {
    const fd = p.fd;
    if (fd[0].kind === "file" && p.ran) arrivals = p.input.map((text, j) => { chips.push({ path: ["in", i], text, s: 0, t0: j * GAP }); return j * GAP + TRAVEL; });
    const ins = arrivals, next = [];
    let last = -GAP;
    const write = (line, s) => {
      const t0 = Math.max(line.after > 0 ? ins[line.after - 1] ?? 0 : 0, last + GAP);
      last = t0;
      const sink = fd[s];
      chips.push({ path: [s === 1 ? "out" : "err", i], text: line.text, s, t0, sink });
      if (sink.kind === "pipe") next.push(t0 + TRAVEL);
    };
    if (p.ran) { p.err.forEach((l) => write(l, 2)); if (!p.waits) p.out.forEach((l) => write(l, 1)); }
    else R.screen.filter((x) => x.shell && x.from === i).forEach((x) => chips.push({ path: ["shell", i], text: x.text, s: 2, t0: 0, sink: { kind: "screen" }, shell: true }));
    arrivals = next;
  });
  return { chips, T: chips.reduce((m, c) => Math.max(m, c.t0 + TRAVEL), 0) + 300 };
}

/* ---- measuring, with or without the canvas being drawn on ---- */
/* kept on the function, so nothing at module level is touched before it exists */
function measure() { return (measure.ctx ??= document.createElement("canvas").getContext("2d")); }
function textW(font, s) { const m = measure(); m.font = font; return m.measureText(s).width; }
function wrap(T, s, width, size = "fsSm") {
  const m = measure();
  m.font = `${T[size]} ${T.font}`;
  const out = [];
  let line = "";
  for (const word of s.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (m.measureText(t).width > width && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
function clamp(x) { return Math.max(0, Math.min(1, x)); }
function ease(x) { return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; }
function clip(s, n) { return s.length > n ? s.slice(0, Math.max(1, n - 1)) + "…" : s; }

/* ---- layout: shared by the height and the drawing ---- */
export function layout(st, w, T = readTokens()) {
  const L = 12, R = w - 12, fsx = `${T.fsXs} ${T.mono}`, cwX = textW(fsx, "M");
  /* the card is wide enough for the samples in two columns, .bam beside .fastq.gz */
  const EW = Math.max(220, 34 * cwX + 24), ex = R - EW, PR = ex - 22;
  const G = { L, R, EW, ex, PR, cwX };
  const Rl = st.R;

  /* the card: every starting file, then each text file with its lines */
  const files = Rl.kind === "line" ? Rl.files : st.before;
  const names = [...new Set([...Object.keys(st.before), ...Object.keys(files)])].filter((f) => !(f in SETTING.files)).sort();
  G.samples = Object.keys(SETTING.files).sort();
  G.gridY = 30 + 64;
  let cy = G.gridY + Math.ceil(G.samples.length / 2) * 14 + 12;
  G.cards = names.map((f) => {
    const n = Math.max((st.before[f] ?? []).length, (files[f] ?? []).length);
    const rows = Math.min(n, SHOW), c = { f, y: cy, rows, more: n > SHOW };
    cy += 22 + Math.max(1, rows) * 14 + (c.more ? 14 : 0) + 8;
    return c;
  });
  G.cardH = cy - 30;

  /* the command, smaller if it is long */
  G.cmdY = 38;
  G.cmdSize = textW(`700 ${T.fsMd} ${T.mono}`, st.cmd) > PR - L ? "fsXs" : "fsMd";
  let y = 62;
  if (Rl.kind === "refuse") {
    G.refusal = { y, lines: wrap(T, Rl.reason, PR - L - 28) };
    y += 40 + G.refusal.lines.length * 19 + 14;
    G.H = Math.ceil(Math.max(y, 30 + G.cardH) + 12);
    return G;
  }

  /* the streams: what feeds the first program, the programs in a row, where the last writes */
  const P = Rl.progs, N = P.length;
  const iconW = (name) => Math.max(76, textW(fsx, name) + 18);
  const fd0 = P[0].fd[0], last = P[N - 1].fd[1];
  const srcW = fd0.kind === "file" ? iconW(fd0.file) : fd0.kind === "null" ? iconW("/dev/null") : 78;
  const sinkW = last.kind === "file" ? iconW(last.file) : last.kind === "null" ? iconW("/dev/null") : 34;
  const g = 34, pg = 50;
  const progW = Math.max(84, Math.min(180, (PR - L - srcW - g - (N - 1) * pg - g - sinkW) / N));
  const used = srcW + g + N * progW + (N - 1) * pg + g + sinkW;
  let x = L + Math.max(0, (PR - L - used) / 2);
  G.streamsY = y; y += 26;
  const rowY = y + (P.some((p) => p.opens?.length) ? 62 : 12), progH = 74;
  G.src = { x, y: rowY + progH / 2 - 17, w: srcW, h: 34, kind: fd0.kind, file: fd0.file, missing: !!fd0.missing };
  x += srcW + g;
  G.progs = P.map((p, i) => {
    const b = { x, y: rowY, w: progW, h: progH, p, i };
    b.p0 = [x, rowY + progH / 2]; b.p1 = [x + progW, rowY + progH / 2]; b.p2 = [x + progW / 2, rowY + progH];
    x += progW + (i < N - 1 ? pg : 0);
    return b;
  });
  const lastB = G.progs.at(-1);
  G.sink = { x: lastB.x + progW + g, y: rowY + progH / 2 - 17, w: sinkW, h: 34, kind: last.kind, file: last.file };

  /* a file or /dev/null for stderr sits below its program, the screen below that */
  const errY = rowY + progH + 34;
  const anyErrIcon = P.some((p) => (p.fd[2].kind === "file" || p.fd[2].kind === "null") && p.fd[2] !== p.fd[1]);
  G.screen = { x: L, y: errY + (anyErrIcon ? 64 : 0), w: PR - L };
  G.screen.rows = Math.min(10, Math.max(2, Rl.screen.length));
  G.screen.h = 30 + G.screen.rows * 17 + 8;

  /* every wire as a path; a chip in flight follows the path of its wire */
  const scrTop = G.screen.y, sideX = (b) => b.x + b.w + 22;
  G.wires = [];
  G.progs.forEach((b, i) => {
    const fd = b.p.fd;
    if (i === 0) G.wires.push({ key: "in0", s: 0, pts: [[G.src.x + G.src.w, b.p0[1]], b.p0], used: b.p.reads || fd[0].kind === "file", toPort: true });
    let out;
    if (fd[1].kind === "pipe") out = [b.p1, G.progs[i + 1].p0];
    else if (fd[1].kind === "screen") out = [b.p1, [sideX(b), b.p1[1]], [sideX(b), scrTop]];
    else out = [b.p1, [G.sink.x, b.p1[1]]];
    G.wires.push({ key: `out${i}`, s: 1, pts: out, i, toPort: fd[1].kind === "pipe" });
    /* stderr: down to the screen, into its own file, or joining stdout's path
       when both point at the same place (2>&1, &>) */
    let err;
    if (fd[2] === fd[1]) {
      const jx = fd[1].kind === "pipe" ? (b.p1[0] + G.progs[i + 1].p0[0]) / 2 : fd[1].kind === "screen" ? sideX(b) : (b.p1[0] + G.sink.x) / 2;
      const rest = fd[1].kind === "screen" ? [[jx, scrTop]] : fd[1].kind === "pipe" ? [[jx, b.p1[1]], G.progs[i + 1].p0] : [[jx, b.p1[1]], [G.sink.x, b.p1[1]]];
      err = [b.p2, [b.p2[0], b.p2[1] + 16], [jx, b.p2[1] + 16], ...rest];
    } else if (fd[2].kind === "screen") err = [b.p2, [b.p2[0], scrTop]];
    else {
      const name = fd[2].kind === "null" ? "/dev/null" : fd[2].file, iw = iconW(name);
      b.errIcon = { x: b.p2[0] - iw / 2, y: errY, w: iw, h: 34, name };
      err = [b.p2, [b.p2[0], errY]];
    }
    G.wires.push({ key: `err${i}`, s: 2, pts: err, i, toPort: fd[2].kind === "pipe" });
  });

  /* what the shell set up, a line each; the keyboard note; what to notice */
  y = G.screen.y + G.screen.h + 18;
  G.notesY = y;
  G.notes = Rl.setup.map((s) => wrap(T, s.note ?? s.fail ?? "", PR - L - 16, "fsXs"));
  y += G.notes.reduce((a, l) => a + l.length * 15, 0) + (G.notes.length ? 10 : 0);
  if (Rl.waits) { G.waitY = y; y += 34; }
  if (st.point) { G.point = { y, lines: wrap(T, st.point, PR - L - 28) }; y += 40 + G.point.lines.length * 19 + 12; }
  G.H = Math.ceil(Math.max(y, 30 + G.cardH) + 12);
  return G;
}

/* ---- drawing ---- */
export function drawFigure({ ctx, colors: T, w, state: st, anim }) {
  const G = layout(st, w, T), Rl = st.R, { L, PR, ex, EW } = G;
  const k = anim ? anim.k : 0, t = anim ? anim.t : 0;
  const setA = k === 1 ? clamp(t / SETUP) : k >= 2 ? 1 : 0, running = k >= 2, done = running && t >= st.tl.T;
  const colourOf = (s) => (s === 0 ? T.stdin : s === 1 ? T.stdout : T.stderr);

  const label = (s, x, y, { size = "fsSm", mono = false, weight = "", fill = T.ink1, align = "left" } = {}) => {
    ctx.font = `${weight} ${T[size]} ${mono ? T.mono : T.font}`.trim();
    ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(s, x, y);
  };
  const rect = (x, y, rw, rh, r, fill, stroke, lw = 1, dash = null) => {
    ctx.save(); if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.roundRect(x + lw / 2, y + lw / 2, rw - lw, rh - lw, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    ctx.restore();
  };
  const poly = (pts, stroke, lw = 2, dash = null, alpha = 1) => {
    ctx.save(); ctx.globalAlpha = alpha; if (dash) ctx.setLineDash(dash);
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); ctx.restore();
  };
  /* an arrowhead at the end of a path, pointing along its last segment */
  const arrow = (pts, colour, alpha) => {
    if (alpha <= 0) return;
    const [x1, y1] = pts.at(-1), [x0, y0] = pts.at(-2), a = Math.atan2(y1 - y0, x1 - x0), s = 8;
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = colour; ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x1 - s * Math.cos(a - 0.45), y1 - s * Math.sin(a - 0.45)); ctx.lineTo(x1 - s * Math.cos(a + 0.45), y1 - s * Math.sin(a + 0.45));
    ctx.closePath(); ctx.fill(); ctx.restore();
  };
  /* a keyboard or a file, where a stream starts or ends */
  const icon = (b, name, file, stroke, missing = false) => {
    rect(b.x, b.y, b.w, b.h, file ? 3 : 6, T.surface, stroke, 1.25, missing ? [4, 3] : null);
    if (file) { ctx.beginPath(); ctx.moveTo(b.x + b.w - 10, b.y + 1); ctx.lineTo(b.x + b.w - 1, b.y + 10); ctx.strokeStyle = T.ink3; ctx.lineWidth = 1; ctx.stroke(); }
    label(name, b.x + b.w / 2, b.y + b.h / 2 + 0.5, { size: "fsXs", mono: file, weight: "600", align: "center" });
  };

  /* ---- the folder ---- */
  label("The current folder", ex, 16, { size: "fsXs", weight: "600", fill: T.ink2 });
  rect(ex, 30, EW, G.cardH, 6, T.surface2, null);
  label("Files", ex + 12, 47, { weight: "600" });
  label(`${G.samples.length} sample files, all empty`, ex + 12, 63, { size: "fsXs", fill: T.ink3 });
  const colX = ex + 12 + 15 * G.cwX;
  G.samples.forEach((f, n) => label(f, f.endsWith(".bam") ? ex + 12 : colX, G.gridY + Math.floor(n / 2) * 14, { size: "fsXs", mono: true }));
  const setupOf = (f) => (Rl.kind === "line" ? Rl.setup.find((s) => s.file === f && s.op !== "<" && !s.fail) : null);
  for (const c of G.cards) {
    const s = setupOf(c.f), touched = s && setA > 0;
    /* what the file holds now: as it was; once connected, emptied or not; then each line that has landed */
    let lines = st.before[c.f] ?? null;
    if (touched) lines = s.op.endsWith(">>") ? (st.before[c.f] ?? []) : [];
    if (running && Rl.kind === "line") {
      const landed = st.tl.chips.filter((h) => h.sink?.kind === "file" && h.sink.file === c.f && t >= h.t0 + TRAVEL).map((h) => h.text);
      if (touched) lines = [...lines, ...landed];
      if (done) lines = Rl.files[c.f] ?? lines;
    }
    if (lines === null) continue;
    const y = c.y + 12;
    if (touched) rect(ex + 6, c.y, EW - 12, 22 + Math.max(1, c.rows) * 14 + (c.more ? 14 : 0), 4, null, colourOf(s.fd === 2 ? 2 : 1), 1.25);
    label(c.f, ex + 12, y, { size: "fsXs", mono: true, weight: "700" });
    if (touched) label(s.created ? "created" : s.emptied ? "emptied" : "added to", ex + EW - 12, y, { size: "fsXs", fill: T.ink2, align: "right", weight: "600" });
    if (!lines.length) label("(empty)", ex + 18, y + 16, { size: "fsXs", fill: T.ink3 });
    /* the end of a long file, where >> adds */
    lines.slice(-SHOW).forEach((l, i) => label(clip(l, Math.floor((EW - 30) / G.cwX)), ex + 18, y + 16 + i * 14, { size: "fsXs", mono: true, fill: T.ink2 }));
    if (lines.length > SHOW) label(`and ${lines.length - SHOW} earlier lines`, ex + 18, y + 16 + SHOW * 14, { size: "fsXs", fill: T.ink3 });
  }

  /* ---- the command, each redirection in the colour of the stream it moves ---- */
  label("You type", L, 16, { size: "fsXs", weight: "600", fill: T.ink2 });
  {
    let x = L;
    for (const [s, op] of commandParts(st.cmd)) {
      const c = !op ? T.ink1 : op === "|" ? T.ink2 : op.startsWith("&") ? T.ink1 : op.startsWith("2") ? T.stderr : op.includes("<") ? T.stdin : T.stdout;
      ctx.font = `${op ? "700 " : ""}${T[G.cmdSize]} ${T.mono}`; ctx.fillStyle = c; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(s, x, G.cmdY);
      x += ctx.measureText(s).width;
    }
  }
  if (G.refusal) {
    const r = G.refusal;
    rect(L, r.y, PR - L, 40 + r.lines.length * 19, 6, T.surface3, null);
    label("Not shown in this figure", L + 14, r.y + 18, { weight: "600" });
    r.lines.forEach((s, n) => label(s, L + 14, r.y + 40 + n * 19, { fill: T.ink2 }));
    return;
  }

  /* ---- the streams ---- */
  label(k === 0 ? "Where does each stream go? Predict, then connect them." : "Where each stream goes", L, G.streamsY + 8,
    { size: "fsXs", weight: "600", fill: k === 0 ? T.ink1 : T.ink2 });
  for (const wv of G.wires) {
    /* a stdin nothing reads, and every wire of a program that never started, is faint */
    const faint = (wv.key === "in0" && !wv.used) || !G.progs[wv.i ?? 0].p.ran, a = setA * (faint ? 0.45 : 1);
    /* a wire into a program stops at the rim of its port, so the head shows */
    const pts = wv.toPort ? shorten(wv.pts, 9) : wv.pts;
    poly(pts, colourOf(wv.s), 2, faint ? [3, 4] : null, a);
    arrow(pts, colourOf(wv.s), a);
  }
  if (setA) {
    ctx.save(); ctx.globalAlpha = setA;
    G.progs.slice(0, -1).forEach((b) => label("|", (b.p1[0] + G.progs[b.i + 1].p0[0]) / 2, b.p1[1] - 12, { mono: true, weight: "700", fill: T.ink2, align: "center" }));
    ctx.restore();
  }
  ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * setA;
  const srcName = G.src.kind === "keyboard" ? "Keyboard" : G.src.kind === "null" ? "/dev/null" : G.src.file;
  icon(G.src, srcName, G.src.kind !== "keyboard", T.stdin, G.src.missing);
  if (G.sink.kind === "file" || G.sink.kind === "null") icon(G.sink, G.sink.kind === "null" ? "/dev/null" : G.sink.file, true, T.stdout);
  for (const b of G.progs) if (b.errIcon) icon(b.errIcon, b.errIcon.name, true, T.stderr);
  ctx.restore();
  if (G.src.missing && setA) label("no such file", G.src.x + G.src.w / 2, G.src.y + G.src.h + 13, { size: "fsXs", weight: "600", fill: T.stderr, align: "center" });

  for (const b of G.progs) {
    const p = b.p;
    rect(b.x, b.y, b.w, b.h, 6, T.surface2, p.ran ? T.ink2 : T.ink3, 1.25, p.ran ? null : [4, 3]);
    label(p.argv[0], b.x + 14, b.y + 19, { mono: true, weight: "700" });
    const args = p.argv.slice(1).join(" ");
    if (args) label(clip(args, Math.floor((b.w - 24) / G.cwX)), b.x + 14, b.y + 37, { size: "fsXs", mono: true, fill: T.ink2 });
    if (!p.ran && setA) label("never started", b.x + 14, b.y + b.h - 20, { size: "fsXs", weight: "600", fill: T.stderr });
    /* lines read on stdin and written on stdout so far: grep writes fewer than it reads, wc one at the end */
    if (running && p.ran) {
      const read = st.tl.chips.filter((h) => ((h.path[0] === "in" && h.path[1] === b.i) || (h.sink?.kind === "pipe" && h.sink.to === b.i)) && t >= h.t0 + TRAVEL).length;
      const wrote = st.tl.chips.filter((h) => h.path[0] === "out" && h.path[1] === b.i && t >= h.t0).length;
      label(p.reads || p.fd[0].kind === "file" ? `in ${read} · out ${wrote}` : `out ${wrote}`, b.x + 14, b.y + b.h - 20, { size: "fsXs", fill: T.ink3 });
    }
    for (const [pt, n, s] of [[b.p0, "0", 0], [b.p1, "1", 1], [b.p2, "2", 2]]) {
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 7.5, 0, Math.PI * 2);
      ctx.fillStyle = T.surface; ctx.fill(); ctx.strokeStyle = colourOf(s); ctx.lineWidth = 1.5; ctx.stroke();
      label(n, pt[0], pt[1] + 0.5, { size: "fsXs", weight: "700", fill: colourOf(s), align: "center" });
    }
    /* a file named as an argument is opened by the program itself, not wired by the shell */
    (p.opens ?? []).forEach((f, j) => {
      const iw = Math.max(76, textW(`${T.fsXs} ${T.mono}`, f) + 18), ix = b.x + b.w / 2 - iw / 2 + j * 8, iy = b.y - 56;
      icon({ x: ix, y: iy, w: iw, h: 30 }, f, true, T.ink3);
      poly([[b.x + b.w / 2, iy + 30], [b.x + b.w / 2, b.y]], T.ink3, 1.25, [2, 3]);
      label(`${p.argv[0]} ${p.argv[0] === "tee" ? "writes" : "opens"} it`, b.x + b.w / 2 + 6, (iy + 30 + b.y) / 2, { size: "fsXs", fill: T.ink3 });
    });
  }

  /* ---- the screen: both streams, in the same ink, as on a real one ---- */
  const sc = G.screen;
  rect(sc.x, sc.y, sc.w, sc.h, 6, T.surface3, T.ink3, 1.25);
  label("Screen", sc.x + 12, sc.y + 15, { size: "fsXs", weight: "700", fill: T.ink2 });
  const landed = running ? st.tl.chips.filter((h) => h.sink?.kind === "screen" && t >= h.t0 + TRAVEL).sort((a, b) => a.t0 - b.t0) : [];
  if (done && !landed.length) label("nothing", sc.x + 70, sc.y + 15, { size: "fsXs", fill: T.ink3 });
  landed.slice(-sc.rows).forEach((h, i) => {
    const y = sc.y + 36 + i * 17;
    label(String(h.s), sc.x + 14, y, { size: "fsXs", weight: "700", fill: colourOf(h.s), align: "center" });
    label(clip(h.text, Math.floor((sc.w - 44) / (G.cwX * 1.09))), sc.x + 30, y, { mono: true, size: "fsXs" });
    if (h.shell) label("from bash, not the program", sc.x + sc.w - 12, y, { size: "fsXs", fill: T.ink3, align: "right" });
  });
  if (landed.length > sc.rows) label(`${landed.length - sc.rows} earlier lines above`, sc.x + sc.w - 12, sc.y + 15, { size: "fsXs", fill: T.ink3, align: "right" });

  /* ---- lines in flight: a small block in its stream's colour; the text shows where it lands ---- */
  if (running) for (const h of st.tl.chips) {
    const f = (t - h.t0) / TRAVEL;
    if (f < 0 || f > 1) continue;
    const pts = G.wires.find((wv) => wv.key === `${h.path[0]}${h.path[0] === "in" ? 0 : h.path[1]}`)?.pts;
    if (!pts) continue;
    const [x, y] = along(pts, ease(f));
    rect(x - 7, y - 5, 14, 10, 2.5, colourOf(h.s), null);
  }

  /* ---- what the shell set up ---- */
  let ny = G.notesY;
  ctx.save(); ctx.globalAlpha = setA;
  Rl.setup.forEach((s, i) => G.notes[i].forEach((l, j) => {
    if (j === 0) { ctx.beginPath(); ctx.arc(L + 4, ny, 3.5, 0, Math.PI * 2); ctx.fillStyle = colourOf(s.op === "<" ? 0 : s.fd === 2 ? 2 : 1); ctx.fill(); }
    label(l, L + 14, ny, { size: "fsXs", fill: s.fail ? T.stderr : T.ink2 });
    ny += 15;
  }));
  ctx.restore();
  if (G.waitY && running) label("A program reading the keyboard waits for you to type, and to press Ctrl-D to end the input.", L, G.waitY + 10, { size: "fsXs", fill: T.ink2 });
  if (G.point && done) {
    rect(L, G.point.y, PR - L, 40 + G.point.lines.length * 19, 6, null, T.highlight, 1.25);
    label("What to notice", L + 14, G.point.y + 18, { weight: "700", fill: T.highlight });
    G.point.lines.forEach((s, i) => label(s, L + 14, G.point.y + 40 + i * 19));
  }
}

/* The command cut into plain text and operators, outside quotes only, so
   `echo "a > b"` stays one colour. */
function commandParts(line) {
  const parts = [];
  let cur = "", q = "";
  const push = (s, op) => { if (cur) { parts.push([cur, null]); cur = ""; } if (s) parts.push([s, op]); };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { cur += c; if (c === q) q = ""; continue; }
    if (c === "'" || c === '"') { q = c; cur += c; continue; }
    const m = /^(&>>|&>|\d?>>|\d?>&\d|\d?>|\d?<|\|)/.exec(line.slice(i));
    /* a digit is the stream number only when it starts a word */
    if (m && (!/^\d/.test(m[0]) || i === 0 || line[i - 1] === " ")) { push(m[0], m[0]); i += m[0].length - 1; continue; }
    cur += c;
  }
  push("", null);
  return parts;
}
function shorten(pts, d) {
  const [x1, y1] = pts.at(-1), [x0, y0] = pts.at(-2), l = Math.hypot(x1 - x0, y1 - y0) || 1;
  return [...pts.slice(0, -1), [x1 - ((x1 - x0) / l) * d, y1 - ((y1 - y0) / l) * d]];
}
function along(pts, f) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); total += l; }
  let d = f * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) { const q = segs[i] ? Math.min(1, d / segs[i]) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * q, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q]; }
    d -= segs[i];
  }
  return pts.at(-1);
}
