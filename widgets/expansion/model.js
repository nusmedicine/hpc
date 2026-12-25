/* expansion/model.js — the shell's expansions, in bash's order. Pure: a command
 * line and the variables set in, every step's words out. Not a shell: it handles
 * the expansions and quoting of Linux notebook 03, refuses by name what it does
 * not (pipes, redirection, ;, &, backquotes, comments), and is checked against
 * real bash in `_lab/expansion-verify.mjs`.
 *
 * A word is an array of characters, each carrying what the later steps need:
 *   q      0 unquoted, 1 inside '…' or after \, 2 inside "…"
 *   mark   the character IS quoting (' " or \), removed at the last step
 *   split  produced by an unquoted $VAR, $(…) or $((…)), so word splitting may cut it
 *   tilde  produced by ~ (bash never globs or splits that)
 *   chg    changed at the step being shown
 *   id     the character's identity: a copy keeps it, so the figure can move a
 *          character from where it was to where it is now
 *   from   for a character a step created, where it came from:
 *          { var: NAME, k } the kth letter of a variable's value,
 *          { file: f, k } the kth letter of a file name,
 *          { ids: [...] } the characters it replaced ($(…), $((…)), {1..3})
 *   col    for a typed character, its column in the line as typed
 */

export const SETTING = {
  cwd: "~/jupyterlab/notebooks/02 - Introduction to Linux/exercise/03",
  home: "/home/user",
  user: "user",
  vars: {
    HOME: "/home/user",
    MY_COURSE: "PHM5004",
    SAMPLE_ID: "001",
    NUM_FILES: "100",
    NUM_VERSIONS: "2",
    DIR: "02 - Introduction to Linux",
  },
  files: Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(3, "0"))
    .flatMap((n) => [`sample${n}.bam`, `sample${n}.fastq.gz`]),
};

export const STAGES = [
  { key: "brace", label: "Braces", detail: "{a,b} and {1..3} become several words" },
  { key: "dollar", label: "~ and $", detail: "~, $VAR, ${VAR}, $(command) and $((sum)), left to right" },
  { key: "split", label: "Word splitting", detail: "the result of an unquoted $ is cut at spaces and newlines" },
  { key: "glob", label: "Wildcards", detail: "*, ? and [ ] are replaced by the files they match" },
  { key: "quote", label: "Quotes removed", detail: "the quote characters themselves are dropped" },
];

/* the programs whose output the figure shows; any other still gets its arguments */
export const KNOWN = ["echo", "ls", "mkdir", "cd", "pwd", "whoami"];

let nextId = 0;
const ch = (c, o = {}) => ({ c, q: 0, mark: false, split: false, tilde: false, chg: false, id: nextId++, ...o });
const text = (w) => w.chars.filter((x) => !x.mark).map((x) => x.c).join("");
export const shown = (w) => w.chars.map((x) => x.c).join("");
const clone = (words) => words.map((w) => ({ ...w, chars: w.chars.map((x) => ({ ...x, chg: false, from: undefined })), fresh: false }));
const home = (S) => S.vars.HOME ?? S.home;
const cwdPath = (S) => S.cwd.replace(/^~/, home(S));

/* the index of the bracket closing the one at `i` (( or {), counting nesting; -1 if none */
function closer(s, i) {
  const open = s[i], shut = open === "(" ? ")" : "}";
  for (let d = 0, k = i; k < s.length; k++) {
    if (s[k] === open) d++;
    else if (s[k] === shut && --d === 0) return k;
  }
  return -1;
}

/* What the line is: a command, an assignment, or something this figure does not
   show, said by name. The refusals are checked on the line as typed, outside
   quotes, so echo "a|b" is fine and echo a|b is not. */
