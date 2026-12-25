/* texttools/model.js — the model of widget 15, "Text Pipelines: Sort, Uniq
   and Cut" (Linux notebook 05, sections 1-3).

   A pipeline is run one program at a time on fixed files. For every line a
   program writes, the model records which of its input lines it came from
   (`src`), which is what the figure draws as ribbons: a sort crosses them, uniq
   joins only neighbours, head drops the rest, wc gathers them all. It also
   records which characters of each input line the program looked at (`marks`),
   so the figure can show the key a sort compared or the fields cut kept.

   The semantics are GNU coreutils 8.32 and grep in the C locale, checked
   against Git Bash; the files are chosen so the course server's en_US.UTF-8
   collation gives the same order. Pure: no DOM, no randomness. */

const T = "\t";
const row = (...f) => f.join(T);
const META = [
  ["PatientID", "Tissue", "Condition", "FastqFile", "ReadCount"],
  /* the notebook's four rows, in its order, then four more so that the read
     counts differ in length (text order and number order disagree) and each
     condition and tissue repeats away from its neighbours */
  ["P001", "Lung", "Control", "P001_Lung_Control.fastq", "2000000"],
  ["P003", "Liver", "Disease", "P003_Liver_Disease.fastq", "3500000"],
  ["P002", "Lung", "Disease", "P002_Lung_Disease.fastq", "1500000"],
  ["P004", "Liver", "Control", "P004_Liver_Control.fastq", "4000000"],
  ["P005", "Blood", "Disease", "P005_Blood_Disease.fastq", "950000"],
  ["P007", "Lung", "Disease", "P007_Lung_Disease.fastq", "12500000"],
  ["P006", "Blood", "Control", "P006_Blood_Control.fastq", "800000"],
  ["P008", "Liver", "Disease", "P008_Liver_Disease.fastq", "2750000"],
];
const DUP = [
  ["PatientID", "Tissue", "Condition", "FastqFile"],
  ["P001", "Lung", "Control", "P001_Lung_Control.fastq"],
  ["P001", "Lung", "Control", "P001_Lung_Control.fastq"],
  ["P002", "Lung", "Disease", "P002_Lung_Disease.fastq"],
  ["P003", "Liver", "Disease", "P003_Liver_Disease.fastq"],
  ["P003", "Liver", "Disease", "P003_Liver_Disease.fastq"],
];

export const FILES = {
  "sample_metadata.tsv": META.map((f) => row(...f)),
  "sample_metadata.csv": META.map((f) => f.join(",")),
  "duplicate_samples.tsv": DUP.map((f) => row(...f)),
};
/* the first line of each file is its header; the figure tags every line made
   from it, so a header sorted into the data, or counted, can be seen */
export const HEADER = new Set(Object.keys(FILES));

export const PROGRAMS = ["cat", "head", "tail", "sort", "uniq", "cut", "grep", "wc"];
export const MAX_STAGES = 6;               // programs in one pipeline; the strip fits them

/* ---- the command line ---- */

/* Split into programs at |, and each into words, with '…' and "…" quoting and
   a backslash escaping one character outside single quotes. Returns
   { stages: [[word…]…] } or { refuse }. */
