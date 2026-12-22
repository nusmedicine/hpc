/* The scheduler behind "Instruction Pipelining: Overlap and Hazards". Pure: a
   program and a CPU in, the cycle each instruction spends in each stage out.
   Asserted by widgets/_lab/pipelining-verify.mjs.

   Three stages, Fetch, Decode, Execute, one clock cycle each. The CPU is two
   independent settings, which is the point of the 2x2 race: pipelined or not
   (overlap in TIME) and one or two of every stage (copies in SPACE).
     none   not pipelined, one at a time: start only when the last has finished
     wide   not pipelined, two at once: a pair starts together and the next
            pair waits until both have finished. A thought experiment, not a
            common real design; it isolates what width alone buys (call 10)
     pipe   pipelined: one instruction in each stage each cycle, in order
     super  pipelined, two at once (2-way superscalar): two in each stage

   Hazards, the rules the figure states (calls 4 and 5):
     data     an instruction reads its operands at Decode, and a result is
              ready the cycle after the Execute that makes it. A reader whose
              operand is not ready waits in Fetch, holding the stage, so
              everything behind it waits too (the pipeline is in order). No
              forwarding: with it, a three-stage pipeline never stalls here.
     control  the instruction after a branch cannot be fetched until the
              branch has executed, because until then nobody knows which
              instruction comes next. Guessing is branch prediction, which
              this widget leaves out.
   A CPU that is not pipelined has neither problem in time, since nothing
   starts before the last has finished; two at once it still cannot pair an
   instruction with the one it depends on, or with a branch. */

export const STAGES = ["F", "D", "E"];
export const STAGE_NAMES = { F: "Fetch", D: "Decode", E: "Execute" };
export const MODES = {
  none: { label: "Not pipelined, one at a time", width: 1, pipelined: false },
  wide: { label: "Not pipelined, two at once", width: 2, pipelined: false },
  pipe: { label: "Pipelined, one at a time", width: 1, pipelined: true },
  super: { label: "Pipelined, two at once", width: 2, pipelined: true },
};
export const modeOf = (pipelined, width) =>
  (pipelined ? (width === 2 ? "super" : "pipe") : width === 2 ? "wide" : "none");

/* The overlap page's instructions: register to register, none needing another. */
const OVERLAP = ["ADD R1, R2", "SUB R3, R4", "MUL R5, R6", "DIV R7, R8", "AND R9, R10", "OR R11, R12", "XOR R13, R14", "NOR R15, R16"];
export const MAX_N = OVERLAP.length;
export const overlapProgram = (n) => OVERLAP.slice(0, n).map((text) => ({ text, reads: [], writes: null }));

/* The hazards page. Each statement is one instruction; `reads` and `writes`
   name variables, which is all the data rule needs. */
export const HAZARD_PROGRAMS = {
  free: {
    label: "No dependencies",
    prog: [
      { text: "a = 5", reads: [], writes: "a" },
      { text: "b = 6", reads: [], writes: "b" },
      { text: "c = 7", reads: [], writes: "c" },
      { text: "e = 9", reads: [], writes: "e" },
    ],
  },
  chain: {
    label: "Each needs the last",
    prog: [
      { text: "a = 5", reads: [], writes: "a" },
      { text: "b = a + 1", reads: ["a"], writes: "b" },
      { text: "c = b * 2", reads: ["b"], writes: "c" },
      { text: "e = 9", reads: [], writes: "e" },
    ],
  },
  branch: {
    label: "A branch",
    prog: [
      { text: "s = 0", reads: [], writes: "s" },
      { text: "if (x > y)", reads: [], writes: null, branch: true },
      { text: "z = x - y", reads: [], writes: "z" },
      { text: "t = 1", reads: [], writes: "t" },
    ],
  },
};

/**
 * The cycle (from 1) each instruction is fetched, decoded and executed.
 * `wait` is the cycles it sat in Fetch past its first (pipelined only).
 * `waitsFor` names what held it back, for the figure to say: a variable, "the
 * branch", or "the one before" when it queued behind someone else's stall.
 */
