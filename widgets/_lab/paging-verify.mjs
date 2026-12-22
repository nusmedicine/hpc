#!/usr/bin/env node
/* The machine widget 11 runs, asserted with no browser. Translation: every
   address of both processes keeps its offset, takes its frame from its own
   table, and lands inside physical memory, and A and B never reach the same
   frame. Swapping: the fault share and the average access are what the
   formula says for every setting, and rise with memory needed; the numbers
   the teaching note quotes. The access stream, for every setting and seed:
   RAM never holds more than 16 blocks, every block is in exactly one place,
   a fault swaps exactly two blocks, a hit changes nothing, and nothing
   faults when everything fits. Run by `npm test` (scripts/verify.mjs). */
import { PAGE, PAGES, FRAMES, SPACE, PROCS, TABLE, translate, RAM_GB, MEM_S, DRIVES, COPIES, EACH_GB,
  faultTime, faultShare, access, ACCESSES, stream, ownerOf } from "../paging/model.js";
import { makeRng } from "../core/rng.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

/* translation */
check("four pages of 4 KB: addresses 0x0000–0x3FFF", PAGE === 4096 && PAGES === 4 && SPACE === 0x4000);
for (const P of PROCS) check(`${P}'s table has a frame for every page`, TABLE[P].length === PAGES && TABLE[P].every((f) => Number.isInteger(f) && f >= 0 && f < FRAMES));
check("A and B share no frame", TABLE.A.every((f) => !TABLE.B.includes(f)));
check("every frame belongs to one process", new Set([...TABLE.A, ...TABLE.B]).size === FRAMES);
for (let a = 0; a < SPACE; a++) {
  const A = translate("A", a), B = translate("B", a);
  for (const [P, t] of [["A", A], ["B", B]]) {
    if (t.off !== a % PAGE || t.page !== a >> 12) check(`${P} ${a}: page and offset split`, false);
    if (t.frame !== TABLE[P][t.page]) check(`${P} ${a}: frame from its own table`, false);
    if (t.phys !== t.frame * PAGE + t.off || t.phys < 0 || t.phys >= FRAMES * PAGE) check(`${P} ${a}: physical address`, false);
    if ((t.phys & 0xfff) !== (a & 0xfff)) check(`${P} ${a}: last three hex digits kept`, false);
  }
  if (A.phys === B.phys || A.frame === B.frame) check(`${a}: A and B reach the same frame`, false);
  checks += 1;
}
const t0 = translate("A", 0x2a3c), t1 = translate("B", 0x2a3c);
check("0x2A3C: A → frame 1, 0x1A3C; B → frame 0, 0x0A3C", t0.frame === 1 && t0.phys === 0x1a3c && t1.frame === 0 && t1.phys === 0x0a3c);

/* swapping */
check("16 GB of RAM, 100 ns", RAM_GB === 16 && MEM_S === 100e-9);
check("the drives are widget 8's", DRIVES.ssd.bw === 2000 && DRIVES.ssd.lat === 1e-4 && DRIVES.hdd.bw === 150 && DRIVES.hdd.lat === 8e-3 && !DRIVES.ram);
for (const key of Object.keys(DRIVES)) {
  check(`${key}: a fault is the wait plus 4 KB`, near(faultTime(key), DRIVES[key].lat + 4 / 1024 / DRIVES[key].bw));
  let prev = 0;
  for (let g = 0.5; g <= 48; g += 0.5) {
    const p = faultShare(g), t = access(g, key);
    check(`${key} ${g} GB: share`, g <= RAM_GB ? p === 0 : near(p, 1 - RAM_GB / g));
    check(`${key} ${g} GB: access`, near(t, MEM_S + p * faultTime(key)) && t >= prev - 1e-15);
    prev = t;
  }
}
const ratio = (g, k) => access(g, k) / MEM_S;
check("17 GB on an SSD: 61× RAM", Math.round(ratio(17, "ssd")) === 61);
check("24 GB on an SSD: 341× RAM, 34.1 µs", Math.round(ratio(24, "ssd")) === 341 && (access(24, "ssd") * 1e6).toFixed(1) === "34.1");
check("24 GB on a hard disk: 2.7 ms", (access(24, "hdd") * 1e3).toFixed(1) === "2.7");
check("24 GB: a third of accesses fault", near(faultShare(24), 1 / 3));

/* the stream */
const sorted = (xs) => [...xs].sort((a, b) => a - b).join(",");
for (const n of COPIES) for (const each of EACH_GB) for (let seed = 1; seed <= 10; seed++) {
  const need = n * each, S = stream(n, each, makeRng(seed).next), tag = `${n}×${each} GB seed ${seed}`, all = Array.from({ length: need }, (_, i) => i).join(",");
  check(`${tag}: ${ACCESSES} accesses`, S.seq.length === ACCESSES && S.need === need);
  check(`${tag}: start holds every block once, RAM full`, sorted([...S.start.ram, ...S.start.swap]) === all && S.start.ram.length === Math.min(RAM_GB, need));
  let ram = S.start.ram, swap = S.start.swap;
  S.seq.forEach((g, k) => {
    const at = `${tag} access ${k + 1}`;
    check(`${at}: block in range`, g.b >= 0 && g.b < need);
    check(`${at}: RAM never over 16`, g.ram.length === ram.length && g.ram.length <= RAM_GB);
    check(`${at}: every block in exactly one place`, sorted([...g.ram, ...g.swap]) === all);
    if (g.hit) {
      check(`${at}: a hit finds its block in RAM and changes nothing`, ram.includes(g.b) && g.ram.join() === ram.join() && g.swap.join() === swap.join());
    } else {
      check(`${at}: a fault's block was on the drive`, swap.includes(g.b) && !ram.includes(g.b) && g.before.ram.join() === ram.join());
      check(`${at}: the block comes in where the evicted one was`, g.ram[g.slot] === g.b && g.swap[g.si] === g.ev && ram[g.slot] === g.ev && swap[g.si] === g.b);
      const dr = g.ram.filter((b, i) => b !== ram[i]).length, ds = g.swap.filter((b, i) => b !== swap[i]).length;
      check(`${at}: a fault swaps exactly two blocks`, dr === 1 && ds === 1);
    }
    ram = g.ram; swap = g.swap;
  });
  if (need <= RAM_GB) check(`${tag}: nothing faults when it fits`, S.seq.every((g) => g.hit));
}
check("blocks are labelled by their copy", ownerOf(0, 6) === 1 && ownerOf(5, 6) === 1 && ownerOf(6, 6) === 2 && ownerOf(23, 6) === 4);
/* the default seed tells the story the teaching note tells */
const faults = (n, e) => stream(n, e, makeRng(3).next).seq.filter((g) => !g.hit).length;
check("seed 3, 4 × 6 GB: 13 of 40 fault, a third", faults(4, 6) === 13);
check("seed 3, 8 × 6 GB: 26 of 40 fault, two thirds", faults(8, 6) === 26);

console.log(`paging: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
