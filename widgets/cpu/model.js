/* cpu's model: a toy stored-program machine, and the choreography of
   each phase as data. Pure, no DOM; `_lab/cpu-verify.mjs` asserts it.

   Sixteen words of memory, shared by instructions and data. A word is 16 bits,
   shown as four hex digits; an instruction is four nibbles:

     op  a  b  c
     1   a  [addr]    LOAD  Ra, [addr]    memory → register (a second bus trip)
     2   a  [addr]    STORE Ra, [addr]    register → memory (a second bus trip)
     3   a  b  c      ADD   Ra, Rb, Rc    Ra = Rb + Rc
     4   a  b  c      SUB   Ra, Rb, Rc    Ra = Rb − Rc
     5   0  a  b      CMP   Ra, Rb        set the flags from Ra − Rb
     6   0  [addr]    JUMP  addr          PC = addr
     7   0  [addr]    JGE   addr          PC = addr if the last CMP was ≥
     0   0  0  0      HALT

   Registers R1–R3, as in the notebook's `ADD R1, R2, R3`. One clock cycle per
   phase (the notebook: "at least one clock cycle"); a LOAD or STORE spends its
   execute cycle on the bus. Real memory trips cost far more than a cycle, and
   that belongs to the caching lesson; here the trips are COUNTED, and the
   animation makes them the slow part. */

export const MEM = 16;
export const OPS = { 0: "HALT", 1: "LOAD", 2: "STORE", 3: "ADD", 4: "SUB", 5: "CMP", 6: "JUMP", 7: "JGE" };

const word = (op, a = 0, b = 0, c = 0) => (op << 12) | (a << 8) | (b << 4) | c;
const at = (op, a, addr) => (op << 12) | (a << 8) | addr;
export const hex4 = (v) => (v & 0xffff).toString(16).toUpperCase().padStart(4, "0");

/** What a word means if it is read as an instruction. */
export function decode(w) {
  const op = w >> 12, a = (w >> 8) & 15, b = (w >> 4) & 15, c = w & 15, addr = w & 255;
  switch (op) {
    case 0: return { op, text: "HALT" };
    case 1: return { op, a, addr, text: `LOAD R${a}, [${addr}]` };
    case 2: return { op, a, addr, text: `STORE R${a}, [${addr}]` };
    case 3: return { op, a, b, c, text: `ADD R${a}, R${b}, R${c}` };
    case 4: return { op, a, b, c, text: `SUB R${a}, R${b}, R${c}` };
    case 5: return { op, a: b, b: c, text: `CMP R${b}, R${c}` };
    case 6: return { op, addr, text: `JUMP ${addr}` };
    case 7: return { op, addr, text: `JGE ${addr}` };
    default: return { op, text: "not an instruction" };
  }
}

/* Each program: its memory as loaded, how many cells from 0 are code, a short
   name for each data cell (written in its memory cell), and its flow chart.

   The chart is what the figure shows of the program (call 9, review round 3:
   it replaced a line-by-line listing). Each node is a step in plain words
   over the addresses of the instructions that do it; a diamond is a test,
   which takes two instructions, a compare and a jump, and `yes` is the node
   its back-arrow returns to. The instruction lines under each box are derived
   from memory by `subOf`, never written twice. A no-break space ( )
   holds an expression together, so a narrow column wraps between
   expressions and never inside one ("total = 0" split as "total" / "= 0"). */
export const PROGRAMS = {
  add: {
    label: "Add two numbers",
    code: 5,
    names: { 10: "first", 11: "second", 12: "sum" },
    flow: [
      { shape: "oval", text: "start", cells: [] },
      { text: "get the first number", cells: [0] },
      { text: "get the second number", cells: [1] },
      { text: "add them", cells: [2] },
      { text: "put the sum in memory", cells: [3] },
      { shape: "oval", text: "stop", cells: [4] },
    ],
    memory: (() => {
      const m = Array(MEM).fill(0);
      m[0] = at(1, 2, 10);       // LOAD R2, [10]
      m[1] = at(1, 3, 11);       // LOAD R3, [11]
      m[2] = word(3, 1, 2, 3);   // ADD R1, R2, R3   the notebook's example
      m[3] = at(2, 1, 12);       // STORE R1, [12]
      m[4] = word(0);            // HALT
      m[10] = 7; m[11] = 5;      // the two numbers; the sum goes to 12
      return m;
    })(),
  },
  loop: {
    label: "A loop: 4 + 3 + 2 + 1",
    code: 9,
    names: { 12: "total", 13: "counter", 14: "one", 15: "zero" },
    flow: [
      { shape: "oval", text: "start", cells: [] },
      { text: "counter = 4, total = 0", cells: [0, 1, 2] },
      { text: "total = total + counter", cells: [3] },
      { text: "counter = counter − 1", cells: [4] },
      { shape: "diamond", text: "counter ≥ 1 ?", cells: [5, 6], yes: 2 },
      { text: "put the total in memory", cells: [7] },
      { shape: "oval", text: "stop", cells: [8] },
    ],
    memory: (() => {
      const m = Array(MEM).fill(0);
      m[0] = at(1, 1, 13);       // LOAD R1, [13]   counter = 4
      m[1] = at(1, 2, 14);       // LOAD R2, [14]   one = 1
      m[2] = at(1, 3, 15);       // LOAD R3, [15]   total = 0
      m[3] = word(3, 3, 3, 1);   // ADD R3, R3, R1  total += counter
      m[4] = word(4, 1, 1, 2);   // SUB R1, R1, R2  counter -= 1
      m[5] = word(5, 0, 1, 2);   // CMP R1, R2      counter against 1
      m[6] = at(7, 0, 3);        // JGE 3           again while counter ≥ 1
      m[7] = at(2, 3, 12);       // STORE R3, [12]  the total
      m[8] = word(0);            // HALT
      m[13] = 4; m[14] = 1; m[15] = 0;
      return m;
    })(),
  },
};

