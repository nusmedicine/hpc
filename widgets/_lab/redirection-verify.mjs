#!/usr/bin/env node
/* Where widget 14's streams go, asserted with no browser and no shell.

   BASH IS THE REFERENCE. Four sequences of commands were run in Git Bash
   2026-12-25, each in a fresh folder holding the same twenty empty sample
   files, one command after another so a file one writes is there for the
   next (LC_ALL=C, stdin empty). The first sequence is every example, in
   teaching order; the others are typed lines exercising what the examples do
   not (2>&1 on either side of >, 2>> and &>> twice, tee -a, < /dev/null,
   three- and four-program pipes, a missing input file before and after
   another redirection, a space after the stream number, names with spaces).
   For each command the table holds what reached the screen on stdout and on
   stderr, and every file whose contents it changed. bash -c prefixes its own
   errors with "line 1:", which an interactive shell does not; it is removed.

   Then the model's own rules: refusals are named, every program has its
   three streams wired, a missing input file stops the program, the timing
   facts the figure relies on (grep passes lines on as they arrive, sort and
   wc only after the last), and every example has something to notice. Run by
   `npm test` (scripts/verify.mjs). */
import { SETTING, PRESETS, runLine, filesAfter, lex } from "../redirection/model.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* [command, stdout on the screen, stderr on the screen, files it changed] */
const BASH = [
  [
    ["ls sample001.bam",["sample001.bam"],[],{}],
    ["ls sample011.bam",[],["ls: cannot access 'sample011.bam': No such file or directory"],{}],
    ["ls sample001.bam sample011.bam",["sample001.bam"],["ls: cannot access 'sample011.bam': No such file or directory"],{}],
    ["ls sample* > file_list.txt",[],[],{"file_list.txt":["sample001.bam","sample001.fastq.gz","sample002.bam","sample002.fastq.gz","sample003.bam","sample003.fastq.gz","sample004.bam","sample004.fastq.gz","sample005.bam","sample005.fastq.gz","sample006.bam","sample006.fastq.gz","sample007.bam","sample007.fastq.gz","sample008.bam","sample008.fastq.gz","sample009.bam","sample009.fastq.gz","sample010.bam","sample010.fastq.gz"]}],
    ["cat file_list.txt",["sample001.bam","sample001.fastq.gz","sample002.bam","sample002.fastq.gz","sample003.bam","sample003.fastq.gz","sample004.bam","sample004.fastq.gz","sample005.bam","sample005.fastq.gz","sample006.bam","sample006.fastq.gz","sample007.bam","sample007.fastq.gz","sample008.bam","sample008.fastq.gz","sample009.bam","sample009.fastq.gz","sample010.bam","sample010.fastq.gz"],[],{}],
    ["echo \"END OF FILE\" >> file_list.txt",[],[],{"file_list.txt":["sample001.bam","sample001.fastq.gz","sample002.bam","sample002.fastq.gz","sample003.bam","sample003.fastq.gz","sample004.bam","sample004.fastq.gz","sample005.bam","sample005.fastq.gz","sample006.bam","sample006.fastq.gz","sample007.bam","sample007.fastq.gz","sample008.bam","sample008.fastq.gz","sample009.bam","sample009.fastq.gz","sample010.bam","sample010.fastq.gz","END OF FILE"]}],
    ["echo \"START\" > file_list.txt",[],[],{"file_list.txt":["START"]}],
    ["ls sample011.fastq.gz > command_out.txt",[],["ls: cannot access 'sample011.fastq.gz': No such file or directory"],{"command_out.txt":[]}],
    ["ls sample011.fastq.gz 2> error_log.txt",[],[],{"error_log.txt":["ls: cannot access 'sample011.fastq.gz': No such file or directory"]}],
    ["ls sample011.fastq.gz &> command_out.txt",[],[],{"command_out.txt":["ls: cannot access 'sample011.fastq.gz': No such file or directory"]}],
    ["ls sample001.bam sample011.bam > out.txt 2> err.txt",[],[],{"err.txt":["ls: cannot access 'sample011.bam': No such file or directory"],"out.txt":["sample001.bam"]}],
    ["wc -l file_list.txt",["1 file_list.txt"],[],{}],
    ["wc -l < file_list.txt",["1"],[],{}],
    ["ls | wc -l",["25"],[],{}],
    ["ls | grep \"fastq\"",["sample001.fastq.gz","sample002.fastq.gz","sample003.fastq.gz","sample004.fastq.gz","sample005.fastq.gz","sample006.fastq.gz","sample007.fastq.gz","sample008.fastq.gz","sample009.fastq.gz","sample010.fastq.gz"],[],{}],
    ["ls | grep \"fastq\" | wc -l",["10"],[],{}],
    ["ls sample011.bam | wc -l",["0"],["ls: cannot access 'sample011.bam': No such file or directory"],{}],
    ["ls > listing.txt",[],[],{"listing.txt":["command_out.txt","err.txt","error_log.txt","file_list.txt","listing.txt","out.txt","sample001.bam","sample001.fastq.gz","sample002.bam","sample002.fastq.gz","sample003.bam","sample003.fastq.gz","sample004.bam","sample004.fastq.gz","sample005.bam","sample005.fastq.gz","sample006.bam","sample006.fastq.gz","sample007.bam","sample007.fastq.gz","sample008.bam","sample008.fastq.gz","sample009.bam","sample009.fastq.gz","sample010.bam","sample010.fastq.gz"]}],
    ["sort file_list.txt > file_list.txt",[],[],{"file_list.txt":[]}],
    ["ls sample001.bam sample011.bam > all.txt 2>&1",[],[],{"all.txt":["ls: cannot access 'sample011.bam': No such file or directory","sample001.bam"]}],
    ["ls sample001.bam sample011.bam 2>&1 > out.txt",["ls: cannot access 'sample011.bam': No such file or directory"],[],{}],
    ["ls sample011.bam 2>&1 | wc -l",["1"],[],{}],
    ["ls sample001.bam sample011.bam 2> /dev/null",["sample001.bam"],[],{}],
    ["ls sample001.bam sample011.bam &> /dev/null",[],[],{}],
    ["ls sample* | tee list.txt | wc -l",["20"],[],{"list.txt":["sample001.bam","sample001.fastq.gz","sample002.bam","sample002.fastq.gz","sample003.bam","sample003.fastq.gz","sample004.bam","sample004.fastq.gz","sample005.bam","sample005.fastq.gz","sample006.bam","sample006.fastq.gz","sample007.bam","sample007.fastq.gz","sample008.bam","sample008.fastq.gz","sample009.bam","sample009.fastq.gz","sample010.bam","sample010.fastq.gz"]}]
  ],
  [
    ["ls sample* > file_list.txt",[],[],{"file_list.txt":["sample001.bam","sample001.fastq.gz","sample002.bam","sample002.fastq.gz","sample003.bam","sample003.fastq.gz","sample004.bam","sample004.fastq.gz","sample005.bam","sample005.fastq.gz","sample006.bam","sample006.fastq.gz","sample007.bam","sample007.fastq.gz","sample008.bam","sample008.fastq.gz","sample009.bam","sample009.fastq.gz","sample010.bam","sample010.fastq.gz"]}],
    ["cat < file_list.txt | sort -r | head -n 3",["sample010.fastq.gz","sample010.bam","sample009.fastq.gz"],[],{}],
    ["ls nothing.txt 2>&1 | wc -l",["1"],[],{}],
    ["ls nothing.txt > a.txt 2>&1",[],[],{"a.txt":["ls: cannot access 'nothing.txt': No such file or directory"]}],
    ["ls nothing.txt 2>&1 > b.txt",["ls: cannot access 'nothing.txt': No such file or directory"],[],{"b.txt":[]}],
    ["grep -c bam < file_list.txt",["10"],[],{}],
    ["wc -w file_list.txt",["20 file_list.txt"],[],{}],
    ["wc -c < file_list.txt",["330"],[],{}],
    ["head -3 file_list.txt",["sample001.bam","sample001.fastq.gz","sample002.bam"],[],{}],
    ["cat missing.txt",[],["cat: missing.txt: No such file or directory"],{}],
    ["wc -l < missing.txt",[],["bash: missing.txt: No such file or directory"],{}],
    ["grep -v fastq file_list.txt",["sample001.bam","sample002.bam","sample003.bam","sample004.bam","sample005.bam","sample006.bam","sample007.bam","sample008.bam","sample009.bam","sample010.bam"],[],{}],
    ["echo hi > \"my file.txt\"",[],[],{"my file.txt":["hi"]}],
    ["ls *.txt",["a.txt","b.txt","file_list.txt","my file.txt"],[],{}],
    ["sort -r file_list.txt",["sample010.fastq.gz","sample010.bam","sample009.fastq.gz","sample009.bam","sample008.fastq.gz","sample008.bam","sample007.fastq.gz","sample007.bam","sample006.fastq.gz","sample006.bam","sample005.fastq.gz","sample005.bam","sample004.fastq.gz","sample004.bam","sample003.fastq.gz","sample003.bam","sample002.fastq.gz","sample002.bam","sample001.fastq.gz","sample001.bam"],[],{}],
    ["cat file_list.txt | grep 001",["sample001.bam","sample001.fastq.gz"],[],{}],
    ["echo $MY_COURSE > course.txt",[],[],{"course.txt":["PHM5004"]}],
    ["cat course.txt",["PHM5004"],[],{}],
    ["echo one >> new.txt",[],[],{"new.txt":["one"]}],
    ["echo two >> new.txt",[],[],{"new.txt":["one","two"]}],
    ["cat new.txt new.txt",["one","two","one","two"],[],{}],
    ["ls sample00[1-3].bam missing.bam | grep 2",["sample002.bam"],["ls: cannot access 'missing.bam': No such file or directory"],{}],
    ["grep -i FASTQ file_list.txt | head -n 2",["sample001.fastq.gz","sample002.fastq.gz"],[],{}],
    ["ls | grep bam | sort -r | head -n 2",["sample010.bam","sample009.bam"],[],{}],
    ["ls nope 2> e.txt | wc -l",["0"],[],{"e.txt":["ls: cannot access 'nope': No such file or directory"]}],
    ["cat e.txt",["ls: cannot access 'nope': No such file or directory"],[],{}],
    ["ls &> all.txt",[],[],{"all.txt":["a.txt","all.txt","b.txt","course.txt","e.txt","file_list.txt","my file.txt","new.txt","sample001.bam","sample001.fastq.gz","sample002.bam","sample002.fastq.gz","sample003.bam","sample003.fastq.gz","sample004.bam","sample004.fastq.gz","sample005.bam","sample005.fastq.gz","sample006.bam","sample006.fastq.gz","sample007.bam","sample007.fastq.gz","sample008.bam","sample008.fastq.gz","sample009.bam","sample009.fastq.gz","sample010.bam","sample010.fastq.gz"]}],
    ["cat all.txt | wc -l",["28"],[],{}],
    ["grep sample missing.txt 2> /dev/null",[],[],{}]
  ],
  [
    ["ls sample* > file_list.txt",[],[],{"file_list.txt":["sample001.bam","sample001.fastq.gz","sample002.bam","sample002.fastq.gz","sample003.bam","sample003.fastq.gz","sample004.bam","sample004.fastq.gz","sample005.bam","sample005.fastq.gz","sample006.bam","sample006.fastq.gz","sample007.bam","sample007.fastq.gz","sample008.bam","sample008.fastq.gz","sample009.bam","sample009.fastq.gz","sample010.bam","sample010.fastq.gz"]}],
    ["ls nope 2>> errors.log",[],[],{"errors.log":["ls: cannot access 'nope': No such file or directory"]}],
    ["ls nada 2>> errors.log",[],[],{"errors.log":["ls: cannot access 'nope': No such file or directory","ls: cannot access 'nada': No such file or directory"]}],
    ["cat errors.log",["ls: cannot access 'nope': No such file or directory","ls: cannot access 'nada': No such file or directory"],[],{}],
    ["ls x &>> both.log",[],[],{"both.log":["ls: cannot access 'x': No such file or directory"]}],
    ["ls sample001.bam &>> both.log",[],[],{"both.log":["ls: cannot access 'x': No such file or directory","sample001.bam"]}],
    ["cat both.log",["ls: cannot access 'x': No such file or directory","sample001.bam"],[],{}],
    ["grep 001 file_list.txt | tee -a both.log",["sample001.bam","sample001.fastq.gz"],[],{"both.log":["ls: cannot access 'x': No such file or directory","sample001.bam","sample001.bam","sample001.fastq.gz"]}],
    ["cat both.log | wc -l",["4"],[],{}],
    ["echo a b c > \"x y.txt\" extra",[],[],{"x y.txt":["a b c extra"]}],
    ["ls sample00[12].bam 2>&1 > /dev/null | wc -l",["0"],[],{}],
    ["cat < /dev/null | wc -l",["0"],[],{}],
    ["ls sample* 2>/dev/null|grep 010",["sample010.bam","sample010.fastq.gz"],[],{}],
    ["ls sample001.bam 1> one.txt",[],[],{"one.txt":["sample001.bam"]}],
    ["cat one.txt",["sample001.bam"],[],{}]
  ],
  [
    ["ls sample001.bam 2 > err.txt",[],["ls: cannot access '2': No such file or directory"],{"err.txt":["sample001.bam"]}],
    ["echo hi > my file.txt",[],[],{"my":["hi file.txt"]}],
    ["wc -l < missing.txt",[],["bash: missing.txt: No such file or directory"],{}],
    ["wc -l > out2.txt < missing.txt",[],["bash: missing.txt: No such file or directory"],{"out2.txt":[]}],
    ["wc -l < missing.txt > out3.txt",[],["bash: missing.txt: No such file or directory"],{}],
    ["cat < missing.txt | wc -l",["0"],["bash: missing.txt: No such file or directory"],{}],
    ["ls sample001.bam | wc -l < missing.txt",[],["bash: missing.txt: No such file or directory"],{}]
  ]
];

