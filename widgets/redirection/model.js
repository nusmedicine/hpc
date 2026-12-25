/* redirection/model.js — widget 14, where a command's three streams go.
 * Pure: a command line and the files as they are in; out come every line each
 * program reads and writes, where it lands, and the files after.
 *
 * Not a shell. It splits the line at | and at the redirection operators of
 * Linux notebook 03 and the common ones after it (> >> < 2> 2>> &> &>> and
 * n>&m), turns each command into its arguments with the expansion widget's
 * model, wires stdin, stdout and stderr as bash does (left to right, before
 * the program starts), and simulates the programs the notebook pipes into:
 * ls, echo, cat, wc, sort, grep, head, and tee. Anything else it refuses by
 * name. Bash is the reference: `_lab/redirection-verify.mjs` holds what bash
 * printed and wrote for 76 commands, and asserts the model gives the same.
 */
import { SETTING as EXP, expand } from "../expansion/model.js";

/* one folder: ten samples, a .bam and a .fastq.gz each, all empty (the
   notebook's exercise/05), with the expansion widget's variables */
export const SETTING = {
  ...EXP,
  files: Object.fromEntries(EXP.files.map((f) => [f, []])),
};

export const PROGRAMS = ["ls", "echo", "cat", "wc", "sort", "grep", "head", "tee"];

const REFUSE = {
  ";": "; runs one command after another. This figure shows one command line, with its pipes, at a time.",
  "&&": "&& runs the second command only if the first succeeds. This figure shows one command line, with its pipes, at a time.",
  "||": "|| runs the second command only if the first fails. This figure shows one command line, with its pipes, at a time.",
  "&": "& runs a command in the background. This figure does not show background jobs.",
  "<<": "<< (a here document) is not covered here.",
  "<<<": "<<< (a here string) is not covered here.",
  "`": "Backquotes are an old form of $( ). Type $( ) instead.",
};

/* ---- 1. split the line into commands and redirections ---- */
export function lex(line) {
  const segs = [{ words: [], redirs: [] }];
  let cur = "", q = "", pendingOp = null;
  const seg = () => segs.at(-1);
  const endWord = () => {
    if (!cur) return;
    if (pendingOp) { seg().redirs.push({ ...pendingOp, target: cur }); pendingOp = null; }
    else seg().words.push(cur);
    cur = "";
  };
  for (let i = 0; i < line.length; i++) {
    const c = line[i], two = line.slice(i, i + 2), three = line.slice(i, i + 3);
    if (q) { cur += c; if (c === "\\" && q === '"' && i + 1 < line.length) { cur += line[++i]; } else if (c === q) q = ""; continue; }
    if (c === "'" || c === '"') { q = c; cur += c; continue; }
    if (c === "\\" && i + 1 < line.length) { cur += c + line[++i]; continue; }
    if (c === "$" && line[i + 1] === "(") {
      /* keep $( … ) whole, even with spaces or | inside, for expansion */
      let depth = 0, j = i;
      for (; j < line.length; j++) { if (line[j] === "(") depth++; else if (line[j] === ")" && --depth === 0) break; }
      cur += line.slice(i, j + 1); i = j; continue;
    }
    if (c === "`") return { error: REFUSE["`"] };
    if (c === " " || c === "\t") { endWord(); continue; }
    if (c === "#" && !cur) return { error: "# starts a comment. This figure does not show comments." };
    if (three === "<<<") return { error: REFUSE["<<<"] };
    if (two === "<<") return { error: REFUSE["<<"] };
    if (two === "&&" || two === "||") return { error: REFUSE[two] };
    if (c === ";") return { error: REFUSE[";"] };
    if (c === "|" || c === ">" || c === "<" || c === "&") {
      /* a word of digits written against the operator is the stream's number */
      let fd = null;
      if (/^\d+$/.test(cur) && (c === ">" || c === "<")) { fd = Number(cur); cur = ""; }
      endWord();
      if (pendingOp) return { error: `${pendingOp.op} needs a file name after it.` };
      if (c === "|") {
        if (!seg().words.length) return { error: "| needs a command on each side." };
        segs.push({ words: [], redirs: [] }); continue;
      }
      if (c === "&" && line[i + 1] === ">") {
        const app = line[i + 2] === ">";
        pendingOp = { op: app ? "&>>" : "&>", fd: "both" }; i += app ? 2 : 1; continue;
      }
      if (c === "&") return { error: REFUSE["&"] };
      if (c === ">" && line[i + 1] === "&") {
        /* n>&m: n now goes wherever m goes */
        const m = /^\d+/.exec(line.slice(i + 2));
        if (!m) return { error: ">& needs a stream number after it, as in 2>&1." };
        seg().redirs.push({ op: ">&", fd: fd ?? 1, to: Number(m[0]) });
        i += 1 + m[0].length; continue;
      }
      if (c === ">") {
        const app = line[i + 1] === ">";
        pendingOp = { op: app ? ">>" : ">", fd: fd ?? 1 };
        if (app) i += 1;
        continue;
      }
      pendingOp = { op: "<", fd: fd ?? 0 };
      continue;
    }
    cur += c;
  }
  if (q) return { error: `The ${q === "'" ? "single" : "double"} quote is never closed.` };
  endWord();
  if (pendingOp) return { error: `${pendingOp.op} needs a file name after it.` };
  if (!seg().words.length) return { error: segs.length > 1 ? "| needs a command on each side." : "Type a command." };
  for (const s of segs) for (const r of s.redirs) if (r.fd !== "both" && r.fd > 2) return { error: `Stream ${r.fd} is not one of the three standard streams (0, 1, 2).` };
  return { segs };
}

