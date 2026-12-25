#!/usr/bin/env node
/* The expansions widget 13 shows, asserted with no browser and no shell.

   BASH IS THE REFERENCE. Every command among the examples, and the typed lines
   that exercise what the examples do not (backslashes, nested $( ), sequences
   counting down, two brace groups, unset names, the notebook's {001-100}), was
   run in Git Bash 2026-12-25 in a directory holding the same twenty files, with
   the same variables, HOME=/home/user, whoami printing "user", and path
   conversion off (MSYS2_ARG_CONV_EXCL='*'); the arguments it passed are the
   table below. Then the model's own rules: every step's characters are
   accounted for (a character either keeps its identity from the step before or
   says where it came from), refusals are named, assignments are not split,
   globbed or brace-expanded, the kept variables compose, and every example has
   something to notice. Run by `npm test` (scripts/verify.mjs). */
import { SETTING, STAGES, PRESETS, expand, run, scene, keepAssignment, splitVars, envOf } from "../expansion/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* [line, the arguments bash passed, 0 its own name] */
const BASH = [
  ["echo Hello   world", ["echo","Hello","world"]],
  ["echo \"Hello   world\"", ["echo","Hello   world"]],
  ["ls sample001.bam sample002.bam", ["ls","sample001.bam","sample002.bam"]],
  ["ls *.bam", ["ls","sample001.bam","sample002.bam","sample003.bam","sample004.bam","sample005.bam","sample006.bam","sample007.bam","sample008.bam","sample009.bam","sample010.bam"]],
  ["ls sample00?.fastq.gz", ["ls","sample001.fastq.gz","sample002.fastq.gz","sample003.fastq.gz","sample004.fastq.gz","sample005.fastq.gz","sample006.fastq.gz","sample007.fastq.gz","sample008.fastq.gz","sample009.fastq.gz"]],
  ["ls sample00[1-3].*", ["ls","sample001.bam","sample001.fastq.gz","sample002.bam","sample002.fastq.gz","sample003.bam","sample003.fastq.gz"]],
  ["ls *.txt", ["ls","*.txt"]],
  ["mkdir sample{01..10}", ["mkdir","sample01","sample02","sample03","sample04","sample05","sample06","sample07","sample08","sample09","sample10"]],
  ["ls sample{009..012}.bam", ["ls","sample009.bam","sample010.bam","sample011.bam","sample012.bam"]],
  ["ls *.{bam,txt}", ["ls","sample001.bam","sample002.bam","sample003.bam","sample004.bam","sample005.bam","sample006.bam","sample007.bam","sample008.bam","sample009.bam","sample010.bam","*.txt"]],
  ["echo $MY_COURSE", ["echo","PHM5004"]],
  ["echo $SAMPLE_ID_001.fastq.gz", ["echo",".fastq.gz"]],
  ["echo ${SAMPLE_ID}_001.fastq.gz", ["echo","001_001.fastq.gz"]],
  ["MY_COURSE = PHM5004", ["MY_COURSE","=","PHM5004"]],
  ["echo ~", ["echo","/home/user"]],
  ["echo \"The current user is $(whoami)\"", ["echo","The current user is user"]],
  ["echo $((NUM_FILES * NUM_VERSIONS))", ["echo","200"]],
  ["echo $MY_COURSE - HPC for Precision Medicine", ["echo","PHM5004","-","HPC","for","Precision","Medicine"]],
  ["echo \"$MY_COURSE - HPC for Precision Medicine\"", ["echo","PHM5004 - HPC for Precision Medicine"]],
  ["echo '$MY_COURSE - HPC for Precision Medicine'", ["echo","$MY_COURSE - HPC for Precision Medicine"]],
  ["echo \"*.bam\" *.bam", ["echo","*.bam","sample001.bam","sample002.bam","sample003.bam","sample004.bam","sample005.bam","sample006.bam","sample007.bam","sample008.bam","sample009.bam","sample010.bam"]],
  ["cd ~/jupyterlab/notebooks/02 - Introduction to Linux", ["cd","/home/user/jupyterlab/notebooks/02","-","Introduction","to","Linux"]],
  ["cd ~/jupyterlab/notebooks/'02 - Introduction to Linux'", ["cd","/home/user/jupyterlab/notebooks/02 - Introduction to Linux"]],
  ["cd ~/jupyterlab/notebooks/$DIR", ["cd","/home/user/jupyterlab/notebooks/02","-","Introduction","to","Linux"]],
  ["cd ~/jupyterlab/notebooks/\"$DIR\"", ["cd","/home/user/jupyterlab/notebooks/02 - Introduction to Linux"]],
  ["echo $(ls *.bam)", ["echo","sample001.bam","sample002.bam","sample003.bam","sample004.bam","sample005.bam","sample006.bam","sample007.bam","sample008.bam","sample009.bam","sample010.bam"]],
  ["echo \"$(ls *.bam)\"", ["echo","sample001.bam\nsample002.bam\nsample003.bam\nsample004.bam\nsample005.bam\nsample006.bam\nsample007.bam\nsample008.bam\nsample009.bam\nsample010.bam"]],
  ["echo \\$HOME \\\"x", ["echo","$HOME","\"x"]],
  ["echo \"a\\\"b\" \"c\\d\" 'e\\f'", ["echo","a\"b","c\\d","e\\f"]],
  ["echo \\*.bam", ["echo","*.bam"]],
  ["echo sample0{01,02}.bam", ["echo","sample001.bam","sample002.bam"]],
  ["echo $(echo $MY_COURSE)", ["echo","PHM5004"]],
  ["echo \"$(echo $DIR)\"", ["echo","02 - Introduction to Linux"]],
  ["echo $(echo $DIR)", ["echo","02","-","Introduction","to","Linux"]],
  ["echo ${MY_COURSE}_${SAMPLE_ID}.bam", ["echo","PHM5004_001.bam"]],
  ["echo $((NUM_FILES / 3 + 1))", ["echo","34"]],
  ["ls sample0[0-1]?.bam", ["ls","sample001.bam","sample002.bam","sample003.bam","sample004.bam","sample005.bam","sample006.bam","sample007.bam","sample008.bam","sample009.bam","sample010.bam"]],
  ["echo {a..e}", ["echo","a","b","c","d","e"]],
  ["echo {5..1}", ["echo","5","4","3","2","1"]],
  ["echo x{1,2}{a,b}", ["echo","x1a","x1b","x2a","x2b"]],
  ["echo \"*.bam\" '*.bam' *.bam", ["echo","*.bam","*.bam","sample001.bam","sample002.bam","sample003.bam","sample004.bam","sample005.bam","sample006.bam","sample007.bam","sample008.bam","sample009.bam","sample010.bam"]],
  ["echo ~ \"~\" ~/x", ["echo","/home/user","~","/home/user/x"]],
  ["echo $NOPE end", ["echo","end"]],
  ["echo \"$NOPE\" end", ["echo","","end"]],
  ["echo sample{001-100}.fastq.gz", ["echo","sample{001-100}.fastq.gz"]],
  ["echo $(ls sample00?.bam)", ["echo","sample001.bam","sample002.bam","sample003.bam","sample004.bam","sample005.bam","sample006.bam","sample007.bam","sample008.bam","sample009.bam"]],
  ["echo a\\ b c", ["echo","a b","c"]],
];