/* ---- 1. the same as bash, command by command ---- */
const base = new Set(Object.keys(SETTING.files));
for (const seq of BASH) {
  let files = SETTING.files;
  for (const [cmd, out, err, changed] of seq) {
    const R = runLine(cmd, files);
    check(`${cmd}: shown, not refused (${R.reason ?? ""})`, R.kind === "line");
    if (R.kind !== "line") continue;
    const before = files;
    files = R.files;
    check(`${cmd}: stdout on the screen`, same(R.screen.filter((x) => x.term === 1).map((x) => x.text), out));
    check(`${cmd}: stderr on the screen`, same(R.screen.filter((x) => x.term === 2).map((x) => x.text), err));
    for (const [f, lines] of Object.entries(changed)) check(`${cmd}: ${f} holds what bash wrote`, same(files[f], lines));
    for (const f of Object.keys(files)) {
      if (base.has(f) || f in changed) continue;
      check(`${cmd}: ${f} left as it was`, same(files[f], before[f]));
    }
    check(`${cmd}: the sample files untouched`, [...base].every((f) => same(files[f], [])));
    check(`${cmd}: every program has its three streams`, R.progs.every((p) => p.fd && p.fd[0] && p.fd[1] && p.fd[2]));
    check(`${cmd}: a line on the screen left on stream 1 or 2`, R.screen.every((x) => x.s === 1 || x.s === 2));
  }
}

