/* The machine widget 7 runs. Pure: a matrix's storage order, the order it
   is read in and a cache size in, every read with its hit or miss out.
   Asserted by widgets/_lab/cache-verify.mjs.

   Scaled down so it can be drawn (call 1): an N×N matrix of values, memory
   moving in lines of LINE values, and one cache holding C lines, fully
   associative, evicting the least recently used line (call 2). A real
   64-byte line holds 16 four-byte ints and a real L1 holds about 512 lines;
   the ratios that matter survive the scaling: a row spans N / LINE lines,
   and a column touches N different lines. */

export const N = 8;
export const LINE = 4;

/* What a read costs, in units of one hit (call 11). Drawn at 1 : 10 so a hit
   stays visible beside a miss; on a real CPU a miss to main memory costs 50
   to 100 hits, which the figure says in words. */
export const HIT_COST = 1;
export const MISS_COST = 10;

/** Where element (r, c) sits in memory, counted in values from the start. */
export const address = (r, c, layout) => (layout === "row" ? r * N + c : c * N + r);
export const lineOf = (r, c, layout) => Math.floor(address(r, c, layout) / LINE);

/** The order elements are read: along rows, or down columns. */
export function readOrder(order) {
  const out = [];
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) out.push(order === "row" ? [a, b] : [b, a]);
  return out;
}

/**
 * Every access. `cache` is the lines held after it, most recently used first;
 * `evicted` the line pushed out to make room, or null; `time` the cost of
 * every read so far, in hits.
 */
export function trace(layout, order, C) {
  let cache = [], hits = 0, misses = 0, time = 0;
  return readOrder(order).map(([r, c], k) => {
    const line = lineOf(r, c, layout), hit = cache.includes(line);
    let evicted = null;
    if (hit) { hits += 1; cache = [line, ...cache.filter((x) => x !== line)]; }
    else {
      misses += 1;
      if (cache.length >= C) evicted = cache.at(-1);
      cache = [line, ...cache.slice(0, C - 1)];
    }
    time += hit ? HIT_COST : MISS_COST;
    return { k, r, c, addr: address(r, c, layout), line, hit, evicted, cache, hits, misses, time };
  });
}

/** The values a line holds, as (r, c) pairs. */
export function lineCells(line, layout) {
  return Array.from({ length: LINE }, (_, j) => {
    const a = line * LINE + j;
    return layout === "row" ? [Math.floor(a / N), a % N] : [a % N, Math.floor(a / N)];
  });
}
