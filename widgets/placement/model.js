/* placement — the model widget 12 runs: one thread doing SLICES time slices of
 * work on a machine of two sockets, each with PER cores and its own memory.
 * Pure and DOM-free, so widgets/_lab/placement-verify.mjs can assert it.
 *
 * The thread starts on core 0 (free), the first core of its socket, or its
 * core. Its data is in the memory of the socket where it starts (first touch),
 * unless another thread on socket 0 loaded it. Before each slice after the
 * first, other work may want the thread's core: a free thread moves to any
 * other core, one pinned to a socket to another core of that socket, and one
 * pinned to a core waits a slice. A slice takes COMPUTE + MEMORY, the memory
 * part REMOTE_X times as long when the data is in the other socket, plus a
 * cache refill after a move. With pages following the thread, the OS moves the
 * data on the slice after AWAY slices on the other socket, at a one-off cost.
 *
 * The costs are typical, not measured (catalogue § Slot 12, call 3): remote
 * memory about 145 ns against 90 ns on a two-socket server.
 */

export const SLICES = 20, PER = 4, CORES = 2 * PER;
export const COMPUTE = 0.5, MEMORY = 0.5, REMOTE_X = 1.6;
export const REFILL = { near: 0.03, far: 0.08 };
export const MOVE_PAGES = 0.1, AWAY = 4;
export const LOAD = { none: 0, some: 0.25, heavy: 0.5 };
export const IDEAL = SLICES * (COMPUTE + MEMORY);

/* placement is one value: "free", "s0"/"s1" (a socket) or "c0".."c7" (a core) */
export const PINS = ["free", "s0", "s1", ...Array.from({ length: CORES }, (_, c) => `c${c}`)];
export const sock = (c) => Math.floor(c / PER);
export const pinKind = (pin) => (pin === "free" ? "free" : pin[0] === "s" ? "socket" : "core");
export const pinIdx = (pin) => Number(pin.slice(1));
export const allowedCore = (pin, c) => pin === "free" || (pin[0] === "s" ? sock(c) === pinIdx(pin) : c === pinIdx(pin));
export const startCore = (pin) => (pin === "free" ? 0 : pin[0] === "s" ? pinIdx(pin) * PER : pinIdx(pin));

/* rng: () => uniform [0, 1). Every random draw comes from it, in a fixed order. */
export function simulate({ pin, load, follow, data }, rng) {
  const p = LOAD[load] ?? 0, seq = [], start = startCore(pin);
  let core = start, node = data === "other" ? 0 : sock(start), t = 0, away = 0;
  const node0 = node;
  for (let i = 0; i < SLICES; i++) {
    let move = "";
    if (i && rng() < p) {
      if (pinKind(pin) === "core") { seq.push({ k: "wait", s: t, e: t + 1, core, node }); t += 1; }
      else {
        const opts = Array.from({ length: CORES }, (_, c) => c).filter((c) => c !== core && allowedCore(pin, c));
        const nc = opts[Math.floor(rng() * opts.length)];
        move = sock(nc) === sock(core) ? "near" : "far";
        core = nc;
      }
    }
    let moved = false;
    const from = node;
    if (follow === "on" && sock(core) !== node) {
      away += 1;
      if (away > AWAY) { node = sock(core); away = 0; moved = true; }
    } else away = 0;
    const remote = sock(core) !== node;
    const d = sliceTime(remote, move, moved);
    seq.push({ k: "run", i, s: t, e: t + d, core, remote, move, moved, from, node });
    t += d;
  }
  return { seq, T: t, ideal: IDEAL, start, node0 };
}

export function sliceTime(remote, move, moved) {
  return COMPUTE + MEMORY * (remote ? REMOTE_X : 1) + (move ? REFILL[move] : 0) + (moved ? MOVE_PAGES : 0);
}

/* what the finished run says */
export function summary(S) {
  const runs = S.seq.filter((g) => g.k === "run");
  return {
    late: S.T / S.ideal - 1,
    near: runs.filter((g) => g.move === "near").length,
    far: runs.filter((g) => g.move === "far").length,
    waits: S.seq.length - runs.length,
    remote: runs.filter((g) => g.remote).length,
    pageMoves: runs.filter((g) => g.moved).length,
  };
}
