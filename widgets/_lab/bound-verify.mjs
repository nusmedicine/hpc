#!/usr/bin/env node
/* The machine widget 8 runs, asserted with no browser. For every drive, work
   setting and read-ahead setting: each chunk is read before it is worked on,
   the drive reads one chunk at a time, the CPU works on one at a time, read
   ahead never runs more than one chunk ahead, and without it the drive and
   CPU never work at once. The totals against their closed forms, 8(r + c)
   without read ahead and r + c + 7·max(r, c) with it. Then the numbers the
   widget's teaching note quotes. Run by `npm test` (scripts/verify.mjs). */
import { DRIVES, CHUNKS, CHUNK_MB, readTime, WORK, schedule, runs, busyBy, rate, delay } from "../bound/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const near = (a, b) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));

check("the file is 1 GB", CHUNKS * CHUNK_MB === 1024);
check("a chunk takes 0.86 s from the hard disk", readTime(DRIVES[0]).toFixed(2) === "0.86");
check("each drive faster than the one before", DRIVES.every((d, i) => !i || (d.bw > DRIVES[i - 1].bw && d.lat < DRIVES[i - 1].lat)));
check("rates print plainly", rate(150) === "150 MB/s" && rate(2000) === "2 GB/s" && rate(10000) === "10 GB/s");
check("delays print plainly", delay(8e-3) === "8 ms" && delay(1e-4) === "0.1 ms" && delay(1e-7) === "0.1 µs");

for (const d of DRIVES) for (const work of WORK) for (const ahead of [false, true]) {
  const tag = `${d.key} work=${work} ahead=${ahead}`, s = schedule(d, work, ahead), r = readTime(d);
  check(`${tag}: ${CHUNKS} chunks`, s.length === CHUNKS);
  s.forEach((c, i) => {
    check(`${tag} ${i}: a read lasts the read time`, near(c.re - c.rs, r));
    check(`${tag} ${i}: the work lasts the work`, near(c.ce - c.cs, work));
    check(`${tag} ${i}: worked on only once read`, c.cs >= c.re - 1e-12);
    if (i) {
      check(`${tag} ${i}: the drive reads one chunk at a time`, c.rs >= s[i - 1].re - 1e-12);
      check(`${tag} ${i}: the CPU works on one chunk at a time`, c.cs >= s[i - 1].ce - 1e-12);
      if (ahead) check(`${tag} ${i}: at most one chunk ahead`, c.rs >= s[i - 1].cs - 1e-12);
      else check(`${tag} ${i}: without read ahead, the next read waits for the work`, near(c.rs, s[i - 1].ce));
    }
  });
  const T = s.at(-1).ce;
  check(`${tag}: total against its closed form`, near(T, ahead ? r + work + (CHUNKS - 1) * Math.max(r, work) : CHUNKS * (r + work)));
  check(`${tag}: the CPU worked the whole work by the end`, near(busyBy(s, T), CHUNKS * work));
  check(`${tag}: busy share never over 1`, (CHUNKS * work) / T <= 1 + 1e-12);
}
for (const work of WORK) for (const ahead of [false, true]) {
  const R = runs(work, ahead);
  check(`work=${work} ahead=${ahead}: a faster drive never takes longer`, R[0].T >= R[1].T && R[1].T >= R[2].T);
  check(`work=${work}: read ahead never takes longer`, ahead || runs(work, true).every((x, i) => x.T <= R[i].T + 1e-12));
}

/* the teaching note */
const x = (work, ahead) => { const R = runs(work, ahead); return { x: R[0].T / R[2].T, busy: R[0].busy, hdd: R[0].T, ram: R[2].T }; };
const a = x(0.1, false), b = x(2, false), c = x(2, true);
check("0.1 s: hard disk 7.7 s, RAM 0.90 s", a.hdd.toFixed(1) === "7.7" && a.ram.toFixed(2) === "0.90");
check("0.1 s: 8.5× faster from RAM", a.x.toFixed(1) === "8.5");
check("0.1 s: the CPU waits 90% of the hard disk run: I/O-bound", Math.round(100 * (1 - a.busy)) === 90);
check("2 s: 1.4× faster, the CPU busy 70%: compute-bound", b.x.toFixed(1) === "1.4" && Math.round(100 * b.busy) === 70);
check("2 s with read ahead: within 5%", c.x < 1.06);

console.log(`bound: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
