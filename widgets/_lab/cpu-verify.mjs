#!/usr/bin/env node
/* The machine widget 3 runs, asserted with no browser: each program's result
   against arithmetic done here, the counts against the rules the header
   states, and the choreography against the trace (every field that changes in
   a phase is carried by some token, so nothing on screen updates by itself).
   Run by `npm test` (scripts/verify.mjs). */
import { MEM, PROGRAMS, decode, hex4, trace, moves, FIELDS, sentence, subOf, flowLights } from "../cpu/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };

const EXPECT = { add: { result: 7 + 5, instructions: 5, jumps: 0 }, loop: { result: 4 + 3 + 2 + 1, instructions: 21, jumps: 3 } };

for (const [key, prog] of Object.entries(PROGRAMS)) {
  const T = trace(prog.memory), end = T.at(-1), e = EXPECT[key];
  check(`${key}: halts`, end.halted === true && end.phase === "execute");
  check(`${key}: stores ${e.result} at address 12`, end.mem[12] === e.result);
  check(`${key}: ${e.instructions} instructions`, end.done === e.instructions);
  check(`${key}: one snapshot to start, three per instruction`, T.length === 1 + 3 * e.instructions);
  check(`${key}: one cycle per phase`, end.cycle === 3 * e.instructions);
  check(`${key}: one fetch per instruction`, end.fetches === e.instructions);
  const memOps = T.filter((s) => s.phase === "execute" && (s.d.op === 1 || s.d.op === 2)).length;
  check(`${key}: trips are the fetches plus one per LOAD and STORE`, end.trips === end.fetches + memOps);
  check(`${key}: ${e.jumps} jumps taken`, T.filter((s) => s.jumped).length === e.jumps);
  check(`${key}: the listing's code cells decode to instructions`, prog.memory.slice(0, prog.code).every((w) => decode(w).text !== "not an instruction"));
  check(`${key}: the last code cell is the HALT`, decode(prog.memory[prog.code - 1]).op === 0);
  check(`${key}: named cells are data, past the code`, Object.keys(prog.names).every((i) => i >= prog.code && i < MEM));
  check(`${key}: nothing executes from past the code`, T.every((s) => s.work === null || s.work < prog.code));
  check(`${key}: only named cells are touched as data`, end.touched.every((t, i) => t !== "data" || i in prog.names));

  /* the flow chart: every instruction in exactly one node, in address order;
     a test is a CMP then a JGE, and its "yes" returns where the jump goes */
  const F = prog.flow;
  check(`${key}: the chart covers the code once, in order`, F.flatMap((n) => n.cells).join() === [...Array(prog.code).keys()].join());
  check(`${key}: the chart starts and stops`, F[0].shape === "oval" && F[0].cells.length === 0 && decode(prog.memory[F.at(-1).cells[0]]).op === 0);
  F.forEach((n, k) => {
    if (k) check(`${key} node ${k}: has instruction lines`, subOf(n, prog.memory).length > 0);
    if (n.shape !== "diamond") return;
    const [cmp, jge] = n.cells.map((i) => decode(prog.memory[i]));
    check(`${key} node ${k}: a test is a compare then a conditional jump`, cmp.op === 5 && jge.op === 7);
    check(`${key} node ${k}: "yes" returns to the jump's target`, F[n.yes].cells[0] === jge.addr);
  });
  check("loop: three LOADs show as one line", subOf(PROGRAMS.loop.flow[1], PROGRAMS.loop.memory).join() === "LOAD × 3");
  T.forEach((s, i) => {
    const { node, branch } = flowLights(F, s);
    check(`${key} ${i}: exactly one node lit`, node >= 0);
    check(`${key} ${i}: a branch lights only while a jump executes`, (branch !== null) === (s.phase === "execute" && s.d.op === 7));
  });

  T.forEach((s, i) => {
    if (i === 0) return;
    const p = T[i - 1];
    check(`${key} ${i}: phases run fetch, decode, execute`, s.phase === { start: "fetch", fetch: "decode", decode: "execute", execute: "fetch" }[p.phase]);
    if (s.phase === "fetch") {
      check(`${key} ${i}: a fetch reads the word the PC pointed at`, s.bus.addr === p.pc && s.ir === p.mem[p.pc]);
      check(`${key} ${i}: the PC moves on by one`, s.pc === (p.pc + 1) % MEM);
    }
    if (s.phase === "execute" && !s.jumped) check(`${key} ${i}: no jump, no change to the PC`, s.pc === p.pc);
    check(`${key} ${i}: the instruction in progress is the one fetched`, s.work === (s.phase === "fetch" ? s.bus.addr : p.work));
    check(`${key} ${i}: registers stay 16-bit`, s.reg.every((r) => r >= 0 && r <= 0xffff));
    check(`${key} ${i}: the cycle count rises by one a phase`, s.cycle === p.cycle + 1);

    /* the choreography: every changed field revealed, nothing revealed twice,
       and a bus trip lights the cell it reaches */
    const M = moves(p, s), revealed = M.flatMap((m) => m.reveal ?? []);
    for (const [f, read] of Object.entries(FIELDS)) {
      if (f === "alu" || f === "d") continue;   // these show only mid-phase, read off the target
      if (read(p) !== read(s)) check(`${key} ${i}: ${f} changes and a token carries it`, revealed.includes(f));
    }
    check(`${key} ${i}: no field revealed twice`, new Set(revealed).size === revealed.length);
    check(`${key} ${i}: bus trips this phase = moves on the bus / 2`, M.filter((m) => m.pace === "bus").length === 2 * (s.trips - p.trips));
    for (const m of M) {
      check(`${key} ${i}: a move has tokens`, m.parts.length > 0);
      for (const t of m.parts) {
        check(`${key} ${i}: a token has a label`, typeof t.label === "string" && t.label.length > 0);
        if (t.route.bus) check(`${key} ${i}: a bus trip lights its cell`, m.lit === t.route.cell);
      }
    }
    check(`${key} ${i}: the sentence names the phase`, sentence(s).toLowerCase().startsWith(s.phase));
  });
}
check("hex4 pads and caps", hex4(0x1) === "0001" && hex4(0x120a) === "120A" && hex4(0x1ffff) === "FFFF");
check("ADD R1, R2, R3 is 3123, the notebook's example", decode(0x3123).text === "ADD R1, R2, R3");

if (failed) { console.error(`${failed} of ${checks} checks failed`); process.exit(1); }
console.log(`cpu: ${checks} checks passed`);