export function parse(line) {
  const stages = [[]];
  let word = null, i = 0;
  const end = () => { if (word !== null) { stages.at(-1).push(word); word = null; } };
  while (i < line.length) {
    const c = line[i];
    if (c === " " || c === "\t") { end(); i++; continue; }
    if (c === "|") {
      end();
      if (line[i + 1] === "|") return { refuse: "|| runs a second command if the first fails; this figure shows pipes, a single |." };
      if (!stages.at(-1).length) return { refuse: "A | needs a program on each side." };
      stages.push([]); i++; continue;
    }
    if (c === "<" || c === ">" || c === "&" || c === ";") {
      return { refuse: `${c === "<" || c === ">" ? "Redirection" : c === ";" ? "A ;" : "An &"} is not shown here; join programs with |.` };
    }
    if (c === "$" || c === "`" || c === "*" || c === "?" || c === "~") {
      return { refuse: `${c} would be expanded by the shell; this figure starts after expansion. Type the file name in full.` };
    }
    if (c === "'") {
      const j = line.indexOf("'", i + 1);
      if (j < 0) return { refuse: "A quote is not closed." };
      word = (word ?? "") + line.slice(i + 1, j); i = j + 1; continue;
    }
    if (c === '"') {
      let j = i + 1, s = "";
      while (j < line.length && line[j] !== '"') {
        if (line[j] === "\\" && '"\\$`'.includes(line[j + 1] ?? "")) { s += line[j + 1]; j += 2; } else s += line[j++];
      }
      if (j >= line.length) return { refuse: "A quote is not closed." };
      word = (word ?? "") + s; i = j + 1; continue;
    }
    if (c === "\\") { word = (word ?? "") + (line[i + 1] ?? ""); i += 2; continue; }
    word = (word ?? "") + c; i++;
  }
  end();
  if (!stages.at(-1).length) return { refuse: stages.length > 1 ? "A | needs a program on each side." : "Type a command." };
  return { stages };
}

/* ---- the programs ---- */

/* A line is { text, src: [input indices], hdr }. `marks` per input line is a
   list of [from, to) character ranges the program read to decide. */
const L = (text, src, hdr) => ({ text, src, hdr });
const fail = (prog, msg) => ({ err: [`${prog}: ${msg}`] });
const usage = (prog, msg) => ({ err: [`${prog}: ${msg}`, `Try '${prog} --help' for more information.`] });

/* Short options: "-nr" is -n -r; an option that takes a value takes the rest
   of its word or the next word. Returns { opts: [[letter, value]…], args } or
   { bad }. */
function getopts(argv, withValue, allowed) {
  const opts = [], args = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") { args.push(...argv.slice(i + 1)); break; }
    if (a.length < 2 || a[0] !== "-") { args.push(a); continue; }
    if (a.startsWith("--")) return { bad: a };
    for (let j = 1; j < a.length; j++) {
      const o = a[j];
      if (!allowed.includes(o) && !withValue.includes(o)) return { bad: `-${o}` };
      if (withValue.includes(o)) {
        const v = j + 1 < a.length ? a.slice(j + 1) : argv[++i];
        if (v === undefined) return { missing: o };
        opts.push([o, v]); break;
      }
      opts.push([o, true]);
    }
  }
  return { opts, args };
}

/* head and tail: -n N, -N, and for tail -n +N (from line N on) */
function count(prog, argv) {
  /* -3 is short for -n 3, but not when it is the value of a -n before it */
  const norm = argv.map((a, i) => (/^-\d+$/.test(a) && argv[i - 1] !== "-n" ? `-n${a.slice(1)}` : a));
  const g = getopts(norm, ["n"], []);
  if (g.bad) return { refuse: `This figure's ${prog} knows -n only.` };
  if (g.missing) return { error: usage(prog, "option requires an argument -- 'n'") };
  let n = 10, from = false;
  for (const [, v] of g.opts) {
    const m = /^([+-]?)(\d+)$/.exec(v);
    if (!m) return { error: fail(prog, `invalid number of lines: '${v}'`) };
    if (m[1] === "-") return { refuse: `${prog} -n -N (all but the last N) is not shown here.` };
    n = Number(m[2]); from = m[1] === "+";
  }
  if (from && prog === "head") return { error: fail(prog, `invalid number of lines: '+${n}'`) };
  return { n, from, args: g.args };
}

function runHead(argv) {
  const o = count("head", argv);
  if (!o.n && o.n !== 0) return o;
  return { o, run: (inp) => ({ out: inp.slice(0, o.n).map((l, i) => L(l.text, [i], l.hdr)) }) };
}
function runTail(argv) {
  const o = count("tail", argv);
  if (!o.n && o.n !== 0) return o;
  return {
    o, run: (inp) => {
      const start = o.from ? Math.max(0, o.n - 1) : Math.max(0, inp.length - o.n);
      return { out: inp.slice(start).map((l, i) => L(l.text, [start + i], l.hdr)) };
    },
  };
}
function runCat(argv) {
  const g = getopts(argv, [], []);
  if (g.bad) return { refuse: "This figure's cat takes file names only." };
  return { o: { args: g.args }, run: (inp) => ({ out: inp.map((l, i) => L(l.text, [i], l.hdr)) }) };
}

