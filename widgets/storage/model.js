/* The arithmetic widget 9 runs. Pure: a drive, a block size and an order in,
   the time to read 1 GB split into waiting and moving out. Asserted by
   widgets/_lab/storage-verify.mjs.

   The drives are widget 8's (call 2), imported so the two cannot disagree.
   The model (call 1): every read waits for the drive's latency and makes a
   system call (about 2 µs on any drive) before its data moves at the drive's
   speed. Read sequentially, the drive waits once and then streams, so only the
   system calls repeat. Moving the data always takes size ÷ speed. */
import { DRIVES } from "../bound/model.js";

export { DRIVES };
export const SYSCALL = 2e-6;   // seconds a read spends in the system call
export const TOTAL_MB = 1024;  // 1 GB, the notebook's dd size (call 3)

/** Block sizes offered (call 4), in MB, with how they are written. */
export const BLOCKS = [
  { mb: 4 / 1024, label: "4 KB" },
  { mb: 64 / 1024, label: "64 KB" },
  { mb: 1, label: "1 MB" },
  { mb: 16, label: "16 MB" },
  { mb: 256, label: "256 MB" },
  { mb: 1024, label: "1 GB" },
];

/**
 * Reading TOTAL_MB from drive `d` in blocks of `mb` MB, at random or sequentially:
 * n reads, `wait` and `move` seconds, `t` their sum, the speed achieved in
 * MB/s and the reads made each second (IOPS).
 */
export function cost(d, mb, random) {
  const n = Math.ceil(TOTAL_MB / mb), move = TOTAL_MB / d.bw;
  const wait = random ? n * (d.lat + SYSCALL) : d.lat + n * SYSCALL;
  const t = wait + move;
  return { n, wait, move, t, mbps: TOTAL_MB / t, iops: n / t };
}

/** The block size, in MB, at which a random read waits as long as it moves data. */
export const bend = (d) => (d.lat + SYSCALL) * d.bw;
