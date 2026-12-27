/* Run every case in exitstatus-cases.mjs through real bash (WSL on this
 * machine) and write exitstatus-reference.json: for each line, everything it
 * printed in order, what went to stdout alone, and the line's exit status.
 *
 * Each case starts from the same directory the model starts from, built in a
 * temporary home: variants.txt, samples/ with two files, a read-only
 * reference.fa, and is_even defined as a function. bash -c names itself
 * "bash: line 1:" in error messages where an interactive shell says "bash:";
 * the reference keeps the interactive form.
 *
 *   node widgets/_lab/exitstatus-bash.mjs
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { CASES } from "./exitstatus-cases.mjs";

const q = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
const setup = [
  'T=$(mktemp -d); export HOME="$T/home/user"; mkdir -p "$HOME/project/samples"; cd "$HOME/project"',
  'printf "TP53 c.743G>A\\nKRAS c.35G>T\\nEGFR c.2573T>G\\n" > variants.txt',
  "touch samples/patient01.vcf samples/patient02.vcf",
  'echo ">chr1" > reference.fa; chmod 444 reference.fa',
].join("; ");
const fn = "is_even() { if (( $1 % 2 == 0 )); then return 0; else return 1; fi; }";
let script = "export LC_ALL=C.UTF-8\n";
CASES.forEach((line, i) => {
  for (const mode of ["both", "out"]) {
    const redirect = mode === "both" ? "2>&1" : "2>/dev/null";
    script += `echo "@@@ ${i} ${mode}"; ( ${setup}; bash -c ${q(`${fn}\n${line}`)} ${redirect}; echo "@@@ status $?"; rm -rf "$T" )\n`;
  }
});
const raw = execFileSync("wsl", ["-e", "bash", "-s"], { input: script, encoding: "utf8", maxBuffer: 1 << 26 });
const ref = CASES.map((line) => ({ line }));
let cur = null;
for (const l of raw.split("\n")) {
  let m;
  if ((m = /^@@@ (\d+) (both|out)$/.exec(l))) { cur = { i: +m[1], mode: m[2], lines: [] }; continue; }
  if ((m = /^@@@ status (\d+)$/.exec(l))) {
    ref[cur.i][cur.mode] = cur.lines;
    ref[cur.i].status = +m[1];
    cur = null;
    continue;
  }
  if (cur) cur.lines.push(l.replace(/^bash: line \d+: /, "bash: "));
}
writeFileSync(new URL("./exitstatus-reference.json", import.meta.url), JSON.stringify({ bash: execFileSync("wsl", ["-e", "bash", "-c", "bash --version | head -1"], { encoding: "utf8" }).trim(), cases: ref }, null, 1) + "\n");
console.log(`${ref.length} cases written`);