/* ---- sort, as GNU sort 8.32 does it ---- */

/* Fields without -t: each field begins with the blanks before it, so field 2
   of "a\tb" is "\tb". With -t, the separator is not part of any field. */
function fieldStarts(s, t) {
  const starts = [0], ends = [];
  if (t !== null) {
    for (let i = 0; i < s.length; i++) if (s[i] === t) { ends.push(i); starts.push(i + 1); }
  } else {
    let i = 0;
    while (i < s.length) {
      while (i < s.length && (s[i] === " " || s[i] === "\t")) i++;
      while (i < s.length && s[i] !== " " && s[i] !== "\t") i++;
      if (i < s.length) { ends.push(i); starts.push(i); }
    }
  }
  ends.push(s.length);
  return { starts, ends };
}
/* the [from, to) characters a key covers on one line */
function keySpan(s, k, t) {
  const { starts, ends } = fieldStarts(s, t);
  if (k.f1 > starts.length) return [s.length, s.length];
  let a = starts[k.f1 - 1];
  if (k.b) while (a < s.length && (s[a] === " " || s[a] === "\t")) a++;
  let b = k.f2 ? (k.f2 > ends.length ? s.length : ends[k.f2 - 1]) : s.length;
  return [a, Math.max(a, b)];
}
/* -n: leading blanks, an optional minus, digits and one decimal point; a line
   with no number counts as 0 */
function numberOf(s) {
  const m = /^[ \t]*(-?(\d+\.?\d*|\.\d+))/.exec(s);
  return m ? Number(m[1]) : 0;
}
const byteCmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function runSort(argv) {
  const g = getopts(argv, ["k", "t"], ["n", "r", "u", "b", "s"]);
  if (g.bad) return { refuse: `This figure's sort knows -k, -n, -r, -t, -u, -b and -s, not ${g.bad}.` };
  if (g.missing) return { error: usage("sort", `option requires an argument -- '${g.missing}'`) };
  const glob = { n: false, r: false, b: false }, keys = [];
  let t = null, u = false, s = false;
  for (const [o, v] of g.opts) {
    if (o === "n" || o === "r" || o === "b") glob[o] = true;
    else if (o === "u") u = true;
    else if (o === "s") s = true;
    else if (o === "t") {
      if (v.length !== 1) return { error: fail("sort", v.length ? "multi-character tab '" + v + "'" : "empty tab") };
      t = v;
    } else if (o === "k") {
      const m = /^(\d+)([a-z]*)(?:,(\d+)([a-z]*))?$/.exec(v);
      if (!m) {
        if (/\./.test(v)) return { refuse: "Character positions in -k (-k2.3) are not shown here." };
        return { error: fail("sort", `invalid number at field start: invalid count at start of '${v}'`) };
      }
      const flags = (m[2] ?? "") + (m[4] ?? "");
      if (/[^nrb]/.test(flags)) return { refuse: `This figure's sort keys know n, r and b, not ${flags.replace(/[nrb]/g, "")}.` };
      if (Number(m[1]) === 0) return { error: fail("sort", "field number is zero: invalid field specification '" + v + "'") };
      /* a key with any ordering letter of its own ignores the global ones;
         this is why `sort -n -k5r` sorts column 5 as text */
      const own = /[nr]/.test(flags);
      keys.push({ f1: Number(m[1]), f2: m[3] ? Number(m[3]) : 0, n: own ? flags.includes("n") : glob.n, r: own ? flags.includes("r") : glob.r, b: flags.includes("b") || (!own && glob.b), own, spec: v });
    }
  }
  /* globals given after a -k still apply to keys without letters of their own */
  for (const k of keys) if (!k.own) { k.n = glob.n; k.r = glob.r; k.b = k.b || glob.b; }
  return {
    o: { keys, glob, t, u, s, args: g.args },
    run: (inp) => {
      const ks = keys.length ? keys : [{ f1: 1, f2: 0, n: glob.n, r: glob.r, b: glob.b, whole: true }];
      const spans = inp.map((l) => ks.map((k) => (k.whole ? [0, l.text.length] : keySpan(l.text, k, t))));
      const cmpKeys = (i, j) => {
        for (let q = 0; q < ks.length; q++) {
          const k = ks[q];
          const a = inp[i].text.slice(...spans[i][q]), b = inp[j].text.slice(...spans[j][q]);
          let c = k.n ? Math.sign(numberOf(a) - numberOf(b)) : byteCmp(a, b);
          if (c) return k.r ? -c : c;
        }
        return 0;
      };
      const cmp = (i, j) => {
        const c = cmpKeys(i, j);
        if (c || s || u) return c;
        /* last resort: the whole line as bytes, reversed only by a global -r */
        const d = byteCmp(inp[i].text, inp[j].text);
        return glob.r ? -d : d;
      };
      let order = inp.map((_, i) => i).sort((i, j) => cmp(i, j) || i - j);
      if (u) order = order.filter((i, q) => q === 0 || cmpKeys(order[q - 1], i) !== 0);
      return {
        out: order.map((i) => L(inp[i].text, [i], inp[i].hdr)),
        marks: spans.map((sp) => (keys.length ? sp : [])),
      };
    },
  };
}