export function schedule(prog, mode) {
  const { width: w, pipelined } = MODES[mode], out = [];
  const count = (pred) => out.filter(pred).length;
  prog.forEach((ins, i) => {
    const prev = out[i - 1];
    if (!pipelined) {
      /* join the pair already started if there is room, it holds nothing this
         one reads and no branch; otherwise start when it has finished */
      const group = prev ? out.filter((o) => o.F === prev.F) : [];
      const maker = group.find((o) => ins.reads.includes(o.writes));
      const branch = group.find((o) => o.branch);
      const room = group.length > 0 && group.length < w;
      const join = room && !maker && !branch;
      const F = join ? prev.F : prev ? prev.E + 1 : 1;
      /* only worth saying where there was room it could not use */
      const waitsFor = room && !join ? (maker ? maker.writes : "the branch") : null;
      out.push({ ...ins, F, D: F + 1, E: F + 2, wait: 0, waitsFor });
      return;
    }
    /* fetch: in order, at most w a cycle, and only into a free Fetch slot (an
       instruction holds Fetch from its fetch until the cycle before its decode) */
    let F = prev ? prev.F : 1, waitsFor = null;
    const branch = out.findLast((o) => o.branch);
    if (branch && F < branch.E + 1) { F = branch.E + 1; waitsFor = "the branch"; }
    while (count((o) => o.F <= F && F <= o.D - 1) >= w || count((o) => o.F === F) >= w) F += 1;
    /* decode: after fetch, in order, operands ready, at most w a cycle */
    let D = Math.max(F + 1, prev ? prev.D : 0), why = null;
    for (const v of ins.reads) {
      const maker = out.findLast((o) => o.writes === v);
      if (maker && D < maker.E + 1) { D = maker.E + 1; why = v; }
    }
    while (count((o) => o.D === D) >= w) D += 1;
    let E = Math.max(D + 1, prev ? prev.E : 0);
    while (count((o) => o.E === E) >= w) E += 1;
    const wait = D - F - 1;
    if (wait > 0) waitsFor = why ?? "the one before";
    out.push({ ...ins, F, D, E, wait, waitsFor });
  });
  return out;
}

/** Where each instruction is at cycle c: queued, F, wait (still in Fetch), D, E or done. */
export function at(sched, c) {
  return sched.map((s) => (c < s.F ? "queued" : c < s.D ? (c === s.F ? "F" : "wait") : c === s.D ? "D" : c === s.E ? "E" : "done"));
}

export const total = (sched) => Math.max(0, ...sched.map((s) => s.E));

/** Every CPU's schedule for one program. */
export const allSchedules = (prog) => Object.fromEntries(Object.keys(MODES).map((m) => [m, schedule(prog, m)]));

/**
 * What the figure says is holding things up at cycle c, or null.
 * Pipelined: an instruction waiting in Fetch, or fetching held behind a branch.
 * Not pipelined, two at once: the next instruction starting alone because it
 * could not pair with the one before.
 */
export function holdAt(sched, c, mode) {
  if (c <= 0) return null;
  const now = at(sched, c);
  if (MODES[mode].pipelined) {
    const k = now.indexOf("wait");
    if (k >= 0) return `${sched[k].text} waits for ${sched[k].waitsFor}`;
    const next = sched.find((s, i) => now[i] === "queued");
    if (next && next.waitsFor === "the branch" && sched.some((s) => s.branch && s.F <= c && c <= s.E)) return "waiting for the branch";
    return null;
  }
  const i = now.indexOf("queued"), s = sched[i];
  if (i > 0 && s.waitsFor && now[i - 1] !== "queued" && now[i - 1] !== "done") return `${s.text} waits for ${s.waitsFor}`;
  return null;
}

/** Cycles the program's hazards cost: against as many instructions with none, on the same CPU. */
export const lostCycles = (sched, mode) => total(sched) - total(schedule(overlapProgram(sched.length), mode));