const REFUSE = {
  "|": "| is a pipe: it sends one program's output to another. Pipes are not part of expansion, so this figure does not show them.",
  ">": "> is redirection: it sends output to a file. Redirection is not part of expansion, so this figure does not show it.",
  "<": "< is redirection: it reads input from a file. Redirection is not part of expansion, so this figure does not show it.",
  ";": "; runs one command after another. This figure expands one command at a time.",
  "&": "& runs a command in the background (and && after another). This figure expands one command at a time.",
  "`": "Backquotes are the old form of $(…). Write $(…) instead.",
  "#": "# starts a comment, which the shell ignores.",
  "(": "( on its own starts a subshell. Only $( … ) and $(( … )) are shown here.",
};

export function tokenize(line) {
  const words = [];
  let cur = null, q = 0;
  const push = (c, col, o) => { (cur ??= { chars: [], fresh: false }).chars.push(ch(c, { q, col, ...o })); };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q === 1) { if (c === "'") { push(c, i, { mark: true }); q = 0; } else push(c, i); continue; }
    if (c === "$" && (line[i + 1] === "(" || line[i + 1] === "{")) {
      const j = closer(line, i + 1);
      if (j < 0) return { error: `${line[i + 1] === "(" ? "$(" : "${"} is never closed.` };
      for (let k = i; k <= j; k++) push(line[k], k);
      i = j; continue;
    }
    if (c === "\\") {
      const n = line[i + 1];
      if (n === undefined) return { error: "A \\ at the end of the line continues it on the next, which this figure does not show." };
      /* inside "…" a backslash quotes only $ ` " \ ; elsewhere it stays as itself */
      if (q === 2 && !"$`\"\\".includes(n)) { push(c, i); continue; }
      push(c, i, { mark: true }); push(n, i + 1, { q: 1 }); i++; continue;
    }
    if (q === 2) { if (c === '"') { push(c, i, { mark: true }); q = 0; } else push(c, i); continue; }
    if (c === " " || c === "\t") { if (cur) words.push(cur); cur = null; continue; }
    if (c === "'") { q = 1; push(c, i, { mark: true }); continue; }
    if (c === '"') { q = 2; push(c, i, { mark: true }); continue; }
    if (c in REFUSE && !(c === "#" && cur)) return { error: REFUSE[c] };
    if (c === ")") return { error: ") has no ( to close." };
    push(c, i);
  }
  if (q) return { error: `A ${q === 1 ? "'" : '"'} is never closed.` };
  if (cur) words.push(cur);
  return { words };
}

/* ---- 1. braces ---- */
function braceWord(w, notes) {
  const cs = w.chars;
  for (let i = 0; i < cs.length; i++) {
    const x = cs[i];
    if (x.c !== "{" || x.q || x.mark) continue;
    if (i > 0 && cs[i - 1].c === "$" && !cs[i - 1].q) continue;
    let d = 0, j = -1;
    const commas = [];
    for (let k = i; k < cs.length; k++) {
      const y = cs[k];
      if (y.q || y.mark) continue;
      if (y.c === "{") d++;
      else if (y.c === "}") { if (--d === 0) { j = k; break; } }
      else if (y.c === "," && d === 1) commas.push(k);
    }
    if (j < 0) continue;
    let alts = null;
    const ids = cs.slice(i, j + 1).map((y) => y.id);
    if (commas.length) {
      const cuts = [i, ...commas, j];
      alts = cuts.slice(0, -1).map((s, n) => cs.slice(s + 1, cuts[n + 1]).map((y) => ({ ...y })));
    } else {
      const inner = cs.slice(i + 1, j).map((y) => y.c).join("");
      let m;
      if ((m = inner.match(/^(-?\d+)\.\.(-?\d+)$/))) {
        const a = Number(m[1]), b = Number(m[2]), step = a <= b ? 1 : -1;
        const pad = /^-?0\d/.test(m[1]) || /^-?0\d/.test(m[2]) ? Math.max(m[1].length, m[2].length) : 0;
        alts = [];
        for (let v = a; step > 0 ? v <= b : v >= b; v += step) alts.push([...String(v).padStart(pad, "0")].map((c) => ch(c, { from: { ids } })));
      } else if ((m = inner.match(/^([a-zA-Z])\.\.([a-zA-Z])$/))) {
        const a = m[1].charCodeAt(0), b = m[2].charCodeAt(0), step = a <= b ? 1 : -1;
        alts = [];
        for (let v = a; step > 0 ? v <= b : v >= b; v += step) alts.push([ch(String.fromCharCode(v), { from: { ids } })]);
      } else continue;
    }
    const pat = cs.slice(i, j + 1).map((y) => y.c).join("");
    notes.push(`${pat} gives ${alts.length} words`);
    const pre = cs.slice(0, i), suf = cs.slice(j + 1);
    const out = alts.map((a) => ({ chars: [...pre.map((y) => ({ ...y })), ...a.map((y) => ({ ...y, chg: true })), ...suf.map((y) => ({ ...y }))], fresh: true }));
    return out.flatMap((o) => braceWord(o, notes) ?? [o]);
  }
  return null;
}

