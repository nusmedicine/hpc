/* The machine widget 8 runs, and the drives widget 9 shares. Pure: a drive,
   the CPU time a chunk needs and whether reads run ahead in, every chunk's
   read and compute out. Asserted by widgets/_lab/bound-verify.mjs.

   The drives (call 2): a hard disk, an NVMe SSD, and RAM as a program reading
   a file from /dev/shm sees it, not the memory bus's peak. `bw` in MB/s, `lat`
   the wait before a read's data starts to move, in seconds. One table, so the
   two widgets that read from these drives cannot disagree. */

export const DRIVES = [
  { key: "hdd", name: "Hard disk", bw: 150, lat: 8e-3 },
  { key: "ssd", name: "SSD", bw: 2000, lat: 1e-4 },
  { key: "ram", name: "RAM (/dev/shm)", bw: 10000, lat: 1e-7 },
];

/** "150 MB/s", "2 GB/s" */
export const rate = (mbps) => (mbps >= 1000 ? `${+(mbps / 1000).toPrecision(3)} GB/s` : `${+mbps.toPrecision(3)} MB/s`);
/** "8 ms", "0.1 ms", "0.1 µs" */
export const delay = (s) => (s >= 1e-4 ? `${+(s * 1e3).toPrecision(3)} ms` : `${+(s * 1e6).toPrecision(3)} µs`);

/* The file (call 3): 1 GB in eight chunks of 128 MB. */
export const CHUNKS = 8;
export const CHUNK_MB = 128;

/** Seconds to read one chunk: the wait, then the data at the drive's speed. */
export const readTime = (d) => d.lat + CHUNK_MB / d.bw;

/* CPU seconds a chunk needs (call 4): from far below a hard disk's 0.86 s
   read to far above it. */
export const WORK = [0.01, 0.1, 0.5, 2, 10];

/**
 * When each chunk is read and worked on: { rs, re, cs, ce }, read start and
 * end, compute start and end, in seconds. Without read ahead the two take
 * turns. With it (call 5) the drive may start chunk i+1 as soon as the CPU
 * has started on chunk i: one chunk ahead, the buffer a program reading in
 * the background keeps.
 */
export function schedule(d, work, ahead) {
  const r = readTime(d), out = [];
  let driveFree = 0, cpuFree = 0;
  for (let i = 0; i < CHUNKS; i++) {
    const rs = ahead ? Math.max(driveFree, i ? out[i - 1].cs : 0) : cpuFree;
    const re = rs + r, cs = Math.max(re, cpuFree), ce = cs + work;
    out.push({ rs, re, cs, ce });
    driveFree = re; cpuFree = ce;
  }
  return out;
}

/** The three runs: each drive's schedule, its total time and the CPU's busy share. */
export function runs(work, ahead) {
  return DRIVES.map((d) => {
    const s = schedule(d, work, ahead), T = s.at(-1).ce;
    return { d, s, T, busy: (CHUNKS * work) / T };
  });
}

/** CPU seconds worked by time t. */
export const busyBy = (s, t) => s.reduce((a, c) => a + Math.max(0, Math.min(c.ce, t) - c.cs), 0);
