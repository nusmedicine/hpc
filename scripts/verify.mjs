#!/usr/bin/env node
/* ============================================================================
   The engine and contract checks, run as one suite: `npm test`.

   A widget whose numbers come from a model keeps that model in its own
   module (widgets/<slug>/model.js or engine.js), pure and DOM-free, and a
   script in widgets/_lab/ asserts it: against the implementation the course
   actually uses where there is one (a scheduler's own priority formula, a
   tool's documented scaling), otherwise against identities no picture can
   settle. Several can also stub `defineWidget` and drive the contract with no
   browser and no clock. This file runs them all and fails if any one fails.

   The pattern is book-statml's, where 43 such scripts run on every build. It
   was added there after each had been a one-off command nobody ran once its
   widget shipped, and one had been failing for a day with nothing to say so.

   Only scripts that ASSERT are listed. A `*-measure.mjs` prints the numbers a
   widget's header quotes and is read, not checked.

   `npm run build` runs this after check.mjs, so a deploy cannot ship an
   engine that disagrees with its reference.
   ========================================================================= */

import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const SCRIPTS = [
  // engines against their own identities, or a reference implementation
  "widgets/_lab/integers-verify.mjs", // two's complement against BigInt, the presses, the overflow registers (widget 1)
  "widgets/_lab/floats-verify.mjs",   // float32 against Math.fround, exact decimals, gaps (widget 2)
  "widgets/_lab/cpu-verify.mjs", // the machine's results and counts, and every changed field carried by a token (widget 3)
  "widgets/_lab/pipelining-verify.mjs", // cycle counts against closed forms, and every schedule against the stage, order and hazard rules (widget 4)
  "widgets/_lab/hierarchy-verify.mjs", // read costs, every Read by read setting replayed against a second hierarchy, the effects it teaches, Many reads' proportions (widget 6)
  "widgets/_lab/cache-verify.mjs", // addresses, lines, the cache replayed against a second LRU, the miss counts it teaches (widget 7)
  "widgets/_lab/simd-verify.mjs", // lane counts, both sums for every setting, each value added once, the float totals by hand (widget 5)
  "widgets/_lab/bound-verify.mjs", // every chunk's read and work against the ordering rules, totals against closed forms, the speed-ups taught (widget 8)
  "widgets/_lab/storage-verify.mjs", // waiting and moving for every drive, block and order, monotone in block size, the IOPS taught (widget 9)
  "widgets/_lab/scheduling-verify.mjs", // every schedule against the round-robin rules (work, coverage, one thread a core, no idle core with a ready thread, the interpreter lock), switch kinds and memory, the numbers taught (widget 10)
  "widgets/_lab/paging-verify.mjs", // every address of both processes translated against its table, fault share and access time against the formula, the access stream's block bookkeeping for every setting and seed (widget 11)
  "widgets/_lab/placement-verify.mjs", // every slice's time, pinning rules, the data moving only after four slices away, the lateness taught (widget 12)
  "widgets/_lab/expansion-verify.mjs", // every example and twenty typed lines against bash's arguments, every character traced through the steps, refusals named, assignments and kept variables (widget 13)
  "widgets/_lab/redirection-verify.mjs", // every example and 51 typed lines against what bash printed on each stream and wrote to each file, refusals named, missing input files, the timing the figure draws (widget 14)
  "widgets/_lab/texttools-verify.mjs", // every example and 59 more commands against what coreutils printed on each stream, where every line came from, highlights, the header through every program, refusals named (widget 15)
  "widgets/_lab/permissions-verify.mjs", // 134 commands against what Linux printed, the first class that matches, every walk stopping at its refusal, rm and new names checked on the directory, refusals named, the examples, every state drawn (widget 16)
  "widgets/_lab/branches-verify.mjs", // every guess against a second implementation, the closed forms the sentences state (alternation fools Last outcome and the counter every time, the counter per pattern twice), costs, data, every view drawn (widget 17)
  "widgets/_lab/strings-verify.mjs", // every example and 39 edge cases against what bash printed, a second implementation by regular expression on 4,000 random operations, refusals named, every step drawn inside its height (widget 18)
  "widgets/_lab/exitstatus-verify.mjs", // every example, 82 edge cases and 200 random lines against what bash printed, && || ; and if checked on the trace, refusals named, every step drawn inside its height and width (widget 19)
  "widgets/_lab/ssh-verify.mjs", // the login's steps and terminal against OpenSSH 9.6, nothing private sent, the chapters' rows in the model's order (widget 20)
];

/* A driver imports the widget through a data: URL carrying its whole source,
   and a syntax error then prints that URL — 90KB of base64 that says nothing.
   Drop those lines so a failure shows the message and not the payload. */
const readable = (text) => text.split("\n").filter((l) => !l.startsWith("data:"));

let failed = 0;
for (const rel of SCRIPTS) {
  const t0 = performance.now();
  const r = spawnSync(process.execPath, [rel], { cwd: root, encoding: "utf8" });
  const ms = Math.round(performance.now() - t0);
  const lines = readable(`${r.stdout ?? ""}${r.stderr ?? ""}`.trim());
  if (r.status === 0) {
    console.log(`  ok   ${rel}  ${String(ms).padStart(5)} ms  ${lines.at(-1) ?? ""}`);
  } else {
    failed += 1;
    console.error(`  FAIL ${rel}  (exit ${r.status})`);
    /* THE FAILING LINES FIRST, THEN THE TAIL. A script that fails one check of
       298 prints it two hundred lines above its summary, and the tail alone
       hid a timing assertion from a day of failed deploys (2026-09-12). */
    const failing = lines.filter((l) => /FAIL/.test(l) && !l.startsWith("  FAIL "));
    for (const l of failing.slice(0, 12)) console.error(`       ! ${l}`);
    for (const l of lines.slice(-12)) console.error(`         ${l}`);
  }
}

if (failed) {
  console.error(`\n${failed} of ${SCRIPTS.length} check script(s) failed`);
  process.exit(1);
}
console.log(`\nall ${SCRIPTS.length} check scripts passed`);
