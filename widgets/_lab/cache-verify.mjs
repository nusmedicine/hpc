#!/usr/bin/env node
/* The machine widget 7 runs, asserted with no browser: addresses as a
   one-to-one map from the matrix onto memory, lines against the addresses
   they hold, every read made once, and the cache replayed against a second,
   independently written least-recently-used cache for every storage order,
   reading order and cache size the controls offer. Then the counts the
   widget teaches: reading along the storage order misses once per line at
   any size; reading across it misses on every read until the cache holds a
   line per row, and the time those cost: 208 units against 640.
   Run by `npm test` (scripts/verify.mjs). */
import { N, LINE, HIT_COST, MISS_COST, address, lineOf, readOrder, trace, lineCells } from "../cache/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const LINES = (N * N) / LINE, ORDERS = ["row", "col"];

check("the matrix fills whole lines", Number.isInteger(LINES));

for (const lay of ORDERS) {
  const seen = new Set();
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const a = address(r, c, lay);
    check(`${lay}: (${r},${c}) has an address in range`, a >= 0 && a < N * N);
    seen.add(a);
    check(`${lay}: (${r},${c}) sits in line ${lineOf(r, c, lay)}`, lineOf(r, c, lay) === Math.floor(a / LINE));
    const along = lay === "row" ? address(r, c + 1, lay) : address(r + 1, c, lay);
    if ((lay === "row" ? c : r) < N - 1) check(`${lay}: the next value along the storage order is the next address`, along === a + 1);
  }
  check(`${lay}: every address used once`, seen.size === N * N);
  for (let l = 0; l < LINES; l++) {
    const cells = lineCells(l, lay);
    check(`${lay}: line ${l} holds ${LINE} values, all in line ${l}`, cells.length === LINE && cells.every(([r, c]) => lineOf(r, c, lay) === l));
    check(`${lay}: line ${l} holds addresses ${l * LINE}..`, cells.every(([r, c], j) => address(r, c, lay) === l * LINE + j));
    check(`${lay}: a line never crosses a row or column`, new Set(cells.map(([r, c]) => (lay === "row" ? r : c))).size === 1);
  }
}

for (const ord of ORDERS) {
  const o = readOrder(ord);
  check(`read by ${ord}s: ${N * N} reads, each value once`, o.length === N * N && new Set(o.map(([r, c]) => r * N + c)).size === N * N);
  check(`read by ${ord}s: the inner loop runs along a ${ord}`, o.slice(0, N).every(([r, c], i) => (ord === "row" ? r === 0 && c === i : c === 0 && r === i)));
}

/* a second LRU cache, written another way: a timestamp per line */
function replay(lay, ord, C) {
  const last = new Map(); let t = 0;
  return readOrder(ord).map(([r, c]) => {
    const line = lineOf(r, c, lay); t += 1;
    const hit = last.has(line); let evicted = null;
    if (!hit && last.size >= C) { evicted = [...last].sort((a, b) => a[1] - b[1])[0][0]; last.delete(evicted); }
    last.set(line, t);
    return { line, hit, evicted, held: [...last].sort((a, b) => b[1] - a[1]).map((x) => x[0]) };
  });
}

for (const lay of ORDERS) for (const ord of ORDERS) for (let C = 2; C <= 16; C++) {
  const tag = `${lay}-major by ${ord}s, ${C} lines`, tr = trace(lay, ord, C), ref = replay(lay, ord, C);
  tr.forEach((s, k) => {
    const g = ref[k];
    check(`${tag} read ${k}: hit or miss as the second cache says`, s.hit === g.hit);
    check(`${tag} read ${k}: the same line pushed out`, s.evicted === g.evicted);
    check(`${tag} read ${k}: the same lines held, most recent first`, s.cache.join() === g.held.join());
    check(`${tag} read ${k}: the line just read is on top`, s.cache[0] === s.line);
    check(`${tag} read ${k}: never more than ${C} lines, none twice`, s.cache.length <= C && new Set(s.cache).size === s.cache.length);
    check(`${tag} read ${k}: a line pushed out only when the cache was full`, s.evicted === null || (k > 0 && tr[k - 1].cache.length === C));
    check(`${tag} read ${k}: counts add up`, s.hits + s.misses === k + 1 && s.k === k);
    check(`${tag} read ${k}: time is hits and misses at their costs`, s.time === s.hits * HIT_COST + s.misses * MISS_COST);
    check(`${tag} read ${k}: address and line agree`, s.addr === address(s.r, s.c, lay) && s.line === Math.floor(s.addr / LINE));
  });
  const end = tr.at(-1), along = lay === ord;
  const want = along || C >= N ? LINES : N * N;
  check(`${tag}: ${want} misses`, end.misses === want);
  /* the time bar's two lengths: 208 units along the storage order, the full
     640 across it */
  const wantTime = want === LINES ? LINES * MISS_COST + (N * N - LINES) * HIT_COST : N * N * MISS_COST;
  check(`${tag}: ${wantTime} units of time`, end.time === wantTime && (want === LINES ? end.time === 208 : end.time === 640));
  /* each line is loaded the same number of times, which the readout states */
  const loads = new Map(); tr.filter((s) => !s.hit).forEach((s) => loads.set(s.line, (loads.get(s.line) ?? 0) + 1));
  check(`${tag}: every line loaded, each ${end.misses / LINES} times`, loads.size === LINES && [...loads.values()].every((v) => v === end.misses / LINES));
}

console.log(`cache: ${checks - failed}/${checks} checks passed`);
if (failed) process.exit(1);
