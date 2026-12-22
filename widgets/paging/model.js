/* The machine widget 11 runs. Pure: no DOM, no clock, and its one source of
   randomness is the `next` it is handed. Asserted by
   widgets/_lab/paging-verify.mjs.

   Translation (calls 2 and 3): two processes, A and B, each with four pages
   of 4 KB, so their virtual addresses run 0x0000–0x3FFF, and a physical
   memory of eight 4 KB frames. Each process's page table sends its page p to
   the frame TABLE[process][p]. The two tables share no frame, which is what
   keeps the processes apart. */

import { DRIVES as ALL_DRIVES } from "../bound/model.js";

export const PAGE = 4096;
export const PAGES = 4;
export const FRAMES = 8;
export const SPACE = PAGES * PAGE;
export const PROCS = ["A", "B"];
export const TABLE = { A: [5, 3, 1, 7], B: [2, 6, 0, 4] };

/** A virtual address in one process: its page, offset, frame and physical address. */
export function translate(proc, addr) {
  const page = Math.floor(addr / PAGE), off = addr % PAGE, frame = TABLE[proc][page];
  return { page, off, frame, phys: frame * PAGE + off };
}

/* Swapping (calls 5–7): a machine with 16 GB of RAM running copies of a
   program, each needing some memory. Accesses go to random places in all the
   memory in use, so the share of them that find their page on the drive is
   1 − RAM ÷ memory needed. An access found in RAM takes 100 ns; a page fault
   adds one 4 KB read from the drive, the drives of widget 8. */

export const RAM_GB = 16;
export const MEM_S = 100e-9;
export const PAGE_MB = 4 / 1024;
export const DRIVES = Object.fromEntries(ALL_DRIVES.filter((d) => d.key !== "ram").map((d) => [d.key, d]));
export const COPIES = [1, 2, 4, 8];
export const EACH_GB = [1, 2, 3, 4, 6];

/** Seconds a page fault adds: the drive's wait, then 4 KB at its speed. */
export const faultTime = (key) => DRIVES[key].lat + PAGE_MB / DRIVES[key].bw;
/** The share of random accesses whose page is on the drive. */
export const faultShare = (needGb) => Math.max(0, 1 - RAM_GB / needGb);
/** The average time of a memory access, in seconds. */
export const access = (needGb, key) => MEM_S + faultShare(needGb) * faultTime(key);

/* The stream the Swapping page plays (call 9): memory in blocks of 1 GB, RAM
   holding 16 of them. RAM starts with a random 16 of the blocks and the drive
   holds the rest. Each access goes to a random block; a block on the drive is
   read in and a random block in RAM goes out to take its place on the drive.
   With random accesses every replacement policy does equally well, so random
   replacement stands for them all. */

export const ACCESSES = 40;

export function stream(copies, eachGb, next) {
  const need = copies * eachGb, order = Array.from({ length: need }, (_, i) => i);
  for (let i = need - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const ram = order.slice(0, Math.min(RAM_GB, need)), swap = order.slice(RAM_GB);
  const start = { ram: [...ram], swap: [...swap] }, seq = [];
  for (let k = 0; k < ACCESSES; k++) {
    const b = Math.floor(next() * need);
    if (ram.includes(b)) { seq.push({ b, hit: true, ram: [...ram], swap: [...swap] }); continue; }
    const slot = Math.floor(next() * ram.length), si = swap.indexOf(b), ev = ram[slot];
    const before = { ram: [...ram], swap: [...swap] };
    ram[slot] = b; swap[si] = ev;
    seq.push({ b, hit: false, ev, slot, si, before, ram: [...ram], swap: [...swap] });
  }
  return { need, start, seq };
}

/** Which copy of the program a block belongs to, counted from 1. */
export const ownerOf = (b, eachGb) => Math.floor(b / eachGb) + 1;