for (const [line, argv] of BASH) {
  const r = expand(line);
  check(`bash agrees: ${line} (model ${JSON.stringify(r.argv)})`, r.kind === "cmd" && same(r.argv, argv));
}

/* every example: in the table or an assignment, and with something to notice */
for (const p of PRESETS) {
  check(`example has a point: ${p.line}`, typeof p.point === "string" && p.point.length > 20);
  check(`example checked: ${p.line}`, BASH.some(([l]) => l === p.line) || expand(p.line).kind === "assign");
}
check("28 examples in 7 groups", PRESETS.length === 28 && new Set(PRESETS.map((p) => p.group)).size === 7);

/* the steps account for every character: a character keeps its identity from
   the step before, or says where it came from */
const lines = [...BASH.map(([l]) => l), ...PRESETS.map((p) => p.line)];
for (const line of lines) {
  const r = expand(line);
  if (r.kind === "refuse") continue;
  let prev = new Set(r.typed.flatMap((w) => w.chars.map((c) => c.id)));
  r.stages.forEach((st, i) => {
    const chars = st.words.flatMap((w) => w.chars);
    const lost = chars.filter((c) => !prev.has(c.id) && !c.from);
    check(`${line}: step ${i + 1} characters all traced`, lost.length === 0);
    for (const c of chars.filter((x) => x.from?.var)) check(`${line}: ${c.from.var} is known or empty`, c.from.var in SETTING.vars);
    for (const c of chars.filter((x) => x.from?.file)) check(`${line}: ${c.from.file} letter ${c.from.k}`, c.from.file[c.from.k] === c.c);
    prev = new Set(chars.map((c) => c.id));
  });
  check(`${line}: five steps in bash's order`, same(r.stages.map((s) => s.key), STAGES.map((s) => s.key)));
  check(`${line}: a step with notes changed something`, r.stages.every((s) => s.changed === (s.notes.length > 0) || s.notes[0] === "not done for an assignment"));
}

