/* exitstatus/figure.js — the figure of widget 19: the working directory, the
 * line's commands as boxes (a row for each part between semicolons, an if
 * drawn as the lines of a script), each command's exit status under it once
 * it has run, $? in a box of its own, the terminal, and a sentence saying
 * which rule decided the step.
 *
 * Every position comes from layout(), which the widget's height() shares with
 * draw(), so the canvas is exactly as tall as what it holds. layout() reserves
 * room for every step (the most directory rows, every line of output, the
 * longest sentence) before the first is shown, so nothing moves as the steps
 * arrive.
 *
 * The animation is a counter (`anim.k` commands reached) and a clock (`anim.t`)
 * that fades the newest step in.
 */
import { readTokens } from "../core/index.js";
import { PRESETS, VARIANTS, START, evaluate, startFs } from "./model.js";

export const STEP = 600;       // ms for a step to arrive
const FADE = 250;
export const durOf = (S, k) => (k <= 0 ? 0 : STEP);

const LH = 20;                 // a line of prose
const SH = 16;                 // a line of small print
const BOX = 26;                // a command's box
const BADGE = 18;              // the status under it
const ROW = BOX + BADGE + 10;  // one row of commands
const INDENT = 28;             // then / else, indented as a script would be

/** The state of record for one set of parameters: the run, and which example it is. */
export function stateOf(v) {
  const line = String(v.line ?? "").trim();
  const r = evaluate(line);
  if (r.error) return { ok: false, error: r.error, line, n: 0 };
  const i = PRESETS.findIndex((p) => p.line === line);
  return { ok: true, ...r, line, preset: i, n: r.events.length, point: i >= 0 ? PRESETS[i].point : autoPoint(r) };
}

/* What to notice, for a line the student typed. */
function autoPoint(r) {
  const skipped = r.events.filter((e) => !e.ran).length;
  if (skipped) return `${skipped === 1 ? "One command was" : `${skipped} commands were`} skipped, and a skipped command leaves $? as it was.`;
  return `Every command ran. $? ends as the status of the last one, ${r.status}.`;
}

/* ---- words ---- */
export const nameOf = (cmd) => (cmd.type === "test" ? "the test" : cmd.type === "assign" ? "the assignment" : cmd.type);

function ruleOf(e, k) {
  const b = e.before, name = nameOf(e.cmd);
  switch (e.why.via) {
    case "start": return "";
    case ";": return k > 1 ? "After ;, the next command runs whatever $? is." : "";
    case "&&": return e.ran ? `&& runs the next command only if $? is 0, and it is ${b}.`
      : `&& runs the next command only if $? is 0. It is ${b}, so ${name} is skipped and $? stays ${b}.`;
    case "||": return e.ran ? `|| runs the next command only if $? is not 0, and it is ${b}.`
      : `|| runs the next command only if $? is not 0. It is 0, so ${name} is skipped and $? stays 0.`;
    case "if": return "if runs the command after it and looks at its exit status.";
    case "elif": return "The test before it failed, so elif runs its own.";
    case "then": return "The test succeeded, with 0, so bash runs the then part.";
    case "then-skip": return `The test failed, with ${b}, so bash skips the then part.`;
    case "else": return "No test succeeded, so bash runs the else part.";
    case "else-skip": return "A test succeeded, so the else part is skipped.";
    case "branch": return "An earlier test succeeded, so this part is skipped.";
  }
  return "";
}
function outcomeOf(e) {
  if (!e.ran) return "";
  const s = e.status;
  if (e.test) {
    const facts = e.test.facts.map((f) => (f.neg ? `${f.say}, and ! turns that round` : f.say)).join("; ");
    return `The test finds ${facts}: it is ${e.test.v ? "true, so it exits with 0" : "false, so it exits with 1"}, and $? is now ${s}.`;
  }
  if (e.cmd.type === "assign") return `The assignment ${e.what}. An assignment exits with 0, so $? is now 0.`;
  const what = e.what.startsWith("cannot: ") ? `fails because ${e.what.slice(8)}` : e.what;
  return `${nameOf(e.cmd)} ${what}, and its exit status is ${s}; $? is now ${s}.`;
}
/** The sentence under the figure at step k. */
export function sentence(S, k) {
  if (k === 0) return "Press Next step to run the line one command at a time. In a new shell, $? is 0.";
  const e = S.events[k - 1];
  let s = [ruleOf(e, k), outcomeOf(e)].filter(Boolean).join(" ");
  if (k === S.n) s += ` The line has finished, and $? is ${S.status}.`;
  return s;
}

