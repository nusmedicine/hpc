/* ssh/figure.js — the figure of widget 20: three lanes, as a swimlane diagram
 * draws them. A lane for your laptop, a lane for the server, and between them
 * the network. Each machine's actions are cards in its own lane; the only
 * things in the network lane are messages and what they carry. Time runs
 * down, one row per step. The sentence for each row sits beside it (or, on a
 * narrow screen, one panel above the lanes for the current row).
 *
 * Designed over twelve rounds in _lab/ (the record is the calls table of
 * _lab/ssh-lanes-mock.html; _lab/ssh-keyglyph-mock.html chose the keys). What
 * each round taught, in the order it was learnt:
 *   - a lifeline per machine with boxes on it read as clutter: boxes straddled
 *     the line and reached into the network. Lanes keep each actor's steps in
 *     its own space and make every crossing a hand-off;
 *   - a message whose arrow ends hold nothing seems to appear from nowhere, so
 *     it starts in the sender's lane and lands in the receiver's;
 *   - encrypting was first a separate box-and-padlock film beside the cards,
 *     a second visual language; it is now a card like signing, and in the
 *     login the switch row says once what every later message goes through;
 *   - an action is shown happening: copies of the inputs slide into the
 *     output's place (principle 2.2);
 *   - whose key it is was a mark the size of a full stop. Colour now says
 *     whose (--c-laptop, --c-server), a letter backs it up, and a filled ring
 *     is a private key, an outlined one public. Secrets and halves follow the
 *     same rule: filled is kept, outlined is sent.
 *
 * render() both measures and draws, so the height the widget declares and the
 * picture can never disagree: height() calls it on a 1x1 canvas.
 */
import { readTokens } from "../core/index.js";
import { conceptOf, key, sig, chal, num, data, boxed, numOwner } from "./model.js";

const MSG_MS = 1100;   // a message crossing
const ACT_MS = 1600;   // a card that makes or checks something
const NOTE_MS = 700;   // a card that only states something, and the switch
const P = 14;          // the figure's margin

/** A card that makes something (an arrow among its glyphs) or checks one (ok, and a key to check with) plays it. */
export const acting = (e) => e?.t === "local" && ((e.chips ?? []).some((c) => c.kind === "arrow") || (e.ok && (e.chips ?? []).length > 1));
export const durOf = (S, k) => {
  const e = S.concept.events[k - 1];
  return !e ? 0 : e.t === "msg" ? MSG_MS : acting(e) ? ACT_MS : NOTE_MS;
};

/** The state of record for one set of parameters. */
export function stateOf(v) {
  const concept = conceptOf(v.concept);
  return { concept, n: concept.events.length };
}

/** The sentence for step k, for the summary. */
export const sentence = (S, k) => (k === 0 ? S.concept.intro : S.concept.events[k - 1].cap ?? S.concept.events[k - 1].label ?? "");