/** The instruction lines shown under a flow-chart node: one per instruction,
    or "LOAD × 3" for a run of one operation. */
export function subOf(node, memory) {
  const ds = node.cells.map((i) => decode(memory[i]));
  if (ds.length > 1 && ds.every((d) => d.op === ds[0].op)) return [`${OPS[ds[0].op]} × ${ds.length}`];
  return ds.map((d) => d.text);
}

/** Which node is lit for a snapshot (the instruction in progress; `start`
    before anything runs), and which branch of a test is being taken. */
export function flowLights(flow, s) {
  const node = s.phase === "start" ? 0 : flow.findIndex((n) => n.cells.includes(s.work));
  const branch = s.phase === "execute" && s.d?.op === 7 ? (s.jumped ? "yes" : "no") : null;
  return { node, branch };
}

/**
 * Run a program to HALT (or a step cap), recording one snapshot per phase.
 * Each snapshot is the state AFTER that phase, plus what moved during it.
 * `work` is the address of the instruction in progress: the program counter
 * has already moved past it by Decode, which is the thing to see.
 */
export function trace(memory, cap = 400) {
  const mem = memory.slice(), reg = [0, 0, 0, 0];
  let pc = 0, ir = null, flags = null, cycle = 0, trips = 0, fetches = 0, done = 0, work = null;
  const touched = Array(MEM).fill(null);     // "instruction" | "data" | "both"
  const mark = (i, kind) => { touched[i] = touched[i] && touched[i] !== kind ? "both" : kind; };
  const out = [];
  const snap = (phase, extra) => out.push({
    phase, pc, ir, work, d: ir === null ? null : decode(ir), reg: reg.slice(), flags, mem: mem.slice(),
    touched: touched.slice(), cycle, trips, fetches, done, bus: null, alu: null, jumped: false, halted: false, ...extra,
  });
  snap("start", {});
  for (let guard = 0; guard < cap; guard++) {
    /* fetch: the address goes out on the bus, the word comes back */
    work = pc;
    ir = mem[pc]; pc = (pc + 1) % MEM; cycle++; trips++; fetches++; mark(work, "instruction");
    snap("fetch", { bus: { addr: work, data: ir, dir: "in", what: "instruction" } });
    /* decode: the control unit reads the fields */
    const d = decode(ir); cycle++;
    snap("decode", {});
    /* execute */
    cycle++;
    let bus = null, alu = null, jumped = false;
    if (d.op === 1) { reg[d.a] = mem[d.addr]; trips++; mark(d.addr, "data"); bus = { addr: d.addr, data: mem[d.addr], dir: "in", what: "data" }; }
    else if (d.op === 2) { mem[d.addr] = reg[d.a]; trips++; mark(d.addr, "data"); bus = { addr: d.addr, data: reg[d.a], dir: "out", what: "data" }; }
    else if (d.op === 3) { alu = `${reg[d.b]} + ${reg[d.c]} = ${reg[d.b] + reg[d.c]}`; reg[d.a] = reg[d.b] + reg[d.c]; }
    else if (d.op === 4) { alu = `${reg[d.b]} − ${reg[d.c]} = ${reg[d.b] - reg[d.c]}`; reg[d.a] = reg[d.b] - reg[d.c]; }
    else if (d.op === 5) { const x = reg[d.a] - reg[d.b]; flags = x < 0 ? "less" : x === 0 ? "equal" : "greater"; alu = `${reg[d.a]} − ${reg[d.b]} = ${x}: ${flags}`; }
    else if (d.op === 6) { pc = d.addr; jumped = true; }
    else if (d.op === 7) {
      jumped = flags === "greater" || flags === "equal";
      if (jumped) pc = d.addr;
      alu = `${flags ?? "no compare yet"}, so ${jumped ? `jump to ${d.addr}` : "carry on"}`;
    }
    done++;
    snap("execute", { bus, alu, jumped, halted: d.op === 0 });
    if (d.op === 0) break;
  }
  return out;
}