/* ---- uniq: compares each line with the one before it, and nothing else ---- */
function runUniq(argv) {
  const g = getopts(argv, [], ["c", "d", "u", "i"]);
  if (g.bad) return { refuse: `This figure's uniq knows -c, -d, -u and -i, not ${g.bad}.` };
  if (g.args.length > 1) return { refuse: "uniq with an output file is not shown here." };
  const f = Object.fromEntries(g.opts);
  return {
    o: { ...f, args: g.args },
    run: (inp) => {
      const same = (a, b) => (f.i ? a.toLowerCase() === b.toLowerCase() : a === b);
      const groups = [];
      inp.forEach((l, i) => {
        const last = groups.at(-1);
        if (last && same(inp[last[0]].text, l.text)) last.push(i); else groups.push([i]);
      });
      const kept = groups.filter((gr) => (f.d ? gr.length > 1 : f.u ? gr.length === 1 : true));
      return {
        out: kept.map((gr) => L((f.c ? String(gr.length).padStart(7) + " " : "") + inp[gr[0]].text, gr, gr.some((i) => inp[i].hdr))),
        groups,
      };
    },
  };
}

/* ---- cut: the fields listed, always in their order in the line ---- */
function parseList(v) {
  const parts = v.split(",");
  const ranges = [];
  for (const p of parts) {
    const m = /^(\d*)(-?)(\d*)$/.exec(p);
    if (!m || (!m[1] && !m[3])) return null;
    const a = m[1] ? Number(m[1]) : 1, b = m[2] ? (m[3] ? Number(m[3]) : Infinity) : a;
    if (a === 0 || b === 0) return 0;
    ranges.push([a, b]);
  }
  return (n) => ranges.some(([a, b]) => n >= a && n <= b);
}
function runCut(argv) {
  const g = getopts(argv, ["f", "d", "c"], ["s"]);
  if (g.bad) return { refuse: `This figure's cut knows -f, -d, -c and -s, not ${g.bad}.` };
  if (g.missing) return { error: usage("cut", `option requires an argument -- '${g.missing}'`) };
  const f = Object.fromEntries(g.opts);
  if (!f.f && !f.c) return { error: usage("cut", "you must specify a list of bytes, characters, or fields") };
  if (f.f && f.c) return { error: usage("cut", "only one type of list may be specified") };
  if (f.d !== undefined && f.d.length !== 1) return { error: usage("cut", "the delimiter must be a single character") };
  if (f.d !== undefined && !f.f) return { error: usage("cut", "an input delimiter may be specified only when operating on fields") };
  const pick = parseList(f.f ?? f.c);
  if (pick === 0) return { error: usage("cut", f.f ? "fields are numbered from 1" : "byte/character positions are numbered from 1") };
  if (!pick) return { error: usage("cut", `invalid field value '${f.f ?? f.c}'`) };
  const d = f.d ?? T;
  return {
    o: { ...f, d, args: g.args },
    run: (inp) => {
      const out = [], marks = [];
      inp.forEach((l, i) => {
        const s = l.text;
        if (f.c) {
          const keep = [...s].map((_, j) => pick(j + 1));
          marks.push(runsOf(keep));
          out.push(L([...s].filter((_, j) => keep[j]).join(""), [i], l.hdr));
          return;
        }
        if (!s.includes(d)) {
          /* a line without the delimiter is printed whole, unless -s */
          marks.push(f.s ? [] : [[0, s.length]]);
          if (!f.s) out.push(L(s, [i], l.hdr));
          return;
        }
        const fields = s.split(d), m = [];
        let at = 0;
        fields.forEach((x, j) => { if (pick(j + 1)) m.push([at, at + x.length]); at += x.length + 1; });
        marks.push(m);
        out.push(L(fields.filter((_, j) => pick(j + 1)).join(d), [i], l.hdr));
      });
      return { out, marks };
    },
  };
}
function runsOf(keep) {
  const r = [];
  keep.forEach((k, j) => { if (k) { if (r.length && r.at(-1)[1] === j) r.at(-1)[1] = j + 1; else r.push([j, j + 1]); } });
  return r;
}