/* ---- 2. tilde, variables, command substitution, arithmetic ---- */
function arith(src, vars) {
  const toks = src.match(/\d+|[A-Za-z_]\w*|[-+*/%()]/g) ?? [];
  let p = 0;
  const atom = () => {
    const t = toks[p++];
    if (t === "(") { const v = sum(); p++; return v; }
    if (t === "-") return -atom();
    if (/^\d+$/.test(t)) return Number(t);
    return Number(vars[t] ?? 0) || 0;
  };
  const prod = () => {
    let v = atom();
    while (["*", "/", "%"].includes(toks[p])) {
      const o = toks[p++], r = atom();
      if ((o === "/" || o === "%") && r === 0) throw new Error("division by 0");
      v = o === "*" ? v * r : o === "/" ? Math.trunc(v / r) : v % r;
    }
    return v;
  };
  const sum = () => {
    let v = prod();
    while (["+", "-"].includes(toks[p])) { const o = toks[p++], r = prod(); v = o === "+" ? v + r : v - r; }
    return v;
  };
  return String(sum());
}

/* $(cmd): the inner command is expanded and run the same way, and what it
   prints is the value, with trailing newlines dropped */
function substitute(cmd, S, depth) {
  if (depth > 3) throw new Error("$(…) is nested too deeply to show.");
  const r = expand(cmd, S, depth + 1);
  if (r.kind !== "cmd") throw new Error(r.kind === "refuse" ? r.reason : "$(…) holding an assignment prints nothing.");
  const prog = r.argv[0];
  if (!["echo", "ls", "pwd", "whoami"].includes(prog)) throw new Error(`Inside $(…) this figure can run echo, ls, pwd and whoami, not ${prog}.`);
  /* ls writes one name per line into a pipe, not columns */
  return r.output.lines.join("\n");
}

