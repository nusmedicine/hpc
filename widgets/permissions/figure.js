/* permissions/figure.js — the figure of widget 16: the path a command walks
 * as a row of boxes, one per directory and then the file, each showing its ten
 * characters with the class that applies outlined and the letter the step
 * needs marked; under them the screen, and the files as the command left them.
 *
 * Every position comes from layout(), which the widget's height() shares with
 * draw(). The animation is a counter (`anim.k` checks shown, the last step the
 * result) and a clock (`anim.t`) that only fades the newest verdict in.
 */
import { readTokens } from "../core/index.js";
import { PEOPLE, HOST, PRESETS, runLine, replay, historyOf, modeString } from "./model.js";

export const STEP = 650;                   // ms per check when running
const FADE = 250;                          // ms for a verdict to appear
const BW = 160, BH = 84, GAP = 26;         // a box, and the arrow between two
const LINE = 14;                           // a line of verdict, tree or screen text

/* ---- the state: compute() and height() both ask, so it is kept by key ---- */
const memo = new Map();
export function stateOf(v) {
  const who = v.who ?? "user", cmd = (v.cmd ?? "").trim(), history = v.history ?? "";
  const key = `${who}\n${cmd}\n${history}`;
  if (memo.has(key)) return memo.get(key);
  const st0 = replay(historyOf(history));
  const R = runLine(who, cmd, st0);
  const point = PRESETS.find((p) => p.who === who && p.line === cmd && p.history === history)?.point ?? null;
  const boxes = R.kind === "run" ? boxesOf(R, who) : [];
  const S = { who, cmd, history, st0, R, boxes, point, n: R.kind === "run" ? R.checks.length + 1 : 0 };
  if (memo.size > 60) memo.clear();
  memo.set(key, S);
  return S;
}

/* Consecutive checks on one path share a box (ls -l: r then x on the same
   directory; a script: x then r). Then the boxes a command never checked: the
   rest of a path it was refused on, the file rm removes without consulting,
   the new name echo or mkdir adds. */
function boxesOf(R, who) {
  const out = [];
  R.checks.forEach((c, i) => {
    const prev = out.at(-1);
    if (prev && prev.node.path === c.path) prev.checks.push({ ...c, i });
    else out.push({ node: c.node, checks: [{ ...c, i }] });
  });
  for (const n of R.unreached ?? []) out.push({ node: n, checks: [], extra: "unreached" });
  if (R.untouched) out.push({ node: R.untouched.node, checks: [], extra: "unchecked" });
  if (R.creates) {
    const made = R.state.fs.get(R.creates), name = R.creates.split("/").pop();
    out.push({
      node: made ? { ...made, name } : { name, path: R.creates, type: /^mkdir\b/.test(R.line) ? "d" : "-", owner: who, group: null, mode: null },
      checks: [], extra: "new",
    });
  }
  return out;
}

/* what each check needed, said the way the figure says it */
function needOf(c, n) {
  if (c.need === "owner") return c.extra ? `owner, and in ${c.extra.group}` : "owner, to change its mode";
  if (c.role === "pass") return "x, to pass through";
  if (c.role === "parent") return "w and x, to change its names";
  if (c.role === "detail") return "x, to look up each name";
  if (c.role === "read") return "r, for bash to read it";
  if (c.need === "r") return n.type === "d" ? "r, to list it" : "r, to read it";
  if (c.need === "w") return "w, to change it";
  if (c.need === "x") return n.type === "d" ? "x, to enter it" : "x, to run it";
  return c.need;
}