/* ---- grep: a plain word, or a basic pattern with . * ^ $ and [ ] ---- */
function toRegex(p, i) {
  let s = "";
  for (let j = 0; j < p.length; j++) {
    const c = p[j];
    if (c === "\\") {
      const n = p[j + 1];
      if (n === undefined) return null;
      if ("(){}|+?".includes(n)) return { refuse: `\\${n} in a pattern is not shown here.` };
      s += /[a-zA-Z0-9]/.test(n) ? n : "\\" + n; j++;
    } else if ("+?(){}|".includes(c)) s += "\\" + c;
    else s += c;
  }
  try { return new RegExp(s, i ? "gi" : "g"); } catch { return { refuse: "The pattern is not one this figure can read." }; }
}
function runGrep(argv) {
  const g = getopts(argv, ["e"], ["v", "i", "c", "w", "n"]);
  if (g.bad) return { refuse: `This figure's grep knows -v, -i, -c, -w and -n, not ${g.bad}.` };
  const f = Object.fromEntries(g.opts);
  const args = [...g.args];
  const pat = f.e ?? args.shift();
  if (pat === undefined) return { error: { err: ["Usage: grep [OPTION]... PATTERNS [FILE]...", "Try 'grep --help' for more information."] } };
  let re = toRegex(pat, f.i);
  if (!re) return { error: fail("grep", "Trailing backslash") };
  if (re.refuse) return { refuse: re.refuse };
  /* -w: the match must not have a word character on either side */
  if (f.w) re = new RegExp(`(?<![A-Za-z0-9_])(?:${re.source})(?![A-Za-z0-9_])`, re.flags);
  return {
    o: { ...f, pat, args },
    run: (inp) => {
      const marks = inp.map((l) => [...l.text.matchAll(re)].map((m) => [m.index, m.index + m[0].length]));
      const hit = marks.map((m) => m.length > 0);
      const kept = inp.map((_, i) => i).filter((i) => hit[i] !== Boolean(f.v));
      if (f.c) return { out: [L(String(kept.length), kept, false)], marks };
      return { out: kept.map((i) => L((f.n ? `${i + 1}:` : "") + inp[i].text, [i], inp[i].hdr)), marks: f.v ? inp.map(() => []) : marks };
    },
  };
}

/* ---- wc: lines, words or characters, all gathered into one line ---- */
function runWc(argv) {
  const g = getopts(argv, [], ["l", "w", "c", "m"]);
  if (g.bad) return { refuse: `This figure's wc knows -l, -w and -c, not ${g.bad}.` };
  const f = Object.fromEntries(g.opts);
  const which = ["l", "w", "c"].filter((x) => f[x] || (x === "c" && f.m));
  if (which.length !== 1) return { refuse: "This figure's wc counts one thing at a time: give it -l, -w or -c." };
  return {
    o: { which: which[0], args: g.args },
    run: (inp, file) => {
      const n = which[0] === "l" ? inp.length
        : which[0] === "w" ? inp.reduce((s, l) => s + (l.text.match(/\S+/g) ?? []).length, 0)
        : inp.reduce((s, l) => s + new TextEncoder().encode(l.text).length + 1, 0);
      return { out: [L(file ? `${n} ${file}` : String(n), inp.map((_, i) => i), false)] };
    },
  };
}