/* ---- 2. the programs: lines in, lines out on 1 and 2 ---- */
const listOf = (files) => Object.keys(files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const missing = (prog, f, ls = false) => (ls ? `ls: cannot access '${f}': No such file or directory` : `${prog}: ${f}: No such file or directory`);

/* `input` is the lines arriving on stdin, or null when stdin is the keyboard.
   Each output carries `after`: how many stdin lines had arrived when it was
   written, so a figure can show grep passing lines on as they come and wc
   waiting for the end. A program that reads the keyboard `waits`. */
function runProgram(argv, input, files) {
  const [prog, ...args] = argv, out = [], err = [];
  const opts = args.filter((a) => /^-./.test(a)), rest = args.filter((a) => !/^-./.test(a));
  const N = input ? input.length : 0;
  const emit = (text, after = 0) => out.push({ text, after });
  const fail = (text) => err.push({ text, after: 0 });
  /* read the named files, or stdin; null means the keyboard */
  const readAll = (names) => {
    if (!names.length) return input === null ? null : input.slice();
    const lines = [];
    for (const f of names) { if (f in files) lines.push(...files[f]); else fail(missing(prog, f)); }
    return lines;
  };
  const onlyOpts = (ok) => { const bad = opts.find((o) => !ok.test(o)); return bad ? { refuse: `This figure does not simulate ${prog} ${bad}.` } : null; };
  switch (prog) {
    case "echo": {
      if (opts.length) { const r = onlyOpts(/^-n$/); if (r) return r; }
      const t = args.filter((a) => a !== "-n").join(" ");
      if (opts.includes("-n")) return { refuse: "echo -n leaves the line unfinished; this figure shows whole lines." };
      emit(t);
      return { out, err, reads: false };
    }
    case "ls": {
      if (opts.length) return { refuse: `This figure lists names one to a line and does not simulate ls ${opts[0]}.` };
      if (!rest.length) { listOf(files).forEach((f) => emit(f)); return { out, err, reads: false }; }
      for (const f of rest) if (!(f in files)) err.push({ text: missing("ls", f, true), after: 0 });
      rest.filter((f) => f in files).sort((a, b) => (a < b ? -1 : 1)).forEach((f) => emit(f));
      return { out, err, reads: false };
    }
    case "cat": {
      if (opts.length) return { refuse: `This figure does not simulate cat ${opts[0]}.` };
      if (!rest.length) {
        if (input === null) return { out, err, reads: true, waits: true };
        input.forEach((t, i) => emit(t, i + 1));
        return { out, err, reads: true };
      }
      for (const f of rest) { if (f in files) files[f].forEach((t) => emit(t)); else fail(missing("cat", f)); }
      return { out, err, reads: false };
    }
    case "head": {
      let n = 10;
      for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === "-n" && /^\d+$/.test(args[i + 1] ?? "")) { n = Number(args[++i]); continue; }
        if (/^-n\d+$/.test(a)) { n = Number(a.slice(2)); continue; }
        if (/^-\d+$/.test(a)) { n = Number(a.slice(1)); continue; }
        if (/^-./.test(a)) return { refuse: `This figure does not simulate head ${a}.` };
      }
      const names = args.filter((a, i) => !/^-./.test(a) && !(args[i - 1] === "-n" && /^\d+$/.test(a)));
      if (names.length > 1) return { refuse: "head with several files prints a heading for each; this figure takes one file at a time." };
      if (!names.length) {
        if (input === null) return { out, err, reads: true, waits: true };
        input.slice(0, n).forEach((t, i) => emit(t, i + 1));
        return { out, err, reads: true };
      }
      const lines = readAll(names);
      lines.slice(0, n).forEach((t) => emit(t));
      return { out, err, reads: false };
    }
    case "wc": {
      const r = onlyOpts(/^-[lwc]$/); if (r) return r;
      if (opts.length !== 1) return { refuse: "This figure simulates wc with one of -l, -w or -c; plain wc prints three counts in columns." };
      if (rest.length > 1) return { refuse: "wc with several files adds a total line; this figure takes one file at a time." };
      const count = (lines) => opts[0] === "-l" ? lines.length
        : opts[0] === "-w" ? lines.join(" ").split(/\s+/).filter(Boolean).length
        : lines.reduce((s, l) => s + new TextEncoder().encode(l).length + 1, 0);
      if (!rest.length) {
        if (input === null) return { out, err, reads: true, waits: true };
        emit(String(count(input)), N);
        return { out, err, reads: true };
      }
      if (!(rest[0] in files)) { fail(missing("wc", rest[0])); return { out, err, reads: false }; }
      emit(`${count(files[rest[0]])} ${rest[0]}`);
      return { out, err, reads: false };
    }
    case "sort": {
      const r = onlyOpts(/^-[rn]$/); if (r) return r;
      const lines = readAll(rest);
      if (lines === null) return { out, err, reads: true, waits: true };
      const num = opts.includes("-n"), rev = opts.includes("-r");
      lines.sort((a, b) => (num ? (parseFloat(a) || 0) - (parseFloat(b) || 0) || (a < b ? -1 : a > b ? 1 : 0) : a < b ? -1 : a > b ? 1 : 0));
      if (rev) lines.reverse();
      lines.forEach((t) => emit(t, rest.length ? 0 : N));
      return { out, err, reads: !rest.length };
    }
    case "grep": {
      const r = onlyOpts(/^-[vci]$/); if (r) return r;
      if (!rest.length) return { refuse: "grep needs a pattern to look for." };
      const [pat, ...names] = rest;
      if (names.length > 1) return { refuse: "grep with several files puts each file's name before its lines; this figure takes one file at a time." };
      let re;
      try { re = new RegExp(pat.replace(/[+?(){}|]/g, "\\$&"), opts.includes("-i") ? "i" : ""); }
      catch { return { refuse: `This figure cannot read the pattern ${pat}.` }; }
      const inv = opts.includes("-v"), cnt = opts.includes("-c");
      const fromStdin = !names.length;
      if (fromStdin && input === null) return { out, err, reads: true, waits: true };
      const lines = fromStdin ? input : names[0] in files ? files[names[0]] : null;
      if (lines === null) { fail(missing("grep", names[0])); return { out, err, reads: false }; }
      let c = 0;
      lines.forEach((t, i) => { if (re.test(t) !== inv) { c++; if (!cnt) emit(t, fromStdin ? i + 1 : 0); } });
      if (cnt) emit(String(c), fromStdin ? N : 0);
      return { out, err, reads: fromStdin };
    }
    case "tee": {
      /* tee copies stdin to stdout and to each file it names; it empties
         them itself when it starts, unless -a */
      const r = onlyOpts(/^-a$/); if (r) return r;
      if (input === null) return { out, err, reads: true, waits: true };
      for (const f of rest) if (!opts.includes("-a") || !(f in files)) files[f] = [];
      input.forEach((t, i) => { for (const f of rest) files[f].push(t); emit(t, i + 1); });
      return { out, err, reads: true };
    }
    default:
      return { refuse: `This figure simulates ${PROGRAMS.slice(0, -1).join(", ")} and ${PROGRAMS.at(-1)}; ${prog} is not one of them.` };
  }
}