function dollarWord(w, S, notes, used, depth, assign) {
  const cs = w.chars, out = [];
  const emit = (s, q, from, o = {}) => { [...s].forEach((c, k) => out.push(ch(c, { q, split: q === 0 && !assign, chg: true, from: { ...from, k }, ...o }))); };
  const use = (name, set) => { if (!used.some((u) => u.name === name)) used.push({ name, set }); };
  const tildeAt = (i) => cs[i].c === "~" && !cs[i].q && !cs[i].mark && (i + 1 === cs.length || cs[i + 1].c === "/" || (assign && cs[i + 1].c === ":"));
  for (let i = 0; i < cs.length; i++) {
    const x = cs[i];
    const tildeHere = i === 0 ? !assign : assign && (cs[i - 1].c === "=" || cs[i - 1].c === ":") && !cs[i - 1].q;
    if (tildeHere && tildeAt(i)) {
      emit(home(S), 0, { var: "HOME" }, { split: false, tilde: true });
      use("HOME", true); notes.push(`~ is your home directory, ${home(S)}`);
      continue;
    }
    if (x.c !== "$" || x.mark || x.q === 1 || i === cs.length - 1) { out.push({ ...x }); continue; }
    const rest = cs.slice(i + 1).map((y) => y.c).join("");
    let m;
    if (rest.startsWith("((")) {
      const j = closer(rest, 0), inner = rest.slice(2, j - 1);
      const ids = cs.slice(i, i + j + 2).map((y) => y.id);
      for (const name of inner.match(/[A-Za-z_]\w*/g) ?? []) use(name, name in S.vars);
      const v = arith(inner, S.vars);
      emit(v, x.q, { ids }); notes.push(`$((${inner})) is ${v}`); i += j + 1; continue;
    }
    if (rest.startsWith("(")) {
      const j = closer(rest, 0), cmd = rest.slice(1, j);
      const ids = cs.slice(i, i + j + 2).map((y) => y.id);
      const v = substitute(cmd, S, depth);
      emit(v, x.q, { ids });
      const lines = v.split("\n").length;
      notes.push(`$(${cmd}) is what ${cmd.trim().split(/\s+/)[0]} prints${lines > 1 ? `: ${lines} lines` : `: ${v}`}`);
      i += j + 1; continue;
    }
    if (rest.startsWith("{")) {
      const j = closer(rest, 0), name = rest.slice(1, j), v = S.vars[name];
      if (!/^[A-Za-z_]\w*$/.test(name)) throw new Error(`\${${name}} is not a variable name this figure can show.`);
      emit(v ?? "", x.q, { var: name }); use(name, v !== undefined);
      notes.push(v === undefined ? `\${${name}} is not set, so it is nothing` : `\${${name}} is ${v}`);
      i += j + 1; continue;
    }
    if ((m = rest.match(/^[A-Za-z_]\w*/))) {
      const name = m[0], v = S.vars[name];
      emit(v ?? "", x.q, { var: name }); use(name, v !== undefined);
      notes.push(v === undefined ? `$${name} is not set, so it is nothing` : `$${name} is ${v}`);
      i += name.length; continue;
    }
    out.push({ ...x });
  }
  return { chars: out, fresh: false };
}

/* ---- 3. word splitting ---- */
function splitWord(w, notes) {
  if (w.chars.length === 0) { notes.push("a word that came to nothing is dropped"); return []; }
  const fields = [];
  let cur = [], cut = false;
  for (const x of w.chars) {
    if (x.split && /\s/.test(x.c)) { cut = true; if (cur.length) fields.push(cur); cur = []; }
    else cur.push(x);
  }
  if (cur.length) fields.push(cur);
  if (!cut) return [w];
  notes.push(`${shown(w).replace(/\n/g, " ").slice(0, 28)}${shown(w).length > 28 ? "…" : ""} is cut into ${fields.length} word${fields.length === 1 ? "" : "s"}`);
  return fields.map((f) => ({ chars: f, fresh: true }));
}

/* ---- 4. wildcards ---- */
function globWord(w, S, notes) {
  const cs = w.chars.filter((x) => !x.mark);
  const live = (x) => !x.q && !x.tilde;
  if (!cs.some((x) => live(x) && "*?[".includes(x.c))) return [w];
  let re = "";
  for (let i = 0; i < cs.length; i++) {
    const x = cs[i];
    if (live(x) && x.c === "*") re += "[^/]*";
    else if (live(x) && x.c === "?") re += "[^/]";
    else if (live(x) && x.c === "[") {
      const j = cs.findIndex((y, k) => k > i + 1 && y.c === "]");
      if (j < 0) { re += "\\["; continue; }
      re += "[" + cs.slice(i + 1, j).map((y) => y.c.replace(/[\\\]]/g, "\\$&")).join("").replace(/^!/, "^") + "]";
      i = j;
    } else re += x.c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  const rx = new RegExp(`^${re}$`), hits = S.files.filter((f) => rx.test(f)).sort();
  if (!hits.length) { notes.push(`${text(w)} matches no file, so it is passed on as it is`); return [w]; }
  notes.push(`${text(w)} matches ${hits.length} file${hits.length > 1 ? "s" : ""}`);
  return hits.map((f) => ({ chars: [...f].map((c, k) => ch(c, { chg: true, from: { file: f, k } })), fresh: true, file: f }));
}