/* ---------------- drawing state: set at the start of render ---------------- */
let ctx, T, OWN;
const F = (size = "fsSm", mono = false, weight = "") => `${weight} ${T[size]} ${mono ? T.mono : T.font}`.trim();
const LET = { you: "L", srv: "S" };
const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (p) => p * p * (3 - 2 * p);
const lerp = (a, b, p) => a + (b - a) * p;
const seg = (p, a, b) => ease(clamp((p - a) / (b - a)));
function text(s, x, y, { font = F(), fill = T.ink1, align = "left" } = {}) {
  ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = "alphabetic"; ctx.fillText(s, x, y);
}
function tw(s, font) { ctx.font = font; return ctx.measureText(s).width; }
function fit(s, maxW, font) {
  if (!s || tw(s, font) <= maxW) return s ?? "";
  while (s.length > 1 && tw(s + "…", font) > maxW) s = s.slice(0, -1);
  return s + "…";
}
function rect(x, y, w, h, { fill = null, stroke = null, lw = 1, dash = null, r = 4 } = {}) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.setLineDash(dash ?? []); ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); ctx.setLineDash([]); }
}
function wrap(s, maxW, font) {
  const out = []; let line = "";
  for (const w of String(s).split(" ")) { const t = line ? `${line} ${w}` : w; if (line && tw(t, font) > maxW) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}

/* ---------------- glyphs ---------------- */
const gw = (it) => it.kind === "boxed" ? Math.max(22, it.content.reduce((s, c) => s + gw(c) + 4, 0) + 8) + 7
  : it.kind === "arrow" ? 16 : it.kind === "num" ? Math.max(22, tw(it.value, F("fsXs", true, "700")) + 10)
  : it.kind === "key" ? 36 : it.kind === "data" ? 18 : it.kind === "sig" ? 32 : 24;

function glyph(it, x, y) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (it.kind === "key") {
    const own = it.role !== "session", c = own ? OWN[it.pair]() : T.session, solid = it.role === "private", bx = x - 8, R = 8.5;
    ctx.strokeStyle = c; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(bx, y, R, 0, 7);
    if (solid) { ctx.fillStyle = c; ctx.fill(); } else ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + R, y); ctx.lineTo(x + 16, y); ctx.moveTo(x + 11, y); ctx.lineTo(x + 11, y + 5); ctx.moveTo(x + 15, y); ctx.lineTo(x + 15, y + 4); ctx.stroke();
    if (own) text(LET[it.pair], bx, y + 4.5, { font: F("fsXs", false, "800"), fill: solid ? T.surface : T.ink1, align: "center" });
  } else if (it.kind === "data") {
    rect(x - 8, y - 10, 16, 20, { fill: T.surface, stroke: T.ink2, lw: 1.2, r: 2 });
    ctx.strokeStyle = T.ink3; ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 4, y - 5 + i * 4); ctx.lineTo(x + 4, y - 5 + i * 4); ctx.stroke(); }
  } else if (it.kind === "sig") {
    const c = OWN[it.pair]();
    rect(x - 11, y - 11, 22, 22, { fill: T.surface, stroke: c, lw: 2, r: 11 });
    ctx.strokeStyle = c; ctx.lineWidth = 1.6; ctx.beginPath();
    ctx.moveTo(x - 6, y + 2); ctx.bezierCurveTo(x - 3, y - 7, x - 1, y + 7, x + 1, y - 1); ctx.bezierCurveTo(x + 3, y - 6, x + 4, y + 4, x + 7, y - 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 11, y + 10, 7, 0, 7); ctx.fillStyle = c; ctx.fill();
    text(LET[it.pair], x + 11, y + 14, { font: F("fsXs", false, "800"), fill: T.surface, align: "center" });
  } else if (it.kind === "chal") {
    rect(x - 12, y - 8, 24, 16, { fill: T.surface, stroke: T.ink2, lw: 1.2, r: 3 });
    text("?", x, y + 4.5, { font: F("fsXs", true, "700"), fill: T.ink2, align: "center" });
  } else if (it.kind === "arrow") {
    text("→", x, y + 5, { font: F("fsSm", false, "700"), fill: T.ink2, align: "center" });
  } else if (it.kind === "boxed") {
    const w = gw(it), bw = w - 7, x0 = x - w / 2;
    rect(x0, y - 12, bw, 24, { fill: T.surface3, stroke: T.ink3, lw: 1.2, r: 4 });
    let cx = x0 + 6;
    for (const c of it.content) { const cw = gw(c); glyph(c, cx + cw / 2 + (c.kind === "key" ? -1 : 0), y); cx += cw + 4; }
    /* the padlock on the box's corner, in the colour of the key used */
    const lx = x0 + bw, ly = y - 9, col = T.session;
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, ly - 2, 3.5, Math.PI, 0); ctx.stroke();
    rect(lx - 5.5, ly - 2, 11, 9, { fill: col, r: 2 });
  } else if (it.kind === "num") {
    /* a secret is filled (kept), a half outlined (sent), both in their owner's colour */
    const c = OWN[numOwner(it)](), f = F("fsXs", true, "700"), w = Math.max(22, tw(it.value, f) + 10), kept = it.role === "private";
    rect(x - w / 2, y - 9, w, 18, { fill: kept ? c : T.surface, stroke: c, lw: 2, r: 4 });
    text(it.value, x, y + 4, { font: f, fill: kept ? T.surface : c, align: "center" });
  }
}
/* a row of glyphs centred on cx (or starting at it when left is true); returns the width */
function chips(list, cx, cy, { bg = true, left = false } = {}) {
  const ws = list.map(gw), total = ws.reduce((s, w) => s + w, 0) + 6 * Math.max(0, list.length - 1);
  const x0 = left ? cx : cx - total / 2;
  if (bg && list.length) rect(x0 - 5, cy - 12, total + 10, 24, { fill: T.surface, r: 6 });
  let x = x0;
  list.forEach((it, i) => { glyph(it, x + ws[i] / 2 + (it.kind === "key" ? -1 : 0), cy); x += ws[i] + 6; });
  return total;
}
/* A card's action, shown happening. With an arrow (make, combine, sign,
   encrypt): a copy of each input slides into the output's place and the output
   appears there, so the row reads "these produce that". Without one (a check):
   a copy of the key slides onto the signature, and the ✓ appears after it.
   At p = 1 it is the plain row of glyphs. */