/* the files a program opens itself, because they are among its arguments */
export function opensOf(argv) {
  const [prog, ...args] = argv;
  const plain = args.filter((a, i) => !/^-./.test(a) && !(prog === "head" && args[i - 1] === "-n" && /^\d+$/.test(a)));
  if (prog === "grep") return plain.slice(1);
  return ["cat", "wc", "sort", "head", "tee"].includes(prog) ? plain : [];
}

/* ---- 3. a whole line: set up the streams, then run ---- */
/* A sink is where a stream ends up: the keyboard (stdin only), the screen,
   a file, or a pipe to the next program. */
export function runLine(line, files0 = SETTING.files, S = SETTING) {
  const L = lex(line.trim());
  if (L.error) return { kind: "refuse", reason: L.error };
  const files = Object.fromEntries(Object.entries(files0).map(([k, v]) => [k, v.slice()]));
  const cmds = [];
  /* every command's words, expanded against the files as they are before any
     redirection of this line creates one */
  for (const s of L.segs) {
    const E = expand(s.words.join(" "), { ...S, files: listOf(files) });
    if (E.kind === "refuse") return { kind: "refuse", reason: E.reason };
    if (E.kind === "assign") return { kind: "refuse", reason: "An assignment stores a variable and runs no program; the expansion figure shows assignments." };
    cmds.push({ argv: E.argv, redirs: [] });
    for (const r of s.redirs) {
      if (r.op === ">&") { cmds.at(-1).redirs.push({ ...r }); continue; }
      const T = expand(`x ${r.target}`, { ...S, files: listOf(files) });
      if (T.kind !== "cmd" || T.argv.length !== 2) return { kind: "refuse", reason: `bash: ${r.target}: ambiguous redirect. A redirection needs exactly one file name.` };
      cmds.at(-1).redirs.push({ ...r, file: T.argv[1], raw: r.target });
    }
  }
  /* the wiring, left to right, as bash sets it up before each program starts */
  const setup = [];
  cmds.forEach((c, i) => {
    const fd = { 0: i ? { kind: "pipe", from: i - 1 } : { kind: "keyboard" }, 1: i < cmds.length - 1 ? { kind: "pipe", to: i + 1 } : { kind: "screen", term: 1 }, 2: { kind: "screen", term: 2 } };
    for (const r of c.redirs) {
      if (r.op === ">&") { fd[r.fd] = fd[r.to]; setup.push({ cmd: i, op: r.op, fd: r.fd, to: r.to, note: `${r.fd}>&${r.to}: stream ${r.fd} goes wherever ${r.to} goes now` }); continue; }
      if (r.file === "/dev/null") {
        /* the one file that keeps nothing: written lines vanish, reading gives none */
        const sink = r.op === "<" ? { kind: "null", read: true } : { kind: "null" };
        if (r.fd === "both") { fd[1] = sink; fd[2] = sink; } else fd[r.fd] = sink;
        setup.push({ cmd: i, op: r.op, fd: r.fd, note: `${r.op} /dev/null: ${r.op === "<" ? "stdin reads nothing" : "discarded"}` });
        continue;
      }
      if (r.op === "<") {
        if (!(r.file in files)) {
          /* bash stops setting up this command here: later redirections are not
             done and the program is never started. Keep the streams as they stood. */
          setup.push({ cmd: i, op: "<", file: r.file, fail: `bash: ${r.file}: No such file or directory` });
          c.fd = { ...fd, [r.fd]: { kind: "file", file: r.file, read: true, missing: true } };
          return;
        }
        fd[r.fd] = { kind: "file", file: r.file, read: true };
        setup.push({ cmd: i, op: "<", fd: r.fd, file: r.file, note: `< ${r.raw}: stdin comes from ${r.file}` });
        continue;
      }
      const existed = r.file in files, append = r.op.endsWith(">>");
      if (!existed || !append) files[r.file] = [];
      const sink = { kind: "file", file: r.file, append };
      if (r.fd === "both") { fd[1] = sink; fd[2] = sink; }
      else fd[r.fd] = sink;
      const what = r.fd === "both" ? "stdout and stderr go" : r.fd === 2 ? "stderr goes" : r.fd === 1 ? "stdout goes" : `stream ${r.fd} goes`;
      setup.push({ cmd: i, op: r.op, fd: r.fd, file: r.file, created: !existed, emptied: existed && !append,
        note: `${r.op} ${r.raw}: ${what} to ${r.file}, ${!existed ? "created" : append ? "added to the end" : "emptied first"}` });
    }
    c.fd = fd;
  });
  const failed = setup.find((s) => s.fail);
  /* run left to right; each stdout line goes on to its sink */
  const screen = [], progs = [];
  let carry = null, waited = false;
  for (let i = 0; i < cmds.length; i++) {
    const c = cmds[i];
    if (failed && failed.cmd === i) {
      /* bash reports a missing input file itself, and the program never runs */
      screen.push({ s: 2, term: 2, text: failed.fail, from: i, shell: true });
      progs.push({ argv: c.argv, fd: c.fd, ran: false, out: [], err: [], input: [] });
      carry = [];
      continue;
    }
    let input = c.fd[0].kind === "keyboard" ? null : c.fd[0].kind === "pipe" ? (carry ?? []) : c.fd[0].kind === "null" ? [] : files[c.fd[0].file].slice();
    if (waited && c.fd[0].kind === "pipe") input = null;
    const R = runProgram(c.argv, input, files);
    if (R.refuse) return { kind: "refuse", reason: R.refuse };
    const p = { argv: c.argv, fd: c.fd, ran: true, out: R.out, err: R.err, input: input ?? [], waits: !!R.waits, reads: R.reads, opens: opensOf(c.argv) };
    progs.push(p);
    if (R.waits) waited = true;
    /* errors are written as they happen, which for these programs is before their output */
    const route = (s, line) => {
      const sink = c.fd[s];
      /* `s` is the stream the program wrote on; `term` the screen connection it reached,
         which differs after 2>&1 */
      if (sink.kind === "screen") screen.push({ s, term: sink.term, text: line.text, from: i });
      else if (sink.kind === "file") files[sink.file].push(line.text);
    };
    p.err.forEach((l) => { if (c.fd[2].kind !== "pipe") route(2, l); });
    /* what goes into the pipe, in the order it was written: errors first */
    const piped = [];
    if (c.fd[2].kind === "pipe") p.err.forEach((l) => piped.push(l.text));
    p.out.forEach((l) => { if (c.fd[1].kind === "pipe") piped.push(l.text); else route(1, l); });
    carry = piped;
  }
  return { kind: "line", cmds, setup, progs, screen, files, waits: waited, changed: setup.some((s) => s.file && s.op !== "<") || progs.some((p) => p.argv[0] === "tee" && p.opens.length) };
}

