/* The machine widget 6 runs. Pure: the controls in, every step of every read
   out. Asserted by widgets/_lab/hierarchy-verify.mjs.

   Four levels, each with a time to look in it (call 2). A read looks in L1,
   then each level below until one has the value, and the time of every level
   checked adds up (call 3): 1 ns from L1, 5 from L2, 17 from L3, 97 from RAM.

   Read by read: the caches fill. Scaled down so a line can be pushed out in a
   few reads (call 15): L1, L2 and L3 hold a handful of 64-byte lines, the
   least recently used pushed out when one is full. A line found at a level is
   copied into every level above it, so L2 still holds a line L1 has pushed
   out. Real caches hold hundreds to hundreds of thousands of lines; the
   figure says so.

   Many reads: no addresses, only rates (call 6). L1 catches a share of all
   reads, L2 a share of what L1 missed, L3 a share of what was left, and RAM
   the rest; 100 reads in exactly those proportions, shuffled by the seed. */

export const LEVELS = [
  { name: "L1", long: "L1 cache", ns: 1 },
  { name: "L2", long: "L2 cache", ns: 4 },
  { name: "L3", long: "L3 cache", ns: 12 },
  { name: "RAM", long: "RAM", ns: 80 },
];
export const RAM = 3;

/** What a read found at level `lv` costs: every level looked in adds its time. */
export const costTo = (lv) => LEVELS.slice(0, lv + 1).reduce((t, l) => t + l.ns, 0);

export const LINE = 64;      // bytes in a line, as on every current CPU
export const VALUE = 4;      // bytes in a value: the memory strip's boxes
export const START = 0x100;  // where the reads begin

/** Lines held by L1, L2 and L3 at each setting of the Caches control. */
export const SIZES = { small: [1, 2, 4], medium: [2, 4, 8], large: [4, 8, 16] };

export const lineOf = (a) => Math.floor(a / LINE) * LINE;

/** The addresses read: n values `stride` bytes apart from START, once or twice. */
export function readList(n, stride, passes) {
  const one = Array.from({ length: n }, (_, i) => START + i * stride);
  return passes === 2 ? [...one, ...one] : one;
}

/**
 * Every step of a list of reads, in order. A read is one step per level that
 * misses (`kind: "miss"`), one for the level that has it (`"hit"`, or
 * `"found"` in RAM), and, when it came from below L1, one `"copy"` step that
 * brings its line up. Each step carries:
 *   read, a, line   which read, its address, the line it sits in
 *   lv              the level looked in (-1 for a copy)
 *   ns              the time this step adds
 *   spent           the read's time so far, this step included
 *   caches          the lines each cache holds after it, most recent first
 * and a copy step also `from` (the level it was found in), `before` (the
 * caches before the copy) and `evicted` (per cache, the line pushed out, or
 * null). `seenAddr` and `seenLine` say whether an earlier read used the same
 * address or the same line: what makes a hit temporal or spatial locality.
 */
export function simulate(list, cap) {
  let caches = [[], [], []];
  const snap = () => caches.map((c) => [...c]), out = [];
  list.forEach((a, read) => {
    const line = lineOf(a), earlier = list.slice(0, read);
    const seenAddr = earlier.includes(a), seenLine = earlier.some((b) => lineOf(b) === line);
    const base = { read, a, line, seenAddr, seenLine };
    let found = RAM, spent = 0;
    for (let i = 0; i < RAM; i++) if (caches[i].includes(line)) { found = i; break; }
    for (let i = 0; i < found; i++) {
      spent += LEVELS[i].ns;
      out.push({ ...base, lv: i, kind: "miss", ns: LEVELS[i].ns, spent, caches: snap() });
    }
    spent += LEVELS[found].ns;
    if (found < RAM) caches[found] = [line, ...caches[found].filter((x) => x !== line)];
    out.push({ ...base, lv: found, kind: found === RAM ? "found" : "hit", ns: LEVELS[found].ns, spent, caches: snap() });
    if (found > 0) {
      const before = snap(), evicted = [null, null, null];
      for (let i = found - 1; i >= 0; i--) {
        if (caches[i].length >= cap[i]) evicted[i] = caches[i].at(-1);
        caches[i] = [line, ...caches[i].slice(0, cap[i] - 1)];
      }
      out.push({ ...base, lv: -1, kind: "copy", from: found, ns: 0, spent, before, caches: snap(), evicted });
    }
  });
  return out;
}

/** The level each read was served from, in read order. */
export const servedFrom = (steps) => steps.filter((s) => s.kind === "hit" || s.kind === "found").map((s) => s.lv);

/** How many reads each level serves out of 100, from the three rates in percent. */
export function counts(h1, h2, h3) {
  const n1 = Math.round(h1), rest1 = 100 - n1;
  const n2 = Math.round((rest1 * h2) / 100), rest2 = rest1 - n2;
  const n3 = Math.round((rest2 * h3) / 100);
  return [n1, n2, n3, rest2 - n3];
}

/** 100 reads, each the level that served it, in those proportions, shuffled by `random`. */
export function manyReads(h1, h2, h3, random) {
  const out = counts(h1, h2, h3).flatMap((n, lv) => Array(n).fill(lv));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
