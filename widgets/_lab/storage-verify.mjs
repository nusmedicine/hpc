#!/usr/bin/env node
/* The arithmetic widget 9 runs, asserted with no browser. For every drive,
   block size and order, and on a fine sweep of block sizes for the chart:
   the parts add up, waiting and moving are what the model says, a random
   read is never faster than a sequential one, bigger blocks are never slower,
   no drive beats its rated speed, and one block of the whole file is the
   same either way. At each drive's bend a random read waits exactly as long
   as it moves. Then the numbers the teaching note quotes, which are also the
   notebook table's IOPS. Run by `npm test` (scripts/verify.mjs). */
import { DRIVES, SYSCALL, TOTAL_MB, BLOCKS, cost, bend } from "../storage/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

check("1 GB", TOTAL_MB === 1024);
check("blocks run 4 KB to 1 GB, rising", BLOCKS[0].mb * 1024 === 4 && BLOCKS.at(-1).mb === TOTAL_MB && BLOCKS.every((b, i) => !i || b.mb > BLOCKS[i - 1].mb));

const sweep = Array.from({ length: 241 }, (_, i) => BLOCKS[0].mb * (TOTAL_MB / BLOCKS[0].mb) ** (i / 240));
for (const d of DRIVES) {
  let prev = { true: 0, false: 0 };
  for (const mb of [...BLOCKS.map((b) => b.mb), ...sweep].sort((a, b) => a - b)) for (const random of [true, false]) {
    const tag = `${d.key} ${mb.toPrecision(4)} MB ${random ? "random" : "sequential"}`, c = cost(d, mb, random);
    check(`${tag}: reads cover the file`, c.n === Math.ceil(TOTAL_MB / mb) && c.n * mb >= TOTAL_MB - 1e-9);
    check(`${tag}: moving is size ÷ speed`, near(c.move, TOTAL_MB / d.bw));
    check(`${tag}: waiting as the model says`, near(c.wait, random ? c.n * (d.lat + SYSCALL) : d.lat + c.n * SYSCALL));
    check(`${tag}: the parts add up`, near(c.t, c.wait + c.move));
    check(`${tag}: speed and IOPS from the time`, near(c.mbps * c.t, TOTAL_MB) && near(c.iops * c.t, c.n));
    check(`${tag}: never beats the rated speed`, c.mbps <= d.bw + 1e-9);
    check(`${tag}: a bigger block is never slower`, c.mbps >= prev[random] - 1e-9);
    prev[random] = c.mbps;
    if (random) check(`${tag}: random never faster than sequential`, c.mbps <= cost(d, mb, false).mbps + 1e-9);
  }
  check(`${d.key}: one 1 GB block is the same sequential or random`, near(cost(d, TOTAL_MB, true).t, cost(d, TOTAL_MB, false).t));
  const k = bend(d), n = TOTAL_MB / k;
  check(`${d.key}: at the bend waiting equals moving`, near(n * (d.lat + SYSCALL), TOTAL_MB / d.bw));
}

/* the teaching note, and the notebook table's IOPS */
const [hdd, ssd] = DRIVES, kb4 = BLOCKS[0].mb;
const h4 = cost(hdd, kb4, true), s4 = cost(ssd, kb4, true);
check("hard disk, random 4 KB: 0.49 MB/s", h4.mbps.toFixed(2) === "0.49");
check("hard disk, random 4 KB: 125 reads a second (the table's 100–200)", Math.round(h4.iops) === 125);
check("hard disk, random 4 KB: 35 minutes, 99.7% of it waiting", (h4.t / 60).toFixed(0) === "35" && ((100 * h4.wait) / h4.t).toFixed(1) === "99.7");
check("hard disk, sequential 4 KB: 139 MB/s", Math.round(cost(hdd, kb4, false).mbps) === 139);
check("SSD, random 4 KB: 38 MB/s, about 10,000 reads a second", Math.round(s4.mbps) === 38 && Math.abs(s4.iops - 10000) < 500);
check("the hard disk bends at 1.2 MB", bend(hdd).toFixed(1) === "1.2");
check("the SSD bends at about 200 KB", Math.round((bend(ssd) * 1024) / 10) * 10 === 210);

console.log(`storage: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
