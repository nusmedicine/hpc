#!/usr/bin/env node
/* The model widget 12 runs, asserted with no browser. For every placement,
   data owner, load, follow setting and seed 1–40: every slice takes compute +
   memory (×1.6 when its data is in the other socket) + a refill after a move +
   the page move; slices tile the clock; a thread pinned to a core never runs
   elsewhere and waits instead of moving, one pinned to a socket never leaves
   it, a free one moves only when disturbed; the data moves only with pages
   following, exactly on the slice after AWAY slices on the other socket, and
   is local from then on; without other work nothing moves and a thread beside
   its data matches the ideal. Then the numbers the figure and the teaching
   note quote, at seed 3 with the widget's own generator (core/rng.js). Run by
   `npm test` (scripts/verify.mjs). */
import { makeRng } from "../core/rng.js";
import {
  SLICES, PER, CORES, COMPUTE, MEMORY, REMOTE_X, REFILL, MOVE_PAGES, AWAY, IDEAL,
  PINS, sock, pinKind, pinIdx, startCore, simulate, summary,
} from "../placement/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const near = (a, b) => Math.abs(a - b) < 1e-9;
const run = (o, seed) => { const r = makeRng(seed); return simulate(o, () => r.next()); };

check("two sockets of four cores", PER === 4 && CORES === 8);
check("the ideal is 20 slices of compute + memory", IDEAL === SLICES * (COMPUTE + MEMORY) && IDEAL === 20);
check("eleven placements", PINS.length === 11 && PINS[0] === "free");

for (const pin of PINS) for (const data of ["self", "other"]) for (const load of ["none", "some", "heavy"]) for (const follow of ["off", "on"]) for (let seed = 1; seed <= 40; seed++) {
  const tag = `${pin} ${data} ${load} follow ${follow} seed ${seed}`, S = run({ pin, data, load, follow }, seed);
  const runs = S.seq.filter((g) => g.k === "run"), kind = pinKind(pin);
  check(`${tag}: ${SLICES} slices of work`, runs.length === SLICES && runs.every((g, i) => g.i === i));
  check(`${tag}: starts on its core`, S.start === startCore(pin) && runs[0].core === S.start && !runs[0].move);
  check(`${tag}: data starts where it was loaded`, S.node0 === (data === "other" ? 0 : sock(S.start)));
  let t = 0, ok = true;
  for (const g of S.seq) { ok &&= near(g.s, t); t = g.e; }
  check(`${tag}: slices tile the clock`, ok && near(S.T, t));
  check(`${tag}: each slice's time`, runs.every((g) => near(g.e - g.s,
    COMPUTE + MEMORY * (g.remote ? REMOTE_X : 1) + (g.move ? REFILL[g.move] : 0) + (g.moved ? MOVE_PAGES : 0))));
  check(`${tag}: remote means the other socket`, runs.every((g) => g.remote === (sock(g.core) !== g.node)));
  check(`${tag}: waits last one slice`, S.seq.filter((g) => g.k === "wait").every((g) => near(g.e - g.s, 1)));
  if (kind === "core") check(`${tag}: pinned to a core, it never runs elsewhere and never moves`, runs.every((g) => g.core === pinIdx(pin) && !g.move));
  else check(`${tag}: not pinned to a core, it never waits`, S.seq.length === SLICES);
  if (kind === "socket") check(`${tag}: pinned to a socket, it never leaves it`, runs.every((g) => sock(g.core) === pinIdx(pin) && g.move !== "far"));
  check(`${tag}: a move is to another core, near or far as the sockets say`, runs.every((g, i) => !g.move
    || (g.core !== runs[i - 1].core && g.move === (sock(g.core) === sock(runs[i - 1].core) ? "near" : "far"))));
  check(`${tag}: without other work nothing moves or waits`, load !== "none" || (S.seq.length === SLICES && runs.every((g) => !g.move)));
  /* the data: moves only with follow on, on the slice after AWAY slices away */
  let node = S.node0, away = 0, dataOk = true;
  for (const g of runs) {
    if (sock(g.core) !== node) away += 1; else away = 0;
    const due = follow === "on" && away > AWAY;
    if (due) { dataOk &&= g.moved && g.from === node && g.node === sock(g.core) && !g.remote; node = g.node; away = 0; }
    else dataOk &&= !g.moved && g.node === node;
  }
  check(`${tag}: the data moves only when pages follow, after ${AWAY} slices away`, dataOk);
  check(`${tag}: never faster than the ideal`, S.T >= IDEAL - 1e-9);
  if (load === "none" && (data === "self" || sock(S.start) === 0)) check(`${tag}: undisturbed and beside its data, it matches the ideal`, near(S.T, IDEAL));
  const m = summary(S);
  check(`${tag}: summary counts`, m.near + m.far === runs.filter((g) => g.move).length && m.waits === S.seq.length - SLICES && near(m.late, S.T / IDEAL - 1));
}

/* the numbers the teaching note quotes: seed 3, Heavy */
const pctLate = (o) => Math.round(100 * summary(run({ load: "heavy", follow: "off", data: "self", ...o }, 3)).late);
check("seed 3, free: 22% late", pctLate({ pin: "free" }) === 22);
check("seed 3, pinned to socket 1: 2% late", pctLate({ pin: "s1" }) === 2);
check("seed 3, socket 1, data loaded on socket 0: 32% late, every slice remote", pctLate({ pin: "s1", data: "other" }) === 32
  && summary(run({ pin: "s1", data: "other", load: "heavy", follow: "off" }, 3)).remote === SLICES);
check("seed 3, socket 1, data on socket 0, pages follow: 8% late", pctLate({ pin: "s1", data: "other", follow: "on" }) === 8);
check("seed 3, pinned to core 5: 60% late, all of it waiting", pctLate({ pin: "c5" }) === 60
  && summary(run({ pin: "c5", data: "self", load: "heavy", follow: "off" }, 3)).waits === 12);
check("seed 3, free, pages follow: 12% late", pctLate({ pin: "free", follow: "on" }) === 12);
check("free at Heavy across seeds 1–3: 13, 12 and 22% late", [1, 2, 3].map((s) => Math.round(100 * summary(run({ pin: "free", load: "heavy", follow: "off", data: "self" }, s)).late)).join() === "13,12,22");

console.log(`placement: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