/* ---- what goes on each row: a lead word, then commands and operators ---- */
export function rowsOf(items) {
  const rows = [];
  const list = (it, lead, indent) => {
    const row = { lead, indent, cells: [] };
    it.nodes.forEach((n, j) => {
      if (n.cmd.kind === "if") {
        if (row.cells.length) rows.push({ ...row, cells: row.cells.slice() });
        row.cells = [];
        ifRows(n.cmd, indent, j ? n.op : null);
        row.lead = ""; row.done = true;
        return;
      }
      if (j && row.cells.length) row.cells.push({ op: n.op });
      else if (j) row.lead = n.op;
      row.cells.push({ cmd: n.cmd });
      row.done = false;
    });
    if (!row.done) rows.push(row);
  };
  const ifRows = (node, indent, opBefore) => {
    node.branches.forEach((b) => {
      b.cond.forEach((c, j) => list(c, j ? "" : opBefore && b.key === "if" ? `${opBefore} if` : b.key, indent));
      b.body.forEach((c, j) => list(c, j ? "" : "then", indent + 1));
    });
    (node.els ?? []).forEach((c, j) => list(c, j ? "" : "else", indent + 1));
    rows.push({ lead: "fi", indent, cells: [] });
  };
  items.forEach((it) => (it.kind === "list" ? list(it, "", 0) : ifRows(it, 0, null)));
  return rows;
}

/** The directory you are in after k steps, and what step k made in it. */
export function worldAt(S, k) {
  const fs = startFs();
  let cwd = START;
  const fresh = new Set();
  S.events.slice(0, k).forEach((e, j) => {
    for (const c of e.changes ?? []) {
      if (c.kind === "made") { fs.set(c.path, { type: c.type, perm: c.type === "dir" ? "rwx" : "rw-" }); if (j === k - 1) fresh.add(c.path); }
      if (c.kind === "removed") fs.delete(c.path);
      if (c.kind === "cwd") cwd = c.to;
    }
  });
  const kids = [...fs.keys()].filter((p) => p !== cwd && p.slice(0, p.lastIndexOf("/")) === cwd).sort();
  return { cwd, kids: kids.map((p) => ({ name: p.slice(cwd.length + 1), entry: fs.get(p), fresh: fresh.has(p) })) };
}
export const kidLabel = (kid) => kid.name + (kid.entry.type === "dir" ? "/" : "") + (kid.entry.perm === "r--" ? "  read-only" : "");