/* what the model will not show, it names */
for (const [line, word] of [["echo a | wc", "pipe"], ["ls > out.txt", "redirection"], ["cat < in.txt", "redirection"], ["echo a; echo b", "one command"],
  ["sleep 5 &", "background"], ["echo `whoami`", "Backquotes"], ["# note", "comment"], ['echo "open', "never closed"], ["echo $(date)", "date"],
  ["echo $(", "never closed"], ["X=1 echo $X", "assignment before a command"]]) {
  const r = expand(line);
  check(`refused by name: ${line}`, r.kind === "refuse" && r.reason.includes(word));
}
check("a quoted | is only a character", same(expand('echo "a|b"').argv, ["echo", "a|b"]));

/* assignments: ~ and $ expanded, quotes removed, nothing split, globbed or brace-expanded */
const a = expand('X=~/a/$DIR/*.bam{1,2}');
check("assignment: one word, value expanded but not split or globbed",
  a.kind === "assign" && a.name === "X" && a.value === "/home/user/a/02 - Introduction to Linux/*.bam{1,2}");
check("assignment: three steps say not done", a.stages.filter((s) => s.notes[0] === "not done for an assignment").length === 3);
check("spaces around = run a program", same(run(["MY_COURSE", "=", "PHM5004"]).lines, ["bash: MY_COURSE: command not found"]));

/* the kept variables */
let v = keepAssignment("OUTDIR=~/results/$MY_COURSE", "");
v = keepAssignment("LOG=$OUTDIR/log", v);
check("kept assignments compose", envOf(splitVars(v)).LOG === "/home/user/results/PHM5004/log");
check("a command keeps nothing", keepAssignment("echo hi", v) === null);
check("re-running an assignment moves it to the end", same(splitVars(keepAssignment("OUTDIR=~/results/$MY_COURSE", v)), ["LOG=$OUTDIR/log", "OUTDIR=~/results/$MY_COURSE"]));
const sc = scene("OUTDIR=~/results/$MY_COURSE", "OUTDIR=~/results/$MY_COURSE");
check("the assignment just entered expands against the variables before it", !("OUTDIR" in sc.before) && sc.after.OUTDIR === "/home/user/results/PHM5004");
check("a later command sees it", same(scene("echo $OUTDIR", "OUTDIR=~/results/$MY_COURSE").E.argv, ["echo", "/home/user/results/PHM5004"]));
check("a quoted ; does not split the kept list", same(splitVars('A="x;y"; B=2'), ['A="x;y"', "B=2"]));

/* the numbers the teaching notes quote */
check("ls *.bam: ten names", expand("ls *.bam").argv.length === 11);
check("the two echo lines print the same with 6 and 1 arguments",
  same(expand("echo $MY_COURSE - HPC for Precision Medicine").output.lines, expand('echo "$MY_COURSE - HPC for Precision Medicine"').output.lines)
  && expand("echo $MY_COURSE - HPC for Precision Medicine").argv.length === 7 && expand('echo "$MY_COURSE - HPC for Precision Medicine"').argv.length === 2);
check("cd with $DIR: too many arguments", same(expand("cd ~/jupyterlab/notebooks/$DIR").output.lines, ["bash: cd: too many arguments"]));
check("ls *.txt: passed on as it is", same(expand("ls *.txt").output.lines, ["ls: cannot access '*.txt': No such file or directory"]));

console.log(`expansion: ${checks} checks, ${failed} failed`);
if (failed) process.exit(1);
