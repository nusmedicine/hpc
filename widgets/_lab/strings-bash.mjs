#!/usr/bin/env node
/* Ask bash what every case in strings-cases.mjs gives, and write
   strings-reference.json. Run on Windows with WSL (`wsl bash -s`), or on any
   machine with bash on the PATH. Each case runs in its own subshell exactly
   as a script would write it, an assignment then RESULT=${...}, so nothing is
   word-split or globbed on the way out; printf '%s' prints it byte for byte. */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CASES } from "./strings-cases.mjs";

const SEP = "\x1e";
const script = [
  "shopt -u patsub_replacement 2>/dev/null",  // bash 5.2's & in a replacement; the figure refuses & anyway
  'printf "%s\\x1e" "$BASH_VERSION"',
  ...CASES.map(([a, e]) => `( ${a}; RESULT=${e}; printf '%s\\x1e' "$RESULT" ) 2>/dev/null || printf 'ERROR\\x1e'`),
].join("\n") + "\n";

const isWin = process.platform === "win32";
const out = spawnSync(isWin ? "wsl" : "bash", isWin ? ["bash", "-s"] : ["-s"], { input: script, encoding: "utf8" });
if (out.status !== 0 && !out.stdout) { console.error(out.stderr); process.exit(1); }
const [version, ...results] = out.stdout.split(SEP);
results.pop();
if (results.length !== CASES.length) { console.error(`expected ${CASES.length} results, got ${results.length}`); process.exit(1); }
const ref = { bash: version, cases: CASES.map(([assign, exp], i) => ({ assign, exp, result: results[i] })) };
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), "strings-reference.json"), JSON.stringify(ref, null, 2) + "\n");
console.log(`bash ${version}: ${CASES.length} cases written to strings-reference.json`);