/* ---- text ---- */
function measure() { return (measure.ctx ??= document.createElement("canvas").getContext("2d")); }
function textW(font, s) { const m = measure(); m.font = font; return m.measureText(s).width; }
function wrap(font, s, width) {
  const out = [];
  let line = "";
  for (const word of s.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (line && textW(font, t) > width) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
/* the longest start of s that fits, with an ellipsis */
function fit(font, s, width) {
  if (textW(font, s) <= width) return s;
  let n = s.length;
  while (n > 1 && textW(font, s.slice(0, n) + "…") > width) n -= 1;
  return s.slice(0, n) + "…";
}

/* ---- layout: every y, from the parameters alone ---- */
export function layout(S, w, T = readTokens()) {
  const L = 12, R = w - 12, G = { L, R, w };
  G.fXs = `${T.fsXs} ${T.font}`; G.fXsB = `600 ${G.fXs}`;
  G.fSm = `${T.fsSm} ${T.font}`; G.fSmB = `600 ${G.fSm}`;
  G.mXs = `${T.fsXs} ${T.mono}`; G.mXsB = `600 ${G.mXs}`;
  G.mSm = `${T.fsSm} ${T.mono}`; G.mSmB = `700 ${G.mSm}`;
  let y = 10;
  if (!S.ok) {
    G.line = wrap(G.mSm, S.line || "(empty)", R - L);
    G.lineY = y; y += G.line.length * LH + 6;
    G.err = wrap(G.fSm, S.error, R - L);
    G.errY = y; y += G.err.length * LH;
    G.H = Math.ceil(y + 12);
    return G;
  }

  /* the directory: the most rows of entries any step needs */
  G.dirY = y; y += 18;
  G.kidsY = y;
  const kidRows = (kids) => {
    let x = L, rows = 1;
    const at = [];
    for (const kid of kids) {
      const kw = textW(G.mXs, kidLabel(kid)) + 14;
      if (x + kw > R && x > L) { x = L; rows += 1; }
      at.push({ x, row: rows - 1, w: kw });
      x += kw + 6;
    }
    return { at, rows };
  };
  G.kidRows = kidRows;
  let most = 1;
  for (let k = 0; k <= S.n; k += 1) most = Math.max(most, kidRows(worldAt(S, k).kids).rows);
  y += most * 24 + 4;
  G.holds = wrap(G.mXs, `variants.txt holds: ${VARIANTS.join(" · ")}`, R - L);
  G.holdsY = y; y += G.holds.length * SH + 10;

  /* $?: at the right beside the rows, or above them when the figure is narrow */
  G.narrow = w < 520;
  G.regW = G.narrow ? R - L : 92;
  G.regH = G.narrow ? 30 : 66;
  G.regX = G.narrow ? L : R - G.regW;
  G.regY = y;
  if (G.narrow) y += G.regH + 10;
  const rowR = G.narrow ? R : R - G.regW - 12;

  /* the rows: a box per command, the operators between, wrapping where needed */
  G.boxes = [];
  G.ops = [];
  G.leads = [];
  const rowsTop = y;
  for (const row of rowsOf(S.items)) {
    let x = L + row.indent * INDENT;
    if (row.lead) { G.leads.push({ s: row.lead, x, y }); x += textW(G.mSmB, row.lead) + 10; }
    const x0 = x;
    const boxW = (cmd) => {
      const bw = textW(G.mSm, cmd.raw) + 16;
      return bw > rowR - x0 ? [G.mXs, textW(G.mXs, cmd.raw) + 16] : [G.mSm, bw];
    };
    row.cells.forEach((c, j) => {
      if (c.op) {
        /* an operator goes to the next row with the command after it, so a row never ends on one */
        const ow = textW(G.mSmB, c.op), next = row.cells[j + 1];
        if (x + ow + 10 + Math.min(boxW(next.cmd)[1], rowR - x0 - ow - 10) > rowR && x > x0) { x = x0; y += ROW; }
        G.ops.push({ s: c.op, x, y }); x += ow + 10;
        return;
      }
      let [font, bw] = boxW(c.cmd);
      if (x + bw > rowR && x > x0 && !(j > 0 && row.cells[j - 1].op)) { x = x0; y += ROW; }
      const label = fit(font, c.cmd.raw, rowR - x - 16);
      bw = Math.min(bw, rowR - x);
      G.boxes.push({ cmd: c.cmd, x, y, w: bw, font, label });
      x += bw + 10;
    });
    y += row.cells.length ? ROW : 28;
  }
  if (!G.narrow) y = Math.max(y, rowsTop + G.regH + 8);
  y += 4;

  /* the terminal: a line for everything the line prints */
  G.termY = y;
  G.termLines = Math.max(1, S.out.length);
  G.termH = 26 + G.termLines * 19 + 8;
  y += G.termH + 12;

  /* the step, and its sentence: room for the longest */
  G.stepY = y; y += SH + 4;
  G.sentY = y;
  let lines = 1;
  for (let k = 0; k <= S.n; k += 1) lines = Math.max(lines, wrap(G.fSm, sentence(S, k), R - L).length);
  y += lines * LH + 6;
  G.point = wrap(G.fSmB, S.point, R - L);
  G.pointY = y; y += G.point.length * LH;
  G.H = Math.ceil(y + 12);
  return G;
}

export function drawFigure({ ctx, colors: T, w, state: S, anim }) {
  const G = layout(S, w, T);
  const { L, R } = G;
  const text = (s, x, y, { font = G.fXs, fill = T.ink1, align = "left" } = {}) => {
    ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = "alphabetic"; ctx.fillText(s, x, y);
  };
  const rect = (x, y, rw, rh, { fill = null, stroke = null, lw = 1, dash = null, r = 4 } = {}) => {
    ctx.beginPath(); ctx.roundRect(x, y, rw, rh, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.setLineDash(dash ?? []); ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); ctx.setLineDash([]); }
  };
  const alpha = (a) => { ctx.globalAlpha = a; };

  if (!S.ok) {
    G.line.forEach((s, j) => text(s, L, G.lineY + j * LH + 15, { font: G.mSm }));
    G.err.forEach((s, j) => text(s, L, G.errY + j * LH + 15, { font: G.fSm }));
    return;
  }
  const k = anim ? anim.k : S.n, N = S.n;
  const fade = k > 0 && anim ? Math.min(1, anim.t / FADE) : 1;
  const stepOf = new Map(S.events.map((e, j) => [e.cmd.id, j + 1]));
  const eventOf = new Map(S.events.map((e) => [e.cmd.id, e]));

  /* the directory as it stands now */
  const world = worldAt(S, k);
  text("Working directory", L, G.dirY + 11, { font: G.fXsB, fill: T.ink2 });
  text(world.cwd, L + textW(G.fXsB, "Working directory") + 8, G.dirY + 11, { font: G.mXs });
  const { at } = G.kidRows(world.kids);
  world.kids.forEach((kid, j) => {
    const p = at[j], y = G.kidsY + p.row * 24;
    if (kid.fresh) alpha(fade);
    rect(p.x, y, p.w, 19, { fill: T.surface2, stroke: kid.fresh ? T.highlight : T.grid, lw: kid.fresh ? 2 : 1 });
    text(kidLabel(kid), p.x + 7, y + 13.5, { font: G.mXs });
    alpha(1);
  });
  if (!world.kids.length) text("(empty)", L, G.kidsY + 13.5, { font: G.mXs, fill: T.ink3 });
  G.holds.forEach((s, j) => text(s, L, G.holdsY + j * SH + 11, { font: G.mXs, fill: T.ink3 }));

  /* the commands */
  for (const l of G.leads) text(l.s, l.x, l.y + 17.5, { font: G.mSmB, fill: T.ink2 });
  for (const o of G.ops) text(o.s, o.x, o.y + 17.5, { font: G.mSmB, fill: T.ink2 });
  for (const b of G.boxes) {
    const st = stepOf.get(b.cmd.id), ev = eventOf.get(b.cmd.id);
    const reached = k >= st, now = k === st, skipped = reached && !ev.ran;
    rect(b.x, b.y, b.w, BOX, {
      fill: T.surface2,
      stroke: now ? T.highlight : skipped ? T.ink3 : T.grid,
      lw: now ? 2.5 : 1, dash: skipped ? [4, 3] : null,
    });
    text(b.label, b.x + 8, b.y + 17.5, { font: b.font, fill: skipped ? T.ink3 : T.ink1 });
    if (!reached) continue;
    alpha(now ? fade : 1);
    if (ev.ran) {
      const s = `status ${ev.status}`, bw = textW(G.mXsB, s) + 12;
      rect(b.x, b.y + BOX + 4, bw, BADGE, { fill: ev.status === 0 ? T.success : T.failure });
      text(s, b.x + 6, b.y + BOX + 16.5, { font: G.mXsB, fill: T.surface });
    } else {
      text("skipped", b.x, b.y + BOX + 16, { fill: T.ink3 });
    }
    alpha(1);
  }

  /* $?: the status of the last command that ran */
  const ran = S.events.slice(0, k).filter((e) => e.ran);
  const cur = ran.length ? ran[ran.length - 1] : null, q = cur ? cur.status : 0;
  const changed = k > 0 && S.events[k - 1].ran && fade < 1;
  const qFill = cur ? (q === 0 ? T.success : T.failure) : T.ink2;
  const from = cur ? `from ${nameOf(cur.cmd)}` : "a new shell";
  rect(G.regX, G.regY, G.regW, G.regH, { fill: T.surface2, stroke: changed ? T.highlight : T.grid, lw: changed ? 2.5 : 1 });
  if (G.narrow) {
    text("$?", G.regX + 10, G.regY + 20, { font: G.mSmB, fill: T.ink2 });
    text(String(q), G.regX + 40, G.regY + 21, { font: `700 ${T.fsMd} ${T.mono}`, fill: qFill });
    text(from, G.regX + 40 + textW(`700 ${T.fsMd} ${T.mono}`, String(q)) + 12, G.regY + 20, { fill: T.ink3 });
  } else {
    const cx = G.regX + G.regW / 2;
    text("$?", cx, G.regY + 16, { font: G.mXsB, fill: T.ink2, align: "center" });
    text(String(q), cx, G.regY + 44, { font: `700 28px ${T.mono}`, fill: qFill, align: "center" });
    text(fit(G.fXs, from, G.regW - 8), cx, G.regY + 60, { fill: T.ink3, align: "center" });
  }

  /* the terminal */
  const shownN = S.events.slice(0, k).reduce((n, e) => n + (e.out?.length ?? 0), 0);
  const newN = k ? (S.events[k - 1].out?.length ?? 0) : 0;
  rect(L, G.termY, R - L, G.termH, { fill: T.surface2, stroke: T.grid });
  text("Terminal", L + 10, G.termY + 17, { font: G.fXsB, fill: T.ink2 });
  S.out.slice(0, shownN).forEach((l, j) => {
    alpha(j >= shownN - newN ? fade : 1);
    text(fit(G.mSm, l.text, R - L - 20), L + 10, G.termY + 26 + j * 19 + 14, { font: G.mSm, fill: l.s === "err" ? T.stderr : T.stdout });
    alpha(1);
  });
  if (!S.out.length && k === N) text("(nothing printed)", L + 10, G.termY + 40, { font: G.mSm, fill: T.ink3 });

  /* which step, what decided it, and at the end what to notice */
  text(k === 0 ? "Before the line runs" : `Step ${k} of ${N}`, L, G.stepY + 12, { font: G.fXsB, fill: T.ink2 });
  alpha(k ? fade : 1);
  wrap(G.fSm, sentence(S, k), R - L).forEach((s, j) => text(s, L, G.sentY + j * LH + 15, { font: G.fSm }));
  alpha(1);
  if (k === N) {
    alpha(fade);
    G.point.forEach((s, j) => text(s, L, G.pointY + j * LH + 15, { font: G.fSmB }));
    alpha(1);
  }
}
