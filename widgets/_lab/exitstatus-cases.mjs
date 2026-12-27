/* The cases exitstatus/model.js is checked against bash on: every example,
 * then the rest of what the model claims. Run `node exitstatus-bash.mjs` after
 * editing this list to refresh exitstatus-reference.json. */
import { makeRng } from "../core/rng.js";
import { PRESETS, MAX_LINE } from "../exitstatus/model.js";

export const EXTRA = [
  /* each command's failures */
  "mkdir samples", "mkdir a/b", "mkdir -p samples", "mkdir -p a/b/c && ls a/b", "mkdir /etc", "mkdir my_directory Results; ls",
  "mkdir variants.txt/x", "rmdir missing", "rmdir samples", "rmdir variants.txt", "mkdir e && rmdir e && ls",
  "cd missing", "cd variants.txt", "cd samples && ls", "cd samples; cd ..; ls", "cd; ls", "cd ~/project && ls",
  "ls missing", "ls samples", "ls variants.txt", "ls", "cat variants.txt", "cat samples", "cat missing.txt", "cat reference.fa",
  "grep TP53 samples", "grep -i tp53 variants.txt", "grep -v TP53 variants.txt", "grep -c -v TP53 variants.txt",
  "grep -q TP53 variants.txt", "grep -qc BRCA1 variants.txt", "grep -c TP53 missing.txt", 'grep "" variants.txt',
  'grep "c 35" variants.txt', "grep G\\>A variants.txt",
  "touch /x", "touch a/b", "touch new.txt && ls", "touch reference.fa", "touch variants.txt/x",
  "rm samples", "rm missing.txt", "rm reference.fa; ls", "rm variants.txt reference.fa; ls",
  "is_even 4", "is_even -3", "is_even 0; echo $?",
  /* chains */
  "true || false && echo ran", "false && echo a || echo b", "false || false || echo c", "true && false && echo no; echo $?",
  "false; true; echo $?", "false || echo $?", "false && echo skipped; echo $?",
  /* if */
  "if false; then echo a; fi; echo $?", "if true; then false; fi; echo $?", "if false; then echo a; elif true; then echo b; fi",
  "if [[ -d samples ]]; then cd samples; ls; fi", "if mkdir /x; then echo made; else echo not made; fi",
  "is_even 7 && echo even || echo odd",
  /* tests */
  "[[ -s reference.fa ]]; echo $?", "[[ abc == abc ]]; echo $?", '[[ -n "" ]]; echo $?', '[[ -z "" ]]; echo $?',
  "[ -f variants.txt ]; echo $?", "[[ 10 -lt 9 ]]; echo $?", "[[ 3 -ne 3 ]]; echo $?", "[[ -x samples ]]; echo $?",
  "[[ -e missing.txt || -d samples ]]; echo $?", "[[ ! -w reference.fa ]] && echo read-only", "[[ -d / ]]; echo $?",
  "[[ -w / ]]; echo $?", '[[ "$NOPE" == "" ]]; echo $?', "X=5; [[ $X -ge 5 ]] && echo yes",
  /* words */
  "echo $UNSET.", 'X="a   b"; echo $X; echo "$X"', "echo 'single $X'", 'X=1; echo "$X$X" ${X}x', "false; X=$?; echo $X $?",
  "echo a\\ b", "echo", "echo #comment",
];

/* Random lines, seeded, so the rules for && || ; and if are checked on far
   more combinations than anyone would write by hand: commands that succeed or
   fail depending on what ran before them (mkdir d twice, rmdir d before it
   exists, cd d), joined at random, a third of them inside an if. */
const POOL = ["true", "false", "echo a", "echo $?", "mkdir d", "rmdir d", "[[ -d d ]]", "cd d", "ls",
  "grep -q TP53 variants.txt", "grep -c BRCA1 variants.txt", "is_even 3", "is_even 4", "touch d/x", "rm d/x", "X=$?", "echo $X"];
function randomLines(n, seed) {
  const rng = makeRng(seed), pick = (a) => a[Math.floor(rng.next() * a.length)];
  const chain = (len) => Array.from({ length: len }, (_, j) => (j ? ` ${pick(["&&", "||", ";"])} ` : "") + pick(POOL)).join("");
  const out = [];
  while (out.length < n) {
    const r = rng.next();
    const line = r < 0.33
      ? `${chain(1 + Math.floor(rng.next() * 2))}; if ${pick(POOL)}; then ${chain(1 + Math.floor(rng.next() * 2))};${rng.next() < 0.6 ? ` else ${chain(1)};` : ""} fi; echo $?`
      : `${chain(2 + Math.floor(rng.next() * 4))}; echo $?`;
    if (line.length <= MAX_LINE && !out.includes(line)) out.push(line);
  }
  return out;
}
export const RANDOM = randomLines(200, 19);

export const CASES = PRESETS.map((p) => p.line).concat(EXTRA, RANDOM);