/* --- choreography ----------------------------------------------------------

   What travels during the move from snapshot `p` to snapshot `s`, as data. A
   move is one or more tokens travelling together; `route` names where they
   go in words the drawing resolves to coordinates, so the model never holds a
   pixel. A field of the figure switches to its new value only when the move
   that `reveal`s it lands (verify asserts every changed field is revealed).

   `pace` is "bus" or "cpu": every bus trip takes the same time whatever the
   address, and longer than any move inside the CPU. Distance on screen does
   not set it, or address 15 would look slower than address 0 (call 7). */

export function moves(p, s) {
  const out = [];
  const tok = (label, kind, route) => ({ label, kind, route });
  if (s.phase === "fetch") {
    const a = s.bus.addr;
    out.push({ pace: "bus", lit: a, parts: [tok(String(a), "address", { bus: "address", box: "pc", cell: a, toward: "memory" })] });
    out.push({ pace: "bus", lit: a, reveal: ["ir", "touched"], parts: [tok(hex4(s.ir), "instruction", { bus: "data", box: "ir", cell: a, toward: "cpu" })] });
    out.push({ pace: "cpu", reveal: ["pc"], pulse: "pc", parts: [tok("+1", "address", { stay: "pc" })] });
  } else if (s.phase === "decode") {
    /* the four digits leave the IR together and land on what they mean */
    out.push({ pace: "decode", reveal: ["d"], parts: [...hex4(s.ir)].map((h, k) => tok(h, "instruction", { from: `digit${k}`, to: `means${k}` })) });
  } else if (s.phase === "execute") {
    const d = s.d;
    if (d.op === 1) {
      out.push({ pace: "bus", lit: d.addr, parts: [tok(String(d.addr), "address", { bus: "address", box: "ir", cell: d.addr, toward: "memory" })] });
      out.push({ pace: "bus", lit: d.addr, reveal: ["reg", "touched"], parts: [tok(hex4(s.mem[d.addr]), "data", { bus: "data", box: `reg${d.a}`, cell: d.addr, toward: "cpu" })] });
    } else if (d.op === 2) {
      out.push({ pace: "bus", lit: d.addr, parts: [tok(String(d.addr), "address", { bus: "address", box: "ir", cell: d.addr, toward: "memory" })] });
      out.push({ pace: "bus", lit: d.addr, reveal: ["mem", "touched"], parts: [tok(hex4(s.reg[d.a]), "data", { bus: "data", box: `reg${d.a}`, cell: d.addr, toward: "memory" })] });
    } else if (d.op === 3 || d.op === 4 || d.op === 5) {
      const ins = d.op === 5 ? [d.a, d.b] : [d.b, d.c];
      out.push({ pace: "cpu", reveal: ["alu"], parts: ins.map((r, k) => tok(String(p.reg[r]), "data", { from: `reg${r}`, to: `alu${k}` })) });
      if (d.op === 5) out.push({ pace: "cpu", reveal: ["flags"], parts: [tok(s.flags, "address", { from: "alu", to: "flags" })] });
      else out.push({ pace: "cpu", reveal: ["reg"], parts: [tok(String(s.reg[d.a]), "data", { from: "alu", to: `reg${d.a}` })] });
    } else if (d.op === 6 || d.op === 7) {
      if (d.op === 7) out.push({ pace: "cpu", reveal: ["alu"], parts: [tok(`${p.flags ?? "none"}?`, "address", { from: "flags", to: "alu" })] });
      if (s.jumped) out.push({ pace: "cpu", reveal: ["pc"], pulse: "pc", parts: [tok(String(d.addr), "address", { from: "ir", to: "pc" })] });
    }
  }
  return out;
}

/** The fields a move can reveal, and how each reads off a snapshot. */
export const FIELDS = {
  pc: (s) => s.pc,
  ir: (s) => s.ir,
  d: (s) => s.d?.text ?? null,
  reg: (s) => s.reg.join(","),
  mem: (s) => s.mem.join(","),
  touched: (s) => s.touched.join(","),
  flags: (s) => s.flags,
  alu: (s) => s.alu,
};

/** The phase sentence, for the snapshot a move ends on. */
export function sentence(s) {
  if (s.phase === "start") return "Press Next phase, or Run. The program counter starts at 0.";
  if (s.phase === "fetch") return `Fetch: the program counter sends ${s.bus.addr} out on the address bus, the word at address ${s.bus.addr} comes back on the data bus into the instruction register, and the program counter moves on to ${s.pc}.`;
  if (s.phase === "decode") return `Decode: the control unit reads ${hex4(s.ir)} as ${s.d.text}.`;
  if (s.halted) return "Execute: HALT. The program is finished.";
  if (s.bus) return `Execute: a second trip over the bus, to ${s.bus.dir === "in" ? "read" : "write"} the data at address ${s.bus.addr}. The ALU waits.`;
  if (s.d.op === 6 || s.d.op === 7) return `Execute: ${s.alu ?? `jump to ${s.d.addr}`}. The program counter is now ${s.pc}.`;
  return `Execute: the ALU computes ${s.alu}, with no trip over the bus.`;
}