/* ---- 2. the examples ---- */
const lines = PRESETS.map((p) => p.line);
check("every example is in the bash table, in order", same(BASH[0].map((r) => r[0]), lines));
check("25 examples", PRESETS.length === 25);
check("seven groups, consecutive", same([...new Set(PRESETS.map((p) => p.group))].length, 7)
  && PRESETS.every((p, i) => i === 0 || p.group === PRESETS[i - 1].group || !PRESETS.slice(0, i).some((q) => q.group === p.group)));
for (const p of PRESETS) check(`${p.line}: has something to notice`, typeof p.point === "string" && p.point.length > 20);
check("no two examples alike", new Set(lines).size === lines.length);

/* ---- 3. refusals, each named ---- */
for (const [line, word] of [
  ["ls; ls", ";"], ["ls && ls", "&&"], ["ls || ls", "||"], ["ls &", "background"], ["cat << END", "here document"],
  ["cat <<< hi", "here string"], ["echo `ls`", "Backquotes"], ["ls -l", "ls"], ["python x.py", "python"],
  ["ls >", "file"], ["ls |", "|"], ["ls 3> x", "3"], ['echo "hi', "quote"], ["# hi", "comment"],
  ["ls > *.bam", "ambiguous"],
]) {
  const R = runLine(line);
  check(`${line}: refused`, R.kind === "refuse");
  check(`${line}: the reason names ${word}`, R.kind === "refuse" && R.reason.includes(word));
}

