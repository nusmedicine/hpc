#!/usr/bin/env node
/* The machine widget 6 runs, asserted with no browser. The cost of a read at
   each level; then, for every setting of the four Read by read controls
   (16 × 6 × 2 × 3 = 576), the steps checked against a second, independently
   written hierarchy (each cache a set of lines stamped with their last use):
   the level each read is served from, the lines every cache holds after it,
   the steps a read takes and the time each adds. Then the effects the widget
   teaches, each one a sentence in its teaching note; and Many reads, whose
   100 reads must come in exactly the proportions the rates give.
   Run by `npm test` (scripts/verify.mjs). */
import { LEVELS, RAM, costTo, LINE, START, SIZES, lineOf, readList, simulate, servedFrom, counts, manyReads } from "../hierarchy/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };

check("L1 costs 1 ns", costTo(0) === 1);
check("L2 costs 5 ns: L1 looked in first", costTo(1) === 5);
check("L3 costs 17 ns", costTo(2) === 17);
check("RAM costs 97 ns", costTo(RAM) === 97);
check("lines are 64 bytes", LINE === 64 && lineOf(0x13c) === 0x100 && lineOf(0x140) === 0x140);
check("reads start at 0x100", readList(3, 4, 1).join() === [0x100, 0x104, 0x108].join());
check("twice repeats the list", readList(2, 64, 2).join() === [0x100, 0x140, 0x100, 0x140].join());

/* the reference: a cache is a Map from line to the time it was last used */
function reference(list, cap) {
  const caches = [new Map(), new Map(), new Map()];
  let clock = 0;
  return list.map((a) => {
    const L = lineOf(a);
    clock += 1;
    let lv = caches.findIndex((c) => c.has(L));
    if (lv < 0) lv = RAM; else caches[lv].set(L, clock);
    for (let i = Math.min(lv, RAM) - 1; i >= 0; i--) {
      if (caches[i].size >= cap[i]) {
        let oldest = null;
        for (const [line, t] of caches[i]) if (oldest === null || t < caches[i].get(oldest)) oldest = line;
        caches[i].delete(oldest);
      }
      caches[i].set(L, clock);
    }
    /* most recent first, as the model lists them */
    const held = caches.map((c) => [...c.entries()].sort((x, y) => y[1] - x[1]).map(([line]) => line));
    return { lv, held };
  });
}

for (const [size, cap] of Object.entries(SIZES)) {
  check(`${size}: each level holds more than the one above`, cap[0] < cap[1] && cap[1] < cap[2]);
  for (let n = 1; n <= 16; n++) for (const stride of [4, 8, 16, 32, 64, 128]) for (const passes of [1, 2]) {
    const tag = `${size} n=${n} stride=${stride} x${passes}`;
    const list = readList(n, stride, passes), steps = simulate(list, cap), ref = reference(list, cap);
    const served = servedFrom(steps);
    check(`${tag}: one serving step per read`, served.length === list.length);
    check(`${tag}: served where the reference finds it`, served.join() === ref.map((r) => r.lv).join());
    list.forEach((a, r) => {
      const mine = steps.filter((s) => s.read === r), lv = ref[r].lv;
      const looks = mine.filter((s) => s.kind !== "copy");
      check(`${tag} read ${r}: looks in L1 down to where it is found`, looks.map((s) => s.lv).join() === [...Array(lv + 1).keys()].join());
      check(`${tag} read ${r}: misses until then`, looks.every((s, i) => s.kind === (i < lv ? "miss" : lv === RAM ? "found" : "hit")));
      check(`${tag} read ${r}: each look adds its level's time`, looks.every((s) => s.ns === LEVELS[s.lv].ns));
      check(`${tag} read ${r}: the read costs costTo(level)`, looks.at(-1).spent === costTo(lv));
      const copy = mine.find((s) => s.kind === "copy");
      check(`${tag} read ${r}: a copy exactly when found below L1`, (lv > 0) === Boolean(copy));
      const after = mine.at(-1).caches;
      check(`${tag} read ${r}: caches match the reference`, after.every((c, i) => c.join() === ref[r].held[i].join()));
      check(`${tag} read ${r}: no cache over its size`, after.every((c, i) => c.length <= cap[i]));
      if (copy) {
        for (let i = 0; i < lv; i++) check(`${tag} read ${r}: the line copied into ${LEVELS[i].name}`, copy.caches[i][0] === copy.line);
        copy.evicted.forEach((e, i) => {
          if (e !== null) check(`${tag} read ${r}: the line pushed out of ${LEVELS[i].name} was its oldest`, e === copy.before[i].at(-1) && !copy.caches[i].includes(e));
        });
      }
    });
  }
}

/* the effects the widget teaches, at the default caches unless named */
const pattern = (n, stride, passes, size = "medium") =>
  servedFrom(simulate(readList(n, stride, passes), SIZES[size])).map((lv) => ["1", "2", "3", "R"][lv]).join("");
check("step 4, 4 reads: RAM then three L1 hits", pattern(4, 4, 1) === "R111");
check("step 4, 16 reads: one line, one trip to RAM", pattern(16, 4, 1) === "R" + "1".repeat(15));
check("step 32: every second read misses", pattern(8, 32, 1) === "R1R1R1R1");
check("step 64: every read misses", pattern(4, 64, 1) === "RRRR");
check("step 128: every read misses", pattern(4, 128, 1) === "RRRR");
check("step 4, 16 reads twice: the second pass is all L1", pattern(16, 4, 2) === "R" + "1".repeat(31));
check("step 64, 4 reads twice: the second pass comes from L2", pattern(4, 64, 2) === "RRRR2222");
check("step 64, 8 reads twice: the second pass comes from L3", pattern(8, 64, 2) === "R".repeat(8) + "3".repeat(8));
check("step 64, 9 reads twice: one line past L3, every read back to RAM", pattern(9, 64, 2) === "R".repeat(18));
check("step 64, 9 reads twice, large caches: from L3", pattern(9, 64, 2, "large") === "R".repeat(9) + "3".repeat(9));
check("the starting address is 0x100", START === 256);

/* Many reads: exact proportions, every read kept, and the defaults' sentence */
let s = 1;
const random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
for (let h1 = 50; h1 <= 100; h1++) for (let h2 = 0; h2 <= 100; h2 += 5) for (let h3 = 0; h3 <= 100; h3 += 5) {
  const c = counts(h1, h2, h3), reads = manyReads(h1, h2, h3, random);
  const tag = `${h1}/${h2}/${h3}`;
  check(`${tag}: 100 reads`, c.reduce((a, b) => a + b, 0) === 100 && reads.length === 100);
  check(`${tag}: none negative`, c.every((x) => x >= 0));
  check(`${tag}: L1 serves h1 of 100`, c[0] === h1);
  check(`${tag}: the shuffle keeps the counts`, [0, 1, 2, 3].every((lv) => reads.filter((x) => x === lv).length === c[lv]));
}
const d = counts(95, 50, 50), total = d.reduce((t, n, lv) => t + n * costTo(lv), 0), missT = total - d[0] * costTo(0);
check("defaults: 95, 3, 1, 1", d.join() === "95,3,1,1");
check("defaults: 224 ns, of which the 5 misses take 129", total === 224 && missT === 129);
check("defaults: the misses take 58% of the time", Math.round((100 * missT) / total) === 58);
check("defaults: 2.2 ns a read on average", (total / 100).toFixed(1) === "2.2");

console.log(`hierarchy: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