const RUNNERS = { cat: runCat, head: runHead, tail: runTail, sort: runSort, uniq: runUniq, cut: runCut, grep: runGrep, wc: runWc };

/* ---- the pipeline ---- */

/* Run a command line. Returns { kind: "refuse", reason } or
   { kind: "run", stages: [{ argv, label, file, input, out, err, marks, groups }],
     screen }. A stage's `input` is the lines it read: its file's, or the
   previous stage's output. `label` is the program and options without the
   file name, which the figure draws as its own box. */
export function runLine(line) {
  const p = parse(line.trim());
  if (p.refuse) return { kind: "refuse", reason: p.refuse };
  if (p.stages.length > MAX_STAGES) return { kind: "refuse", reason: `At most ${MAX_STAGES} programs in one pipeline here.` };
  const stages = [];
  let prev = null;
  for (let k = 0; k < p.stages.length; k++) {
    const argv = p.stages[k], prog = argv[0];
    if (!PROGRAMS.includes(prog)) return { kind: "refuse", reason: `${prog} is not one of this figure's programs: ${PROGRAMS.join(", ")}.` };
    const r = RUNNERS[prog](argv.slice(1));
    if (r.refuse) return { kind: "refuse", reason: r.refuse };
    const st = { argv, prog, label: argv.join(" "), file: null, input: [], out: [], err: [], marks: null, groups: null };
    /* a program that stops on a bad option reads nothing: the lines waiting in
       its pipe are shown, and none goes on */
    if (r.error) {
      st.err = r.error.err; st.input = prev ?? []; st.badOption = true;
      /* a first program names its file even though it never opens it: show the
         file as its own box, as for any other first program, or the whole
         command line lands in the program's box and overflows it */
      const last = argv.at(-1);
      if (k === 0 && argv.length > 1 && !last.startsWith("-") && (last in FILES || /\.\w+$/.test(last))) {
        st.file = last;
        st.label = argv.slice(0, -1).join(" ");
      }
      stages.push(st); prev = st.out; continue;
    }
    const files = r.o.args;
    if (files.length > 1) return { kind: "refuse", reason: "One file per program here; cat can join several, but this figure shows one." };
    if (k > 0 && files.length) return { kind: "refuse", reason: `${prog} after a | reads what the program before it wrote; give the file to the first program.` };
    if (k === 0 && !files.length) return { kind: "refuse", reason: `${prog} has no file to read, so it would wait for the keyboard. Give it a file name.` };
    if (files.length) {
      const name = files[0];
      st.file = name;
      st.label = argv.filter((a, i) => !(i > 0 && a === name && i === argv.lastIndexOf(name))).join(" ");
      if (!(name in FILES)) {
        st.err = [prog === "sort" ? `sort: cannot read: ${name}: No such file or directory` : `${prog}: ${name}: No such file or directory`];
        stages.push(st); prev = st.out; continue;
      }
      st.input = FILES[name].map((text, i) => L(text, [i], HEADER.has(name) && i === 0));
    } else st.input = prev;
    const res = r.run(st.input, st.file);
    st.out = res.out; st.marks = res.marks ?? null; st.groups = res.groups ?? null;
    stages.push(st);
    prev = st.out;
  }
  const last = stages.at(-1);
  const screen = [...stages.flatMap((s) => s.err.map((text) => ({ text, err: true }))), ...last.out.map((l) => ({ text: l.text, err: false }))];
  return { kind: "run", stages, screen };
}