/* ---- 4. the facts the figure is drawn from ---- */
{
  const R = runLine('ls | grep bam');
  check("grep writes each match once the line it needs has arrived", same(R.progs[1].out.slice(0, 3).map((l) => l.after), [1, 3, 5]));
  check("sort writes only after its last line", runLine("ls | sort").progs[1].out.every((l) => l.after === 20));
  check("wc writes only after its last line", runLine("ls | wc -l").progs[1].out.every((l) => l.after === 20));
  check("a program reading the keyboard waits", runLine("sort").waits === true && runLine("ls | sort").waits === false);
}
{
  const R = runLine("wc -l < missing.txt");
  check("a missing input file: wc never starts", R.progs[0].ran === false);
  check("a missing input file: the shell says so", R.screen.length === 1 && R.screen[0].shell && R.screen[0].text === "bash: missing.txt: No such file or directory");
  check("a missing input file: stdin marked missing", R.progs[0].fd[0].missing === true);
  check("a redirection after the failing one is not done", !("out3.txt" in runLine("wc -l < missing.txt > out3.txt").files));
  check("a redirection before the failing one is done", "out2.txt" in runLine("wc -l > out2.txt < missing.txt").files);
}
{
  const R = runLine("wc -l file_list.txt", filesAfter(["ls sample* > file_list.txt"]));
  check("wc opens a file named as its argument itself", same(R.progs[0].opens, ["file_list.txt"]));
  check("< is opened by the shell, not the program", same(runLine("wc -l < file_list.txt", filesAfter(["ls sample* > file_list.txt"])).progs[0].opens, []));
  const J = runLine("ls x > all.txt 2>&1");
  check("2>&1 after > points both streams at the same file", J.progs[0].fd[2] === J.progs[0].fd[1]);
  const K = runLine("ls x 2>&1 > out.txt");
  check("2>&1 before > leaves stream 2 on the screen", K.progs[0].fd[2].kind === "screen");
  check("&> points both streams at the same sink", (() => { const r = runLine("ls x &> f.txt"); return r.progs[0].fd[1] === r.progs[0].fd[2]; })());
}
check("a command writing a file is kept", runLine("ls > a.txt").changed && runLine("ls | tee a.txt").changed);
check("a command writing none is not kept", !runLine("ls | wc -l").changed && !runLine("wc -l < x").changed);
check("filesAfter replays in order", same(filesAfter(['echo a > f', 'echo b >> f', 'echo c >> f']).f, ["a", "b", "c"]));
check("filesAfter starts from the twenty samples", same(Object.keys(filesAfter([])), Object.keys(SETTING.files)) && Object.keys(SETTING.files).length === 20);
check("a stream number touching the operator is the stream", lex("ls 2> e").segs[0].redirs[0].fd === 2);
check("a number with a space before the operator is an argument", same(lex("ls 2 > e").segs[0].words, ["ls", "2"]) && lex("ls 2 > e").segs[0].redirs[0].fd === 1);

console.log(`redirection: ${checks} checks, ${failed} failed`);
if (failed) process.exit(1);