function actChips(list, x0, cy, p) {
  if (p >= 1) return chips(list, x0, cy, { bg: false, left: true });
  const ws = list.map(gw), cx = []; let x = x0;
  ws.forEach((w) => { cx.push(x + w / 2); x += w + 6; });
  const total = x - x0 - 6, ai = list.findIndex((c) => c.kind === "arrow");
  const ins = ai >= 0 ? list.map((_, i) => i).slice(0, ai) : [list.length - 1];
  const to = ai >= 0 ? list.length - 1 : 0, fly = seg(p, 0.1, 0.55), gone = seg(p, 0.45, 0.6);
  list.forEach((it, i) => {
    const dx = it.kind === "key" ? -1 : 0;
    if (ai >= 0 && i === to) { ctx.save(); ctx.globalAlpha *= seg(p, 0.5, 0.75); glyph(it, cx[i] + dx, cy); ctx.restore(); return; }
    glyph(it, cx[i] + dx, cy);
  });
  ctx.save(); ctx.globalAlpha *= 1 - gone;
  for (const i of ins) { const it = list[i]; glyph(it, lerp(cx[i], cx[to], fly) + (it.kind === "key" ? -1 : 0), cy - Math.sin(Math.PI * fly) * 10); }
  ctx.restore();
  return total;
}

/* The legend: only the glyphs this chapter draws. A legend of everything put
   twelve entries above a figure that used three of them. */
function legendOf(c) {
  const used = new Set();
  const see = (it) => {
    if (it.kind === "key") used.add(it.role === "session" ? "session" : `${it.role}-${it.pair}`);
    else if (it.kind === "sig") used.add(`sig-${it.pair}`);
    else if (it.kind === "num") used.add(it.role === "private" ? "secret" : "half");
    else if (it.kind === "boxed") { used.add("boxed"); it.content.forEach(see); }
    else used.add(it.kind);
  };
  for (const s of ["L", "S"]) c.holds[s].forEach(([it]) => see(it));
  for (const e of c.events) {
    [...(e.chips ?? []), ...(e.chipsS ?? [])].forEach(see);
    if (e.encrypted || e.t === "switch") used.add("boxed");
  }
  const all = [["private-you", key("private", "you"), "your private key"], ["public-you", key("public", "you"), "your public key"],
    ["private-srv", key("private", "srv"), "server's private key"], ["public-srv", key("public", "srv"), "server's public key"],
    ["session", key("session"), "session key (symmetric)"], ["boxed", boxed([data()], "session"), "encrypted with the session key"],
    ["sig-you", sig("you"), "your signature"], ["sig-srv", sig("srv"), "server's signature"],
    ["secret", num("a", "private"), "secret, never sent"], ["half", num("A", "public"), "half, sent in the open"],
    ["chal", chal(), "challenge"], ["data", data(), "data"]];
  return all.filter(([k2]) => used.has(k2)).map(([, it, lab]) => [it, lab]);
}

/**
 * Measure and draw. `real` false measures only (on a 1x1 canvas): every
 * mark is still made, so the two passes cannot drift apart. Returns the height.
 */