/* ---- 5. quote removal ---- */
function quoteWord(w, notes) {
  if (!w.chars.some((x) => x.mark)) return w;
  notes.push(`${shown(w).replace(/\n/g, " ").slice(0, 34)}${shown(w).length > 34 ? "…" : ""} loses its quotes`);
  return { ...w, chars: w.chars.filter((x) => !x.mark), fresh: true };
}

/* An assignment is NAME=value as the only word: bash expands ~ and $ in the
   value and removes quotes, but does not brace-expand, split or glob it. */
const isAssign = (words) => words.length >= 1 && /^[A-Za-z_]\w*=/.test(text({ chars: words[0].chars.slice(0, words[0].chars.findIndex((x) => x.c === "=") + 1) }))
  && words[0].chars.slice(0, words[0].chars.findIndex((x) => x.c === "=")).every((x) => !x.q && !x.mark);

export function expand(line, S = SETTING, depth = 0) {
  if (depth === 0) nextId = 0;
  const tk = tokenize(line);
  if (tk.error) return { kind: "refuse", reason: tk.error, typed: [] };
  const typed = tk.words;
  if (!typed.length) return { kind: "refuse", reason: "Type a command.", typed };
  const assign = isAssign(typed);
  if (assign && typed.length > 1) return { kind: "refuse", reason: "An assignment before a command sets the variable for that command only. This figure shows an assignment on its own line.", typed };
  const stages = [];
  let words = typed, used = [];
  try {
    for (const st of STAGES) {
      const notes = [], before = clone(words);
      let next;
      if (st.key === "brace") next = assign ? before : before.flatMap((w) => braceWord(w, notes) ?? [w]);
      if (st.key === "dollar") next = before.map((w) => dollarWord(w, S, notes, used, depth, assign));
      if (st.key === "split") next = assign ? before : before.flatMap((w) => splitWord(w, notes));
      if (st.key === "glob") next = assign ? before : before.flatMap((w) => globWord(w, S, notes));
      if (st.key === "quote") next = before.map((w) => quoteWord(w, notes));
      const skipped = assign && st.key !== "dollar" && st.key !== "quote";
      stages.push({ ...st, words: next, notes: skipped ? ["not done for an assignment"] : notes, changed: !skipped && notes.length > 0, used: st.key === "dollar" ? used : [] });
      words = next;
    }
  } catch (e) {
    return { kind: "refuse", reason: e.message, typed };
  }
  const argv = words.map(text);
  const matched = stages[3].words.filter((w) => w.file).map((w) => w.file);
  if (assign) {
    const s = argv[0], k = s.indexOf("=");
    return { kind: "assign", typed, stages, argv, matched, name: s.slice(0, k), value: s.slice(k + 1) };
  }
  return { kind: "cmd", typed, stages, argv, matched, output: run(argv, S) };
}

/* what the program then does with the words it was given */
export function run(argv, S = SETTING) {
  const [cmd, ...args] = argv;
  if (cmd === "echo") return { lines: [args.join(" ")].flatMap((s) => s.split("\n")), note: "" };
  if (cmd === "pwd") return { lines: [cwdPath(S)], note: "" };
  if (cmd === "whoami") return { lines: [S.user], note: "" };
  if (cmd === "ls") {
    const opts = args.filter((a) => a.startsWith("-") && a.length > 1), names = args.filter((a) => !opts.includes(a));
    if (!names.length) return { lines: [...S.files].sort(), note: opts.length ? `options (${opts.join(" ")}) are not simulated` : "" };
    const err = [], ok = [];
    for (const a of names) (S.files.includes(a) ? ok : err).push(a);
    return {
      lines: [...err.map((a) => `ls: cannot access '${a}': No such file or directory`), ...ok.sort()],
      errors: err.length,
      note: opts.length ? `options (${opts.join(" ")}) are not simulated` : "",
    };
  }
  if (cmd === "mkdir") {
    if (!args.length) return { lines: ["mkdir: missing operand"], errors: 1, note: "" };
    return { lines: [], note: `no output; it makes ${args.length} director${args.length === 1 ? "y" : "ies"}` };
  }
  if (cmd === "cd") {
    if (args.length > 1) return { lines: ["bash: cd: too many arguments"], errors: 1, note: "" };
    return { lines: [], note: `no output; the shell is now in ${args[0] ?? home(S)}` };
  }
  if (/^[A-Za-z_]\w*$/.test(cmd) && args[0] === "=") {
    return { lines: [`bash: ${cmd}: command not found`], errors: 1, note: `with spaces around =, the shell reads ${cmd} as the name of a program` };
  }
  return { lines: [], note: `this figure shows output only for ${KNOWN.join(", ")}; the boxes above are what ${cmd} would receive` };
}