/* ---- the examples, in teaching order ---- */
export const PRESETS = [
  { group: "1 · Looking at a file", line: "cat sample_metadata.tsv", point: "Every line passes straight through. The first line is a header: it names the columns and is not a sample." },
  { group: "1 · Looking at a file", line: "head -n 2 sample_metadata.tsv", point: "head keeps the first 2 lines and drops the rest." },
  { group: "1 · Looking at a file", line: "tail -n +2 sample_metadata.tsv", point: "-n +2 starts at line 2, so the header is gone and only samples remain." },

  { group: "2 · Sorting", line: "sort -k1 sample_metadata.tsv", point: "The header is sorted with the data: 'Pa' comes after 'P0', so it ends up last." },
  { group: "2 · Sorting", line: "sort -k5 sample_metadata.tsv", point: "Without -n, sort compares the read counts as text, one character at a time: 12500000 comes first and 800000 last." },
  { group: "2 · Sorting", line: "sort -k5n sample_metadata.tsv", point: "With n on the key, the counts are compared as numbers. The header has no number, counts as 0 and comes first." },
  { group: "2 · Sorting", line: "sort -k5nr sample_metadata.tsv", point: "r reverses: the largest count first, and the header, as 0, now last." },
  { group: "2 · Sorting", line: "tail -n +2 sample_metadata.tsv | sort -k5nr", point: "Removing the header first leaves only samples to sort." },
  { group: "2 · Sorting", line: "sort -n -k5r sample_metadata.tsv", point: "A key with a letter of its own (r) ignores -n given before it, so column 5 is sorted as text, in reverse: 950000 comes first." },

  { group: "3 · Duplicates", line: "cat duplicate_samples.tsv", point: "P001 and P003 each appear twice, on neighbouring lines." },
  { group: "3 · Duplicates", line: "sort duplicate_samples.tsv | uniq", point: "uniq keeps one line from each run of identical neighbours." },
  { group: "3 · Duplicates", line: "sort duplicate_samples.tsv | uniq -d", point: "-d keeps only the lines that were repeated." },
  { group: "3 · Duplicates", line: "sort duplicate_samples.tsv | uniq -c", point: "-c writes how many lines each one stood for. The header is counted too." },
  { group: "3 · Duplicates", line: "tail -n +2 duplicate_samples.tsv | sort | uniq -c", point: "Without the header, only samples are counted." },

  { group: "4 · Columns", line: "cut -f1,3 sample_metadata.tsv", point: "cut keeps fields 1 and 3 of every line, split at the tabs." },
  { group: "4 · Columns", line: "cut -f1,3 -d ',' sample_metadata.csv", point: "A CSV file separates its fields with commas, so -d ',' tells cut where to split." },
  { group: "4 · Columns", line: "cut -f1,3 sample_metadata.csv", point: "Without -d, cut looks for tabs. These lines have none, so each is printed whole." },
  { group: "4 · Columns", line: "cut -f3,1 sample_metadata.tsv", point: "cut keeps fields in the order they are in the line: -f3,1 is the same as -f1,3." },

  { group: "5 · Counting with a pipeline", line: "tail -n +2 sample_metadata.tsv | cut -f3 | uniq -c", point: "uniq only compares neighbours. The conditions are not sorted, so the same condition is counted in several pieces." },
  { group: "5 · Counting with a pipeline", line: "tail -n +2 sample_metadata.tsv | cut -f3 | sort | uniq -c", point: "Sorting first puts identical lines next to each other, so uniq -c counts each condition once: 3 Control, 5 Disease." },
  { group: "5 · Counting with a pipeline", line: "cut -f3 sample_metadata.tsv | sort | uniq -c", point: "Keeping the header counts the word Condition as if it were a sample." },
  { group: "5 · Counting with a pipeline", line: "tail -n +2 sample_metadata.tsv | cut -f2 | sort | uniq -c | sort -nr", point: "A second sort -nr puts the most common tissue first." },
  { group: "5 · Counting with a pipeline", line: "grep Disease sample_metadata.tsv | wc -l", point: "grep keeps the lines that contain Disease, and wc -l counts them." },
  { group: "5 · Counting with a pipeline", line: "tail -n +2 sample_metadata.tsv | sort -k5nr | head -n 3 | cut -f1,5", point: "The three samples with the most reads: sort them, keep the first 3, then keep two columns." },
];