export function render(context, colors, W, S, anim, real = true) {
  ctx = context; T = colors; OWN = { you: () => T.laptop, srv: () => T.server };
  const c = S.concept, evs = c.events, k = anim ? anim.k : S.n;
  const pOf = (i) => (anim && i === k - 1 ? clamp(anim.t / Math.max(1, durOf(S, k))) : 1);
  /* the sentences beside the rows need room; below 640px they go in one panel above */
  const side = W >= 640;
  const CW = side ? Math.round(W * 0.23) : 0, GAPC = side ? 14 : 0;
  const area = W - 2 * P - CW - GAPC, netW0 = Math.max(150, Math.round(area * 0.23));
  const laneW = Math.round((area - netW0) / 2), netW = area - 2 * laneW;
  const LX = P, NX = P + laneW, SX = NX + netW, EX = SX + laneW, capX = EX + GAPC;
  const cf = F("fsXs"), capW = CW - 8, lf = F("fsXs", false, "600");
  let y = P;

  text(c.term, P, y + 14, { font: F("fsMd", false, "700") });
  text(`step ${k} of ${evs.length}`, W - P, y + 14, { font: F("fsXs"), fill: T.ink3, align: "right" });
  const gl = wrap(c.gloss, W - 2 * P, F("fsSm"));
  gl.forEach((l, j) => text(l, P, y + 34 + j * 18, { font: F("fsSm"), fill: T.ink2 }));
  y += 34 + gl.length * 18 + 4;

  { // the legend
    let x = P, ly = y + 12;
    for (const [it, lab] of legendOf(c)) {
      const w = gw(it) + 6 + tw(lab, F("fsXs")) + 18;
      if (x + w > W - P) { x = P; ly += 24; }
      chips([it], x, ly, { bg: false, left: true }); x += gw(it) + 6;
      text(lab, x, ly + 4, { font: F("fsXs"), fill: T.ink2 }); x += tw(lab, F("fsXs")) + 18;
    }
    y = ly + 20;
  }

  /* narrow: one panel above, as tall as the longest sentence so nothing moves */
  if (!side) {
    const say = (j) => wrap(j === 0 ? c.intro : evs[j - 1].cap ?? "", W - 2 * P - 20, F("fsSm"));
    const most = Math.max(...Array.from({ length: evs.length + 1 }, (_, j) => say(j).length));
    rect(P, y, W - 2 * P, most * 20 + 14, { fill: T.surface2, r: 6 });
    say(k).forEach((l, j) => text(l, P + 10, y + 18 + j * 20, { font: F("fsSm"), fill: T.ink1 }));
    y += most * 20 + 14 + 12;
  }

  /* row heights, all reserved before the first step */
  const capLines = (s) => (side && s ? wrap(s, capW, cf).length : 0);
  /* a card: glyphs then label on one line, or, when the label would be squeezed
     narrower than its longest word, glyphs on top and the label under them */
  const card = (label, list, ok) => {
    const w = laneW - 20, cw = list.reduce((q, it) => q + gw(it) + 6, 0), okW = ok ? 22 : 8;
    const longest = Math.max(...label.split(" ").map((x) => tw(x, lf)));
    const stacked = list.length > 0 && w - 20 - cw - okW < Math.max(70, longest);
    const lines = wrap(label, stacked ? w - 20 - okW : w - 20 - cw - okW, lf);
    const gh = 40;   // a signature's letter badge hangs 17px below its centre
    return { w, stacked, lines, gh, hgt: stacked ? gh + lines.length * 14 + 6 : Math.max(32, lines.length * 14 + 14) };
  };
  const H = (e) => {
    let h = 0;
    if (e.t === "msg") h = 34 + wrap(e.label, netW - 16, lf).length * 14;
    else if (e.t === "local") {
      const both = e.at === "both" ? [card(e.labelS ?? e.label, e.chipsS ?? e.chips ?? [], e.ok)] : [];
      h = Math.max(card(e.label, e.chips ?? [], e.ok).hgt, ...both.map((q) => q.hgt)) + 8;
    } else if (e.t === "switch") h = 40;
    return Math.max(h, capLines(e.cap) * 15 + 10);
  };

  const headY = y;
  /* a holding may carry a second line saying where it lives and how it got
     there: "known_hosts" and "authorized_keys" alone were names without a meaning */
  const noteLines = ([it, , note]) => (note ? wrap(note, laneW - gw(it) - 34, F("fsXs")) : []);
  const anyNote = [...c.holds.L, ...c.holds.S].some((h) => h[2]);
  /* each holding's height: its name, then its note on as many lines as it takes */
  const rowH = (h) => (anyNote ? 22 + Math.max(1, noteLines(h).length) * 14 : 26);
  const holdsH = Math.max(1, ...["L", "S"].map((s) => c.holds[s].reduce((q, h) => q + rowH(h), 0))) + 12;
  const introH = Math.max(holdsH, capLines(c.intro) * 15 + 10);
  const ys = []; let yy = headY + 34 + introH + 8;
  for (const e of evs) { ys.push(yy); yy += H(e) + 4; }
  const bottom = yy + 4;
  if (!real) return Math.ceil(bottom + P);

  /* the lanes */
  rect(LX, headY, laneW - 4, bottom - headY, { fill: T.surface2, r: 8 });
  rect(SX + 4, headY, laneW - 4, bottom - headY, { fill: T.surface2, r: 8 });
  ctx.strokeStyle = T.grid; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
  for (const x of [NX + 2, SX + 2]) { ctx.beginPath(); ctx.moveTo(x, headY + 30); ctx.lineTo(x, bottom); ctx.stroke(); }
  ctx.setLineDash([]);
  text("Your laptop", LX + 12, headY + 20, { font: F("fsSm", false, "700") });
  text("Server", SX + 16, headY + 20, { font: F("fsSm", false, "700") });
  text("Network", (NX + SX) / 2, headY + 15, { font: F("fsXs", false, "700"), fill: T.ink2, align: "center" });
  text("anyone can listen", (NX + SX) / 2, headY + 28, { font: F("fsXs"), fill: T.ink3, align: "center" });
  if (side) { ctx.strokeStyle = T.grid; ctx.beginPath(); ctx.moveTo(capX - 7, headY); ctx.lineTo(capX - 7, bottom); ctx.stroke(); }

  /* what each side starts with */
  const h0 = headY + 36;
  for (const [s, x0] of [["L", LX], ["S", SX + 4]]) {
    const list = c.holds[s];
    let top = h0;
    list.forEach((h) => {
      const [it, lab, note] = h, cy = top + 12, w = gw(it);
      chips([it], x0 + 12, cy, { bg: false, left: true });
      text(fit(lab, laneW - w - 34, F("fsXs")), x0 + 20 + w, cy + (note ? -1 : 4), { font: F("fsXs", false, note ? "600" : ""), fill: note ? T.ink1 : T.ink2 });
      noteLines(h).forEach((l, m) => text(l, x0 + 20 + w, cy + 13 + m * 14, { font: F("fsXs"), fill: T.ink3 }));
      top += rowH(h);
    });
    if (!list.length) text("nothing yet", x0 + 12, h0 + 16, { font: F("fsXs"), fill: T.ink3 });
  }
  if (side) wrap(c.intro, capW, cf).forEach((l, j) => text(l, capX, h0 + 14 + j * 15, { font: cf, fill: k === 0 ? T.ink1 : T.ink3 }));
  ctx.strokeStyle = T.grid; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(LX + 8, h0 + introH + 2); ctx.lineTo(EX - 8, h0 + introH + 2); ctx.stroke(); ctx.setLineDash([]);

  /* the network lane, once every message crossing it is encrypted */
  const sw = evs.findIndex((e) => e.t === "switch");
  if (sw >= 0 && k > sw) {
    const last = Math.min(k, evs.length) - 1, a = ys[sw], b = ys[last] + H(evs[last]);
    ctx.save(); ctx.globalAlpha = 0.14; rect(NX + 4, a, netW - 4, Math.max(0, b - a), { fill: T.session, r: 4 }); ctx.restore();
  }

  evs.forEach((e, i) => {
    if (i >= k) return;
    const ry = ys[i], now = i === k - 1, p = pOf(i), hl = now ? T.highlight : null;
    ctx.globalAlpha = now ? clamp(p * (acting(e) ? 8 : 4)) : 1;
    if (e.t === "local") {
      for (const s of e.at === "both" ? ["L", "S"] : [e.at]) {
        const label = s === "S" && e.labelS ? e.labelS : e.label;
        const list = s === "S" && e.chipsS ? e.chipsS : e.chips ?? [];
        const x0 = (s === "L" ? LX : SX + 4) + 8, C = card(label, list, e.ok), w = C.w, cardH = C.hgt;
        const q = now && acting(e) ? p : 1;
        rect(x0, ry + 2, w, cardH, { fill: T.surface, stroke: hl ?? T.grid, lw: now ? 1.5 : 1, r: 6 });
        const lfont = F("fsXs", false, now ? "700" : "600");
        if (C.stacked) {
          actChips(list, x0 + 10, ry + 20, q);
          C.lines.forEach((l, j) => text(l, x0 + 10, ry + 2 + C.gh + 6 + j * 14, { font: lfont, fill: T.ink1 }));
        } else {
          let x = x0 + 10;
          if (list.length) x += actChips(list, x, ry + 2 + cardH / 2, q) + 8;
          C.lines.forEach((l, j) => text(l, x, ry + 2 + cardH / 2 + 4 - (C.lines.length - 1) * 7 + j * 14, { font: lfont, fill: T.ink1 }));
        }
        if (e.ok) {
          ctx.save(); ctx.globalAlpha *= seg(q, 0.6, 0.8);
          text("✓", x0 + w - 10, ry + 2 + cardH / 2 + 5, { font: F("fsSm", false, "700"), fill: T.granted, align: "right" });
          ctx.restore();
        }
      }
    } else if (e.t === "msg") {
      const lines = wrap(e.label, netW - 16, lf);
      lines.forEach((l, j) => text(l, (NX + SX) / 2 + 2, ry + 12 + j * 14, { font: F("fsXs", false, now ? "700" : "600"), fill: T.ink1, align: "center" }));
      /* starts in the sender's lane, lands in the receiver's, and the sender
         keeps its copy. An encrypted message shows its plain glyphs at each end
         and what crossed, the encrypted box, in the middle */
      const cy = ry + 22 + lines.length * 14;
      const payload = e.chips, crossing = e.encrypted ? [boxed(payload, "session")] : payload;
      const tot = payload.reduce((q, it) => q + gw(it), 0) + 6 * Math.max(0, payload.length - 1);
      const fromL = e.from === "L", outS = fromL ? -1 : 1, edgeS = fromL ? NX - 2 : SX + 6, edgeR = fromL ? SX + 6 : NX - 2;
      const xs = edgeS + outS * (tot / 2 + 14), xr = edgeR - outS * (tot / 2 + 14), dir = -outS;
      const xa = xs + dir * (tot / 2 + 8), xb = xr - dir * (tot / 2 + 8);
      const go = ease(clamp((p - 0.05) / 0.75)), xm = lerp(xs, xr, go), reach = lerp(xa, xb, go);
      chips(payload, xs, cy, { bg: false });
      ctx.strokeStyle = hl ?? T.axis; ctx.lineWidth = now ? 2 : 1.5;
      ctx.beginPath(); ctx.moveTo(xa, cy); ctx.lineTo(reach, cy); ctx.stroke();
      ctx.fillStyle = hl ?? T.axis; ctx.beginPath(); ctx.moveTo(reach, cy); ctx.lineTo(reach - dir * 9, cy - 5); ctx.lineTo(reach - dir * 9, cy + 5); ctx.closePath(); ctx.fill();
      if (go < 1) chips(crossing, xm, cy);
      else {
        chips(payload, xr, cy, { bg: false });
        if (e.encrypted) chips(crossing, (NX + SX) / 2 + 2, cy);
      }
    } else if (e.t === "switch") {
      /* two short lines, so it fits the network lane at any width */
      const cy = ry + 18, w = netW - 16, x0 = NX + 10;
      rect(x0, cy - 15, w, 30, { fill: T.surface, stroke: T.session, lw: 1.5, r: 8 });
      glyph(key("session"), x0 + 18, cy);
      text(fit("encrypted", w - 42, lf), x0 + 36, cy - 2, { font: lf, fill: T.ink1 });
      text(fit("from here on", w - 42, F("fsXs")), x0 + 36, cy + 11, { font: F("fsXs"), fill: T.ink2 });
    }
    ctx.globalAlpha = 1;
    if (side && e.cap) wrap(e.cap, capW, cf).forEach((l, m) => text(l, capX, ry + 14 + m * 15, { font: cf, fill: now ? T.ink1 : T.ink3 }));
  });
  return Math.ceil(bottom + P);
}

/** The canvas height for one set of parameters at width w. */
export function heightOf(S, w) {
  const m = (heightOf.ctx ??= document.createElement("canvas").getContext("2d"));
  return render(m, readTokens(), w, S, null, false);
}