/* The examples, in teaching order: one idea per group, each building on the
   last. `point` is what to notice, shown only once the run has finished, so a
   student predicts first and is told after. */
export const PRESETS = [
  { group: "1 · Words and arguments", line: "echo Hello   world", point: "The shell cuts the line into words at spaces, however many there are. echo receives two words and prints them with one space between." },
  { group: "1 · Words and arguments", line: 'echo "Hello   world"', point: "Quotes keep the spaces inside one word. echo receives one argument, spaces and all." },
  { group: "1 · Words and arguments", line: "ls sample001.bam sample002.bam", point: "Nothing to expand: ls receives exactly the names you typed. The next examples type less and let the shell write the names." },
  { group: "2 · Wildcards", line: "ls *.bam", point: "ls never sees the *. The shell replaced it with the ten file names that match, before ls ran." },
  { group: "2 · Wildcards", line: "ls sample00?.fastq.gz", point: "? matches exactly one character, so sample010.fastq.gz, with two characters there, is left out." },
  { group: "2 · Wildcards", line: "ls sample00[1-3].*", point: "[1-3] matches one character from the range; * matches the rest." },
  { group: "2 · Wildcards", line: "ls *.txt", point: "No file matches, so the shell passes *.txt on unchanged, and ls looks for a file named *.txt." },
  { group: "3 · Braces", line: "mkdir sample{01..10}", point: "Braces write out text. The ten names are made before any of these directories exists." },
  { group: "3 · Braces", line: "ls sample{009..012}.bam", point: "Braces never look in the directory, so they can make names of files that do not exist: two of these four." },
  { group: "3 · Braces", line: "ls *.{bam,txt}", point: "Braces come first and make two wildcards. Then *.bam matches ten files and *.txt matches none." },
  { group: "4 · Variables", line: "echo $MY_COURSE", point: "The shell replaced $MY_COURSE with its value. echo received PHM5004 and never saw the $." },
  { group: "4 · Variables", line: "echo $SAMPLE_ID_001.fastq.gz", point: "A name runs on through letters, digits and _, so the shell looked up SAMPLE_ID_001, which is not set, and put nothing." },
  { group: "4 · Variables", line: "echo ${SAMPLE_ID}_001.fastq.gz", point: "Braces mark where the name ends, so SAMPLE_ID is looked up and _001 stays as text." },
  { group: "4 · Variables", line: "OUTDIR=~/results/$MY_COURSE", point: "An assignment runs no program. The shell keeps the value; type echo $OUTDIR to use it." },
  { group: "4 · Variables", line: "MY_COURSE = PHM5004", point: "With spaces around =, the shell reads three words: a program called MY_COURSE with two arguments. An assignment has no spaces." },
  { group: "5 · Home, commands and sums", line: "echo ~", point: "~ is replaced by your home directory, which is the value of HOME." },
  { group: "5 · Home, commands and sums", line: 'echo "The current user is $(whoami)"', point: "$( ) runs the command inside it and puts what it prints in its place." },
  { group: "5 · Home, commands and sums", line: "echo $((NUM_FILES * NUM_VERSIONS))", point: "$(( )) does whole-number arithmetic. Inside it, variable names need no $." },
  { group: "6 · Quotes", line: "echo $MY_COURSE - HPC for Precision Medicine", point: "Unquoted, this is six arguments. echo joins them with single spaces, so it prints the same as the quoted line; only the count differs." },
  { group: "6 · Quotes", line: 'echo "$MY_COURSE - HPC for Precision Medicine"', point: "Inside double quotes $ still expands, but everything stays one word." },
  { group: "6 · Quotes", line: "echo '$MY_COURSE - HPC for Precision Medicine'", point: "Inside single quotes nothing expands, not even $." },
  { group: "6 · Quotes", line: 'echo "*.bam" *.bam', point: "A quoted * is an ordinary character. Only the unquoted *.bam matched files." },
  { group: "7 · Spaces inside values", line: "cd ~/jupyterlab/notebooks/02 - Introduction to Linux", point: "Typed bare, the folder name is five words, and cd accepts only one." },
  { group: "7 · Spaces inside values", line: "cd ~/jupyterlab/notebooks/'02 - Introduction to Linux'", point: "Quoted, the folder name is one word." },
  { group: "7 · Spaces inside values", line: "cd ~/jupyterlab/notebooks/$DIR", point: "The value of $DIR holds spaces. An unquoted value is split at its spaces after it is expanded, so cd again receives five words." },
  { group: "7 · Spaces inside values", line: 'cd ~/jupyterlab/notebooks/"$DIR"', point: "Quote a variable whose value may hold spaces: it stays one word." },
  { group: "7 · Spaces inside values", line: "echo $(ls *.bam)", point: "ls prints one name per line. Unquoted, the output is split at the line breaks into ten words." },
  { group: "7 · Spaces inside values", line: 'echo "$(ls *.bam)"', point: "Quoted, the output stays one word, line breaks and all, so echo prints ten lines." },
];