/* ---- the commands that changed files, kept and replayed ---- */
export const HISTORY_MAX = 400;
/* the kept commands with this one added, if it writes a file; oldest dropped past HISTORY_MAX */
export function keepCommand(cmd, kept) {
  const R = runLine(cmd, filesAfter(kept));
  if (R.kind !== "line" || !R.changed) return null;
  const out = [...kept, cmd.trim()];
  while (out.length > 1 && out.join("; ").length > HISTORY_MAX) out.shift();
  return out;
}

/* replayed from the starting folder */
export function filesAfter(history, S = SETTING) {
  let files = S.files;
  for (const line of history) {
    const R = runLine(line, files, S);
    if (R.kind === "line") files = R.files;
  }
  return files;
}

export const PRESETS = [
  { group: "1 · Three streams", line: "ls sample001.bam", point: "With no redirection, stdout goes to the screen. ls wrote one line on stream 1." },
  { group: "1 · Three streams", line: "ls sample011.bam", point: "There is no sample011.bam. The message went out on stream 2, stderr, which also goes to the screen. On the screen the two look the same." },
  { group: "1 · Three streams", line: "ls sample001.bam sample011.bam", point: "One program, two output streams, both to the screen: one line each. The error comes first, because ls checks every name before listing any." },
  { group: "2 · Output to a file", line: "ls sample* > file_list.txt", point: "> sends stdout to the file. Nothing reaches the screen, and ls never saw > or file_list.txt: the shell removed them and connected the stream before ls started." },
  { group: "2 · Output to a file", line: "cat file_list.txt", point: "cat reads the file and writes its lines to stdout, which goes to the screen." },
  { group: "2 · Output to a file", line: 'echo "END OF FILE" >> file_list.txt', point: ">> adds to the end of the file. Run it twice and the line is there twice." },
  { group: "2 · Output to a file", line: 'echo "START" > file_list.txt', point: "> empties the file before the program even starts. The list is gone, and there is no undo." },
  { group: "3 · Errors are not output", line: "ls sample011.fastq.gz > command_out.txt", point: "The error still reached the screen. > moved stdout only, and ls wrote nothing on stdout, so command_out.txt is empty." },
  { group: "3 · Errors are not output", line: "ls sample011.fastq.gz 2> error_log.txt", point: "2> moves stream 2, stderr. Now the error is in the file and the screen stays empty." },
  { group: "3 · Errors are not output", line: "ls sample011.fastq.gz &> command_out.txt", point: "&> sends stdout and stderr to the same file." },
  { group: "3 · Errors are not output", line: "ls sample001.bam sample011.bam > out.txt 2> err.txt", point: "Each stream can go to its own file: the listing in out.txt, the error in err.txt." },
  { group: "4 · Input from a file", line: "wc -l file_list.txt", point: "wc opened the file itself, because its name was an argument, so it prints the name after the count." },
  { group: "4 · Input from a file", line: "wc -l < file_list.txt", point: "With <, the shell opens the file and connects it to stdin. wc never learns the file's name, so it prints the count alone." },
  { group: "5 · Pipes", line: "ls | wc -l", point: "| connects the stdout of ls to the stdin of wc. wc waits for the last line before it can count, then writes one line." },
  { group: "5 · Pipes", line: 'ls | grep "fastq"', point: "grep passes on each line that matches as it arrives, and drops the rest." },
  { group: "5 · Pipes", line: 'ls | grep "fastq" | wc -l', point: "Each | joins one program's stdout to the next one's stdin. All three run at once." },
  { group: "5 · Pipes", line: "ls sample011.bam | wc -l", point: "The pipe carries stdout only. The error went past wc, straight to the screen, and wc counted 0 lines." },
  { group: "6 · Set up before the program runs", line: "ls > listing.txt", point: "listing.txt is in the list. The shell created it before ls started, so ls found it." },
  { group: "6 · Set up before the program runs", line: "sort file_list.txt > file_list.txt", point: "The file is now empty. The shell emptied it for >, then sort read it. To sort a file in place, write to a new file." },
  { group: "7 · Joining and discarding streams", line: "ls sample001.bam sample011.bam > all.txt 2>&1", point: "2>&1 sends stream 2 wherever stream 1 goes at that moment. Stream 1 already went to all.txt, so both lines are in the file. It does the same as &>." },
  { group: "7 · Joining and discarding streams", line: "ls sample001.bam sample011.bam 2>&1 > out.txt", point: "The same words in another order. Redirections are done left to right: 2>&1 copied stream 1 while it still went to the screen, and only then was stream 1 moved to out.txt. The error stays on the screen." },
  { group: "7 · Joining and discarding streams", line: "ls sample011.bam 2>&1 | wc -l", point: "With 2>&1 the error goes into the pipe too, so wc counts it: 1 line. Compare ls sample011.bam | wc -l, which counts 0." },
  { group: "7 · Joining and discarding streams", line: "ls sample001.bam sample011.bam 2> /dev/null", point: "/dev/null throws away whatever is written to it. The error is gone and the listing still reaches the screen." },
  { group: "7 · Joining and discarding streams", line: "ls sample001.bam sample011.bam &> /dev/null", point: "Both streams thrown away: nothing on the screen, no file. Useful when only the exit status matters." },
  { group: "7 · Joining and discarding streams", line: "ls sample* | tee list.txt | wc -l", point: "tee writes its stdin to a file and passes it on, so the list is saved and still counted. tee is a program, not a redirection: it opens list.txt itself." },
];