/* ---- measuring, with or without the canvas being drawn on ---- */
function measure() { return (measure.ctx ??= document.createElement("canvas").getContext("2d")); }
function textW(font, s) { const m = measure(); m.font = font; return m.measureText(s).width; }
function wrap(font, s, width) {
  const out = [];
  let line = "";
  for (const word of s.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (textW(font, t) > width && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
function clip(font, s, width) {
  if (textW(font, s) <= width) return s;
  let t = s;
  while (t.length > 1 && textW(font, t + "…") > width) t = t.slice(0, -1);
  return t + "…";
}
const clamp = (x) => Math.max(0, Math.min(1, x));
/* tabs to the next multiple of eight, as a terminal shows them */
function expandTabs(s) {
  let out = "";
  for (const c of s) out += c === "\t" ? " ".repeat(8 - (out.length % 8)) : c;
  return out;
}
/* a directory as the prompt shows it, ~ for the person's own home */
export function shortDir(who, dir) {
  const home = PEOPLE[who].home;
  return dir === home ? "~" : dir.startsWith(home + "/") ? "~" + dir.slice(home.length) : dir;
}

/* ---- layout: shared by the height and the drawing ---- */
export function layout(S, w, T = readTokens()) {
  const L = 12, R = w - 12;
  const G = { L, R };
  const fXs = `${T.fsXs} ${T.font}`, fXsB = `600 ${fXs}`, mXs = `${T.fsXs} ${T.mono}`;
  G.fXs = fXs; G.fXsB = fXsB; G.mXs = mXs;

  /* the prompt, smaller if the command is long */
  const prompt = `${S.who}@${HOST}:${S.R.kind === "run" ? shortDir(S.who, S.R.cwd) : "~"}$ `;
  G.prompt = prompt;
  G.promptSize = textW(`600 ${T.fsMd} ${T.mono}`, prompt + S.cmd) > R - L ? "fsXs" : "fsMd";
  G.promptY = 18;

  if (S.R.kind === "refuse") {
    G.refusal = wrap(`${T.fsSm} ${T.font}`, S.R.reason, R - L - 24);
    G.H = Math.ceil(46 + 30 + G.refusal.length * 18 + 16);
    return G;
  }

  /* the chain: as many boxes to a row as fit, each row as tall as its longest verdict */
  G.per = Math.max(1, Math.floor((R - L + GAP) / (BW + GAP)));
  const tw = BW + GAP - 8;
  G.verdicts = S.boxes.map((b) => {
    const lines = [];
    b.checks.forEach((c, j) => {
      const at = lines.length;
      wrap(fXsB, `${c.ok ? "✓" : "✗"} ${needOf(c, b.node)}`, tw).forEach((s) => lines.push({ s, c, head: true, gap: j > 0 && lines.length === at }));
      wrap(fXs, c.why, tw).forEach((s) => lines.push({ s, c }));
    });
    if (b.extra === "unchecked") wrap(fXs, "its own letters are not checked", tw).forEach((s) => lines.push({ s, unchecked: true }));
    return lines;
  });
  const verdictH = (i) => G.verdicts[i].reduce((h, l) => h + LINE + (l.gap ? 6 : 0), 0);
  G.chainY = 42;
  G.rowY = [];
  let y = G.chainY;
  const nb = S.boxes.length;
  if (!nb) { G.empty = true; y += 34; }
  for (let r = 0; r * G.per < nb; r++) {
    G.rowY.push(y);
    let vh = 0;
    for (let i = r * G.per; i < Math.min(nb, (r + 1) * G.per); i++) vh = Math.max(vh, verdictH(i));
    y += BH + (vh ? 10 + vh : 0) + 18;
  }

  /* the screen: errors, then output, then the next prompt; for chmod the nine bits beside, or under if narrow */
  const R0 = S.R;
  G.screen = [
    ...R0.err.map((s) => ({ s: clip(mXs, s, R - L - 24), err: true })),
    ...R0.out.map((s) => ({ s: clip(mXs, expandTabs(s), R - L - 24) })),
  ];
  if (!G.screen.length) G.screen.push({ s: "(nothing printed)", none: true });
  G.bits = R0.change?.kind === "chmod" ? { w: 300, h: 76 } : null;
  G.bitsBelow = !!G.bits && (R - L < 640 || G.screen.some((l) => textW(mXs, l.s) > R - L - 24 - G.bits.w - 20));
  G.resY = y;
  const textH = 30 + (G.screen.length + 1) * LINE + 8;
  G.resH = G.bits ? (G.bitsBelow ? textH + G.bits.h + 6 : Math.max(textH, G.bits.h + 22)) : textH;
  if (R0.change?.kind === "chown" && !G.bits) G.resH = Math.max(G.resH, 56);
  y += G.resH + 18;

  /* the files: everything before and after, so a removed file keeps its row */
  G.treeY = y;
  const paths = new Set([...S.st0.fs.keys(), ...R0.state.fs.keys()]);
  G.treeRows = paths.size;
  y += 20 + G.treeRows * LINE + 6;
  G.treeCols = { mode: L + Math.max(150, R - L < 520 ? 130 : 170), owner: 0, flag: 0 };
  G.treeCols.owner = G.treeCols.mode + textW(mXs, "drwxrwxrwx") + 22;
  G.treeCols.flag = G.treeCols.owner + textW(mXs, "user mscphm") + 40;

  /* what to notice */
  G.noteX = L + 100;
  G.note = S.point ? wrap(`${T.fsSm} ${T.font}`, S.point, R - G.noteX) : [];
  G.noteY = y + 8;
  if (G.note.length) y += 8 + G.note.length * 18 + 6;
  G.H = Math.ceil(y + 8);
  return G;
}
function boxXY(G, i) {
  const r = Math.floor(i / G.per), c = i % G.per;
  return { x: G.L + c * (BW + GAP), y: G.rowY[r] };
}

/* ---- drawing ---- */
export function drawFigure({ ctx, colors: T, w, state: S, anim }) {
  const G = layout(S, w, T), R0 = S.R;
  const k = anim ? anim.k : 0, t = anim ? anim.t : 0, done = R0.kind === "run" && k >= S.n;

  const label = (s, x, y, { size = "fsSm", mono = false, weight = "", fill = T.ink1, align = "left" } = {}) => {
    ctx.font = `${weight} ${T[size]} ${mono ? T.mono : T.font}`.trim();
    ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  };
  const rect = (x, y, rw, rh, r, fill, stroke, lw = 1, dash = null) => {
    ctx.save(); if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.roundRect(x + lw / 2, y + lw / 2, rw - lw, rh - lw, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    ctx.restore();
  };
  const rule = (x0, y0, x1, y1, stroke, lw = 1) => {
    ctx.save(); ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
  };

  /* the prompt and the command */
  const pw = label(G.prompt, G.L, G.promptY, { mono: true, fill: T.ink2, size: G.promptSize });
  label(S.cmd, G.L + pw, G.promptY, { mono: true, size: G.promptSize, weight: "600" });

  if (R0.kind === "refuse") {
    rect(G.L, 40, G.R - G.L, G.H - 52, 6, T.surface2, null);
    label("Not shown here", G.L + 12, 58, { size: "fsXs", weight: "600", fill: T.ink3 });
    G.refusal.forEach((s, j) => label(s, G.L + 12, 80 + j * 18, { fill: T.ink2 }));
    return;
  }

  /* ---- the chain ---- */
  if (G.empty) label("Nothing to check: this command reads no file.", G.L, G.chainY + 14, { fill: T.ink3 });
  const lastCheck = R0.checks.length - 1;
  const stopped = R0.checks.some((c) => !c.ok);
  S.boxes.forEach((b, i) => {
    const { x, y } = boxXY(G, i), n = b.node;
    const shown = b.checks.filter((c) => c.i < k);
    const active = !done && b.checks.some((c) => c.i === k - 1);
    /* a box's status is known once the check that settles it is shown: the
       rest of a refused path once the refusal is, the others at the end */
    const known = b.extra === "unreached" ? k > lastCheck : done;
    const extra = known ? b.extra : b.extra === "new" ? "new" : null;
    ctx.save();
    if (extra === "unreached") ctx.globalAlpha = 0.4;
    if (b.extra === "new" && !done) ctx.globalAlpha = 0.4;

    /* the arrow from the box before, when it is on the same row */
    if (i % G.per) {
      const p = boxXY(G, i - 1), ym = y + BH / 2;
      rule(p.x + BW + 4, ym, x - 4, ym, T.ink3, 1.2);
      ctx.save(); ctx.fillStyle = T.ink3; ctx.beginPath(); ctx.moveTo(x - 3, ym); ctx.lineTo(x - 9, ym - 4); ctx.lineTo(x - 9, ym + 4); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    const failed = shown.some((c) => !c.ok);
    const dashed = extra === "new" || extra === "unchecked";
    rect(x, y, BW, BH, 6, T.surface2, active ? T.highlight : failed ? T.denied : T.grid, active ? 2 : 1.25, dashed ? [4, 3] : null);
    const tag = { new: "new name", unchecked: "not checked", unreached: "not reached" }[extra];
    const tagW = tag ? label(tag, x + BW - 10, y + 15, { size: "fsXs", fill: T.ink3, align: "right" }) + 8 : 0;
    const name = n.path === "/" ? "/" : n.name + (n.type === "d" ? "/" : "");
    label(clip(`600 ${T.fsSm} ${T.mono}`, name, BW - 20 - tagW), x + 10, y + 15, { mono: true, weight: "600" });

    if (n.mode !== null && n.mode !== undefined) {
      /* the ten characters: the type, then three cells of three */
      const cw = textW(`${T.fsSm} ${T.mono}`, "M"), y2 = y + 39;
      label(n.type, x + 10, y2, { mono: true, fill: T.ink2 });
      const cls = shown.length ? shown[0].cls : null;
      const byOwner = shown.some((c) => c.need === "owner");
      ["owner", "group", "others"].forEach((c, j) => {
        const cx = x + 26 + j * (3 * cw + 14);
        const on = cls === c && !byOwner;
        if (on) rect(cx - 4, y2 - 10, 3 * cw + 8, 20, 4, null, T.highlight, 1.75);
        const bits = (n.mode >> (6 - 3 * j)) & 7;
        [[4, "r"], [2, "w"], [1, "x"]].forEach(([v, letter], q) => {
          const has = bits & v, asked = on && shown.some((s) => s.need.includes(letter));
          const fill = asked ? (has ? T.granted : T.denied) : cls && !on ? T.ink3 : T.ink1;
          label(has ? letter : "-", cx + q * cw, y2, { mono: true, fill, weight: asked ? "700" : "" });
          if (asked) rule(cx + q * cw, y2 + 9, cx + q * cw + cw - 1, y2 + 9, fill, 1.5);
        });
        label(c, cx + 1.5 * cw, y2 + 18, { size: "fsXs", fill: on ? T.ink2 : T.ink3, align: "center" });
      });
      /* owner and group, the one that matched in bold */
      const y3 = y + 73, mine = cls === "owner" || byOwner, ours = cls === "group" && !byOwner;
      const ow = label(n.owner, x + 10, y3, { mono: true, size: "fsXs", fill: mine ? T.ink1 : T.ink3, weight: mine ? "700" : "" });
      label(n.group, x + 20 + ow, y3, { mono: true, size: "fsXs", fill: ours ? T.ink1 : T.ink3, weight: ours ? "700" : "" });
    } else {
      label(`${S.who}'s, if it is made`, x + 10, y + 46, { size: "fsXs", fill: T.ink3 });
    }

    /* the verdicts under the box, the newest fading in */
    let yy = y + BH + 10 + LINE / 2;
    for (const l of G.verdicts[i]) {
      if (l.gap) yy += 6;
      const showIt = l.unchecked ? done : l.c.i < k;
      if (showIt) {
        ctx.save();
        if (!l.unchecked && l.c.i === k - 1 && !done) ctx.globalAlpha *= clamp(t / FADE);
        label(l.s, x + 2, yy, { size: "fsXs", fill: l.unchecked ? T.ink2 : l.head ? (l.c.ok ? T.granted : T.denied) : T.ink2, weight: l.head ? "600" : "" });
        ctx.restore();
      }
      yy += LINE;
    }
    ctx.restore();
  });

  /* ---- the screen ---- */
  const y0 = G.resY, X = G.L + 12;
  rect(G.L, y0, G.R - G.L, G.resH, 6, null, T.grid, 1.25);
  label("The screen", X, y0 + 14, { size: "fsXs", weight: "600", fill: T.ink3 });
  if (!done) {
    const msg = k === 0 ? "Press Next check, or Run." : stopped && k > lastCheck ? "…" : `${k} of ${R0.checks.length} checks made.`;
    label(msg, X, y0 + 36, { size: "fsXs", fill: T.ink3 });
  } else {
    let yy = y0 + 36;
    for (const l of G.screen) {
      label(l.s, X, yy, { mono: !l.none, size: "fsXs", fill: l.err ? T.stderr : l.none ? T.ink3 : T.ink1 });
      yy += LINE;
    }
    label(`${S.who}@${HOST}:${shortDir(S.who, R0.state.cwd[S.who])}$`, X, yy, { mono: true, size: "fsXs", fill: T.ink3 });
    const ch = R0.change;
    if (ch?.kind === "chmod") {
      const bx = G.bitsBelow ? X : G.R - 12 - G.bits.w, by = G.bitsBelow ? yy + 16 : y0 + 12;
      drawBits(bx, by, ch.before, ch.after);
    }
    if (ch?.kind === "chown") label(`group ${ch.before.group} → ${ch.after.group}`, G.R - 12, y0 + 36, { align: "right", mono: true, size: "fsXs" });
  }

  /* the nine bits, before and after: rows owner, group, others; columns r w x worth 4 2 1 */
  function drawBits(x, y, before, after) {
    const cell = 13;
    [[before, "before"], [after, "after"]].forEach(([m, name], g) => {
      const gx = x + g * 160;
      label(name, gx, y + 4, { size: "fsXs", fill: T.ink3, weight: "600" });
      ["r 4", "w 2", "x 1"].forEach((h, q) => label(h, gx + 50 + q * (cell + 8) + cell / 2, y + 4, { size: "fsXs", fill: T.ink3, align: "center" }));
      ["owner", "group", "others"].forEach((c, j) => {
        const yy = y + 21 + j * (cell + 4);
        label(c, gx, yy, { size: "fsXs", fill: T.ink2 });
        const bits = (m >> (6 - 3 * j)) & 7, was = (before >> (6 - 3 * j)) & 7;
        [4, 2, 1].forEach((v, q) => {
          const on = bits & v, changed = g === 1 && (was & v) !== on;
          rect(gx + 50 + q * (cell + 8), yy - cell / 2, cell, cell, 3, on ? T.ink1 : null, changed ? T.highlight : T.ink3, changed ? 2 : 1);
        });
        label(String(bits), gx + 50 + 3 * (cell + 8) + 2, yy, { mono: true, weight: "700" });
      });
    });
    label("→", x + 140, y + 38, { fill: T.ink3 });
  }

  /* ---- the files, before the command until it has run ---- */
  const ty = G.treeY, st = done ? R0.state : S.st0;
  label("The files", G.L, ty + 8, { size: "fsXs", weight: "600", fill: T.ink3 });
  const onPath = new Set(S.boxes.map((b) => b.node.path));
  const nodes = new Map(st.fs);
  if (done && R0.change?.kind === "remove") nodes.set(R0.change.path, { ...S.st0.fs.get(R0.change.path), gone: true });
  const order = [];
  const kids = (p) => [...nodes.values()].filter((q) => q.path !== "/" && q.path.slice(0, q.path.lastIndexOf("/") || 1) === p).sort((a, b) => (a.path < b.path ? -1 : 1));
  const visit = (n) => { order.push(n); kids(n.path).forEach(visit); };
  if (nodes.has("/")) visit(nodes.get("/"));
  const C = G.treeCols;
  order.forEach((n, j) => {
    const yy = ty + 26 + j * LINE, depth = n.path === "/" ? 0 : n.path.split("/").length - 1;
    if (onPath.has(n.path)) { ctx.save(); ctx.globalAlpha = 0.14; rect(G.L - 4, yy - 7, C.flag + 60 - G.L, LINE, 3, T.highlight, null); ctx.restore(); }
    ctx.save();
    if (n.gone) ctx.globalAlpha = 0.4;
    const name = n.path === "/" ? "/" : n.path.split("/").pop() + (n.type === "d" ? "/" : "");
    label(clip(G.mXs, name, C.mode - G.L - depth * 14 - 8), G.L + depth * 14, yy, { mono: true, size: "fsXs" });
    label(modeString(n), C.mode, yy, { mono: true, size: "fsXs" });
    label(`${n.owner} ${n.group}`, C.owner, yy, { mono: true, size: "fsXs", fill: T.ink2 });
    const was = S.st0.fs.get(n.path);
    if (n.gone) { rule(G.L + depth * 14, yy, C.flag - 12, yy, T.ink2); label("removed", C.flag, yy, { size: "fsXs", fill: T.ink2 }); }
    else if (done && !was) label("new", C.flag, yy, { size: "fsXs", weight: "600", fill: T.highlight });
    else if (done && was && (was.mode !== n.mode || was.group !== n.group || was.owner !== n.owner || String(was.lines) !== String(n.lines))) {
      label("changed", C.flag, yy, { size: "fsXs", weight: "600", fill: T.highlight });
    }
    ctx.restore();
  });

  /* ---- what to notice, once the command has run ---- */
  if (G.note.length && done) {
    label("What to notice", G.L, G.noteY + 9, { size: "fsXs", weight: "600", fill: T.ink3 });
    G.note.forEach((s, j) => label(s, G.noteX, G.noteY + 9 + j * 18));
  }
}