/* ---- the variables a student has set ----
   Kept as the assignments themselves, in the order they were run, joined with
   "; " in one text parameter, so the link reproduces them and a later
   assignment can use an earlier one (OUTDIR=$HOME/x, then LOG=$OUTDIR/log). */
export const VARS_MAX = 240;

/* split at ; outside quotes; an assignment cannot hold an unquoted ; anyway */
export function splitVars(s) {
  const out = [];
  let cur = "", q = "";
  for (const c of s ?? "") {
    if (q) { if (c === q) q = ""; cur += c; continue; }
    if (c === "'" || c === '"') { q = c; cur += c; continue; }
    if (c === ";") { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/* the variables after running the assignments in order, from the setting's */
export function envOf(list, S = SETTING) {
  let vars = { ...S.vars };
  for (const line of list) {
    const r = expand(line, { ...S, vars });
    if (r.kind === "assign") vars = { ...vars, [r.name]: r.value };
  }
  return vars;
}

export function isAssignment(line) {
  return expand(line).kind === "assign";
}

/* The assignment just entered is the last one kept; it is shown expanding
   against the variables as they were before it, and lands at the end. */
export function scene(cmd, varsText, S = SETTING) {
  const list = splitVars(varsText), line = (cmd ?? "").trim();
  const own = isAssignment(line) && list.at(-1) === line;
  const before = envOf(own ? list.slice(0, -1) : list, S);
  const E = expand(line, { ...S, vars: before });
  const after = E.kind === "assign" ? { ...before, [E.name]: E.value } : before;
  return { E, before, after, list };
}

/* what entering `cmd` does to the kept assignments: an assignment moves to the end */
export function keepAssignment(cmd, varsText) {
  const line = (cmd ?? "").trim();
  if (!isAssignment(line)) return null;
  const list = splitVars(varsText).filter((l) => l !== line);
  list.push(line);
  while (list.length > 1 && list.join("; ").length > VARS_MAX) list.shift();
  return list.join("; ");
}
