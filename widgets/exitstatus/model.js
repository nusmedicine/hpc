/* exitstatus/model.js — the model of widget 19 (exit status, $?, && and ||).
 * Pure: a line of shell in, a trace out.
 *
 * It is a small shell over a fixed home directory: a handful of real commands
 * (echo true false mkdir rmdir cd ls cat grep touch rm, [[ ]] and [ ] tests,
 * NAME=value, and the is_even function), joined by && || ; and if … fi. Each
 * gives the exit status, the output and the error text that bash 5.2 and GNU
 * coreutils give in the same directory, checked case by case in
 * `_lab/exitstatus-bash.mjs` against `_lab/exitstatus-reference.json`.
 *
 * Anything it does not model is refused by name rather than guessed at. That
 * includes paths outside /home/user, except a name directly under /, where the
 * only question asked is whether you may write there (you may not).
 */

export const MAX_LINE = 120;
export const MAX_ROWS = 6;
export const MAX_CMDS = 10;
export const HOME = "/home/user";
export const START = "/home/user/project";

/* The top of a Linux file system: mkdir /etc says "File exists", mkdir /x
   "Permission denied". Nothing else outside the home directory is modelled. */
const ROOT_DIRS = ["bin", "boot", "dev", "etc", "home", "lib", "lib64", "media", "mnt", "opt", "proc", "root",
  "run", "sbin", "srv", "sys", "tmp", "usr", "var"];

export const VARIANTS = ["TP53 c.743G>A", "KRAS c.35G>T", "EGFR c.2573T>G"];

/** The directory every line starts in. perm is what this user may do. */
export function startFs() {
  const fs = new Map();
  const dir = (p, perm = "rwx") => fs.set(p, { type: "dir", perm });
  const file = (p, lines, perm = "rw-") => fs.set(p, { type: "file", perm, lines });
  dir(HOME); dir(START);
  file(`${START}/variants.txt`, VARIANTS);
  dir(`${START}/samples`);
  file(`${START}/samples/patient01.vcf`, []);
  file(`${START}/samples/patient02.vcf`, []);
  file(`${START}/reference.fa`, [">chr1"], "r--");
  return fs;
}

export const KNOWN = ["echo", "true", "false", "mkdir", "rmdir", "cd", "ls", "cat", "grep", "touch", "rm", "is_even"];
const KNOWN_SAY = "echo, true, false, mkdir, rmdir, cd, ls, cat, grep, touch, rm, is_even, [[ ]] tests and NAME=value";

class Refusal extends Error {}
const refuse = (msg) => { throw new Refusal(msg); };

/* ---------------- words ---------------- */

/* A word is a list of parts, each unquoted, "double" or 'single' quoted, so
   expansion can tell which $ to expand and which spaces split. */
function tokenize(src) {
  const toks = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t") { i += 1; continue; }
    if (c === "#") break;                                   // a comment runs to the end of the line
    if (src.startsWith("&&", i) || src.startsWith("||", i)) { toks.push({ t: "op", v: src.slice(i, i + 2), at: i, end: i + 2 }); i += 2; continue; }
    if (c === ";") {
      if (src[i + 1] === ";") refuse("bash: syntax error near unexpected token `;;'. Two semicolons belong to case, which is not drawn here.");
      toks.push({ t: "op", v: ";", at: i, end: i + 1 }); i += 1; continue;
    }
    if (src.startsWith("&>", i) || c === ">" || c === "<") refuse("Redirection is not drawn here: every command's output goes to the screen. (Redirection and pipes have a widget of their own.)");
    if (c === "|") refuse("A pipe sends one command's output into the next; this widget runs commands one after another and does not draw pipes. A pipeline's exit status is that of its last command.");
    if (c === "&") refuse("One & runs a command in the background, which is not drawn here. Two, &&, run the next command only if the last succeeded.");
    if (c === "(" || c === ")") refuse("Parentheses (a subshell, or grouping) are not drawn here.");
    if (c === "`") refuse("Command substitution is not drawn here.");
    const start = i, parts = [];
    while (i < src.length && !" \t;&|<>()`".includes(src[i])) {
      const d = src[i];
      if (src.startsWith("$(", i)) refuse(src.startsWith("$((", i) ? "Arithmetic $(( )) is not drawn here." : "Command substitution, $( ), is not drawn here.");
      if (d === "'") {
        const j = src.indexOf("'", i + 1);
        if (j < 0) refuse("A ' is never closed, so bash would wait for the rest of the line.");
        parts.push({ q: "sq", s: src.slice(i + 1, j) }); i = j + 1;
      } else if (d === '"') {
        let j = i + 1, s = "";
        while (j < src.length && src[j] !== '"') {
          if (src[j] === "\\" && '"\\$`'.includes(src[j + 1] ?? "")) { s += "\\" + src[j + 1]; j += 2; continue; }
          if (src[j] === "`" || src.startsWith("$(", j)) refuse("Command substitution is not drawn here.");
          s += src[j]; j += 1;
        }
        if (j >= src.length) refuse('A " is never closed, so bash would wait for the rest of the line.');
        parts.push({ q: "dq", s }); i = j + 1;
      } else if (d === "\\") {
        if (i + 1 >= src.length) refuse("A \\ at the end of the line continues it on the next, which is not drawn here.");
        parts.push({ q: "sq", s: src[i + 1] }); i += 2;
      } else {
        let j = i;
        while (j < src.length && !" \t;&|<>()`'\"\\".includes(src[j]) && !src.startsWith("$(", j)) j += 1;
        parts.push({ q: "none", s: src.slice(i, j) }); i = j;
      }
    }
    toks.push({ t: "word", parts, raw: src.slice(start, i), at: start, end: i });
  }
  return toks;
}

/** A word written with no quotes and no $, as keywords and command names must be. */
const plain = (w) => w.parts.length === 1 && w.parts[0].q === "none" && !w.parts[0].s.includes("$");
const lit = (w) => (plain(w) ? w.parts[0].s : null);

/* $NAME, ${NAME} and $? only. Everything else with a $ is refused by name. */
function expandStr(s, vars, dq) {
  let out = "";
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (dq && c === "\\") { out += s[i + 1]; i += 1; continue; }
    if (c !== "$") { out += c; continue; }
    const r = s.slice(i + 1);
    let m;
    if (r[0] === "?") { out += String(vars["?"]); i += 1; continue; }
    if ((m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(r))) { out += vars[m[0]] ?? ""; i += m[0].length; continue; }
    if ((m = /^\{([A-Za-z_][A-Za-z0-9_]*|\?)\}/.exec(r))) { out += m[1] === "?" ? String(vars["?"]) : vars[m[1]] ?? ""; i += m[0].length; continue; }
    if (/^[0-9#@*]/.test(r)) refuse(`$${r[0]} belongs to a script or a function's arguments. Set a variable with NAME=value and use $NAME.`);
    if (r[0] === "{") refuse("Only ${NAME} is read here. Removing and replacing parts of a value have a widget of their own.");
    if (r[0] === "$") refuse("$$, the shell's process number, is not drawn here.");
    out += "$";
  }
  return out;
}

/* A word's fields after expansion: quoted text stays whole, an unquoted
   expansion splits on spaces, and an unquoted expansion that comes to nothing
   leaves no field at all (echo $UNSET. prints "."). */
function fields(w, vars, { split = true } = {}) {
  const out = [];
  let cur = "", has = false;
  w.parts.forEach((p, n) => {
    if (p.q === "sq") { cur += p.s; has = true; return; }
    if (p.q === "dq") { cur += expandStr(p.s, vars, true); has = true; return; }
    let s = p.s;
    if (n === 0 && (s === "~" || s.startsWith("~/"))) { cur += HOME; has = true; s = s.slice(1); }
    /* the literal text between expansions never holds a space, so split only what $ brought in */
    const re = /\$(\?|[A-Za-z_][A-Za-z0-9_]*|\{[^}]*\})/g;
    let last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) { cur += s.slice(last, m.index); has = true; }
      const v = expandStr(m[0], vars, false);
      if (!split) { cur += v; has = has || v !== ""; }
      else {
        const bits = v.split(/[ \t\n]+/);
        bits.forEach((b, k) => {
          if (k > 0) { if (has) out.push(cur); cur = ""; has = false; }
          if (b) { cur += b; has = true; }
        });
      }
      last = re.lastIndex;
    }
    if (last < s.length) { cur += expandStr(s.slice(last), vars, false); has = true; }
  });
  if (has || !split) out.push(cur);
  return out;
}
const one = (w, vars) => fields(w, vars, { split: false })[0];

/* ---------------- the line ---------------- */

const STOPS = new Set(["then", "elif", "else", "fi"]);
const REFUSED_WORDS = {
  for: "Loops are not drawn here.", while: "Loops are not drawn here.", until: "Loops are not drawn here.",
  do: "Loops are not drawn here.", done: "Loops are not drawn here.",
  case: "case is not drawn here.", esac: "case is not drawn here.", select: "select is not drawn here.",
  function: "Defining a function is not drawn here; is_even is already defined.",
  local: "local only works inside a function.",
  exit: "exit would end the shell, so it is not run here.",
  return: "return only works inside a function, such as is_even.",
  "!": "A ! before a command is not drawn here. Inside [[ ]], ! turns a test round.",
  "{": "Braces (a group of commands) are not drawn here.", "}": "Braces (a group of commands) are not drawn here.",
  "[[": null, "[": null,
};

function parse(src) {
  const toks = tokenize(src);
  let i = 0, nextId = 0;
  const peek = () => toks[i];
  const isWord = (t, v) => t && t.t === "word" && lit(t) === v;
  const unexpected = (t) => refuse(t
    ? `bash: syntax error near unexpected token \`${t.t === "op" ? t.v : lit(t) ?? t.raw}'.`
    : "bash: syntax error: the line ends too soon.");

  function seq(stops) {
    const items = [];
    for (;;) {
      const t = peek();
      if (!t) break;
      if (t.t === "word" && stops.has(lit(t))) break;
      items.push(andOr());
      const u = peek();
      if (!u) break;
      if (u.t === "op" && u.v === ";") { i += 1; continue; }
      if (u.t === "word" && stops.has(lit(u))) {
        refuse(`bash reads ${lit(u)} here as an argument of the command before it. Put ; before ${lit(u)}.`);
      }
      unexpected(u);
    }
    return items;
  }
  function andOr() {
    const nodes = [{ op: null, cmd: pipe() }];
    while (peek() && peek().t === "op" && (peek().v === "&&" || peek().v === "||")) {
      const op = peek().v; i += 1;
      if (!peek() || peek().t === "op") unexpected(peek());
      nodes.push({ op, cmd: pipe() });
    }
    return { kind: "list", nodes };
  }
  function pipe() {
    const t = peek();
    if (!t || t.t === "op") unexpected(t);
    if (isWord(t, "if")) return ifClause();
    if (t.t === "word" && STOPS.has(lit(t))) unexpected(t);
    return simple();
  }
  function ifClause() {
    const at = peek().at;
    i += 1;
    const branches = [];
    let key = "if";
    for (;;) {
      const cond = seq(new Set(["then"]));
      if (!cond.length) refuse(`${key} needs a command to test before then.`);
      if (!isWord(peek(), "then")) refuse("An if needs then: if COMMAND; then COMMANDS; fi.");
      i += 1;
      const body = seq(STOPS);
      if (!body.length) refuse("then needs at least one command after it.");
      branches.push({ key, cond, body });
      if (isWord(peek(), "elif")) { i += 1; key = "elif"; continue; }
      break;
    }
    let els = null;
    if (isWord(peek(), "else")) {
      i += 1;
      els = seq(new Set(["fi"]));
      if (!els.length) refuse("else needs at least one command after it.");
    }
    if (!isWord(peek(), "fi")) refuse("An if must end with fi: if COMMAND; then COMMANDS; fi.");
    const end = peek().end;
    i += 1;
    return { kind: "if", branches, els, at, end, id: `if${nextId++}` };
  }
  function simple() {
    const words = [];
    const first = peek();
    if (isWord(first, "[[")) {
      for (;;) {
        const t = peek();
        if (!t || (t.t === "op" && t.v === ";")) refuse("[[ needs a closing ]].");
        words.push(t); i += 1;
        if (isWord(t, "]]")) break;
      }
      const t = peek();
      if (t && t.t === "word") refuse(`Nothing may follow ]] but an operator: ${t.raw} is after it.`);
    } else {
      while (peek() && peek().t === "word") { words.push(peek()); i += 1; }
    }
    const last = words[words.length - 1];
    return { kind: "cmd", id: nextId++, words, raw: src.slice(first.at, last.end), at: first.at, end: last.end };
  }

  const items = seq(new Set());
  if (i < toks.length) unexpected(toks[i]);
  return items;
}

/* Every command once, in the order written, for counting and checking. */
export function commandsOf(items) {
  const out = [];
  const walk = (it) => {
    if (it.kind === "list") it.nodes.forEach((n) => (n.cmd.kind === "if" ? walk(n.cmd) : out.push(n.cmd)));
    else if (it.kind === "if") {
      for (const b of it.branches) { b.cond.forEach(walk); b.body.forEach(walk); }
      (it.els ?? []).forEach(walk);
    }
  };
  items.forEach(walk);
  return out;
}

/* ---------------- checking each command before anything runs ---------------- */

const ASSIGN = /^([A-Za-z_][A-Za-z0-9_]*)=/;
const TEST_UNARY = new Set(["-e", "-f", "-d", "-r", "-w", "-x", "-s", "-z", "-n"]);
const TEST_BINARY = new Set(["==", "=", "!=", "-eq", "-ne", "-lt", "-le", "-gt", "-ge"]);
const GREP_FLAGS = new Set(["q", "c", "i", "v"]);
const GLOB = /[*?[]/;

function classify(cmd) {
  const w = cmd.words;
  const head = w[0];
  const a = head.parts[0];
  /* NAME=value: the = must be unquoted and the name before it plain */
  if (a.q === "none" && ASSIGN.test(a.s)) {
    if (w.length > 1) {
      refuse(`This runs ${w[1].raw} as a command, with ${ASSIGN.exec(a.s)[1]} set for that command only; ${ASSIGN.exec(a.s)[1]} itself is not set. Put quotes round a value with spaces.`);
    }
    cmd.type = "assign"; cmd.name = ASSIGN.exec(a.s)[1];
    cmd.value = { ...head, parts: [{ q: "none", s: a.s.slice(cmd.name.length + 1) }, ...head.parts.slice(1)] };
    checkGlobs([cmd.value]);
    return;
  }
  const name = lit(head);
  if (name === null) refuse(`Write the command's name out: ${head.raw} is not run here.`);
  if (w.length > 1 && lit(w[1]) === "=") refuse(`No spaces round = in an assignment: ${name}=value. With spaces, bash runs ${name} as a command.`);
  if (name in REFUSED_WORDS && REFUSED_WORDS[name]) refuse(REFUSED_WORDS[name]);
  if (name === "[[" || name === "[") {
    const close = name === "[[" ? "]]" : "]";
    if (lit(w[w.length - 1]) !== close) {
      refuse(`${name} needs a closing ${close} as its last word.${name === "[" ? " An && or || ends a [ ] test; use [[ ]] to join two tests." : ""}`);
    }
    cmd.type = "test"; cmd.double = name === "[[";
    cmd.expr = w.slice(1, -1);
    if (!cmd.expr.length) refuse(`${name} ${close} with nothing inside tests nothing.`);
    if (!cmd.double && cmd.expr.some((t) => t.t === "op")) refuse("Inside [ ], && and || end the test. Use [[ ]] to join two tests.");
    for (const t of cmd.expr) {
      if (t.t !== "word") continue;
      const s = lit(t);
      if (s === "=~") refuse("=~ (regular expressions) is not drawn here.");
      if (s === "(" || s === ")") refuse("Parentheses inside a test are not drawn here.");
    }
    checkGlobs(cmd.expr.filter((t) => t.t === "word" && !["!", "]]", "]"].includes(lit(t))));
    parseTest(cmd.expr, null);   // a test that cannot be read is refused now, not when it is reached
    return;
  }
  if (!KNOWN.includes(name)) {
    refuse(`This widget knows ${KNOWN_SAY}. ${name} is not one of them; were it unknown to bash too, bash would say "command not found" and give status 127.`);
  }
  cmd.type = name;
  const args = w.slice(1);
  checkGlobs(args);
  const opts = [];
  let k = 0;
  while (name !== "is_even" && k < args.length && lit(args[k])?.startsWith("-") && lit(args[k]).length > 1) { opts.push(lit(args[k])); k += 1; }
  const rest = args.slice(k);
  const noOpts = (what) => { if (opts.length) refuse(`${what} takes no options here: ${opts[0]} is not drawn.`); };
  switch (name) {
    case "echo": if (opts.some((o) => /^-[neE]+$/.test(o))) refuse(`echo ${opts[0]} is not drawn here; echo prints its words as they are.`); break;
    case "true": case "false": break;
    case "mkdir":
      if (opts.some((o) => o !== "-p")) refuse(`mkdir ${opts.find((o) => o !== "-p")} is not drawn here; mkdir -p is.`);
      if (!rest.length) refuse("mkdir needs the name of the directory to make.");
      cmd.p = opts.includes("-p"); break;
    case "rmdir": noOpts("rmdir"); if (!rest.length) refuse("rmdir needs the name of the directory to remove."); break;
    case "cd": noOpts("cd"); if (rest.length > 1) refuse("cd takes one directory."); break;
    case "ls": noOpts("ls"); if (rest.length > 1) refuse("This widget's ls lists one name at a time."); break;
    case "cat": noOpts("cat"); if (rest.length !== 1) refuse(rest.length ? "This widget's cat prints one file." : "cat with no file would wait for you to type."); break;
    case "grep":
      for (const o of opts) for (const f of o.slice(1)) if (!GREP_FLAGS.has(f)) refuse(`grep -${f} is not drawn here; -q, -c, -i and -v are.`);
      cmd.flags = new Set(opts.flatMap((o) => [...o.slice(1)]));
      if (rest.length < 2) refuse(rest.length ? "grep needs a file to read; with none it would wait for you to type." : "grep needs a pattern and a file.");
      if (rest.length > 2) refuse("This widget's grep reads one file.");
      if (rest[0].parts.every((p) => p.q !== "none" || !p.s.includes("$")) && !/^[A-Za-z0-9_ >:-]*$/.test(one(rest[0], {}))) {
        refuse("This widget's grep takes plain text: letters, digits, spaces, _ - > and :. Characters such as . * [ ^ $ mean something else in a grep pattern.");
      }
      break;
    case "touch": noOpts("touch"); if (!rest.length) refuse("touch needs a file name."); break;
    case "rm": noOpts("rm"); if (!rest.length) refuse("rm needs a file name."); break;
    case "is_even":
      if (rest.length !== 1) refuse("is_even takes one whole number.");
      if (plain(rest[0]) && !/^-?\d+$/.test(lit(rest[0]))) refuse(`is_even takes a whole number; ${rest[0].raw} is not one.`);
      break;
  }
  cmd.opts = opts; cmd.args = rest;
}
function checkGlobs(words) {
  for (const w of words) {
    if (w.t !== "word") continue;
    for (const p of w.parts) if (p.q === "none" && GLOB.test(p.s.replace(/\$(\?|\{[^}]*\})/g, ""))) refuse(`Wildcards are not expanded here: write the name in full, or put quotes round ${w.raw} to mean the characters themselves.`);
  }
}

/* ---------------- tests ---------------- */

/* or := and (|| and)* ; and := not (&& not)* ; not := ! not | primary.
   With vars null it only checks the shape; with vars it evaluates, short
   circuit as bash does, and says what it found. */
function parseTest(toks, ctx) {
  let i = 0;
  const peek = () => toks[i];
  const word = (t) => (t && t.t === "word" ? lit(t) ?? "\u0000" : null);
  const val = (t) => (ctx ? one(t, ctx.vars) : "");
  const facts = [];
  function or(live) {
    let v = and(live);
    while (peek()?.t === "op" && peek().v === "||") { i += 1; const r = and(live && !v); v = v || r; }
    return v;
  }
  function and(live) {
    let v = not(live);
    while (peek()?.t === "op" && peek().v === "&&") { i += 1; const r = not(live && v); v = v && r; }
    return v;
  }
  function not(live) {
    if (word(peek()) === "!") {
      i += 1;
      const at = facts.length, v = !not(live);
      if (live && facts[at]) facts[at] = { ...facts[at], neg: true };
      return v;
    }
    return primary(live);
  }
  function primary(live) {
    const t = peek();
    if (!t || t.t !== "word") refuse("A test is missing a value: something must come before and after && or ||.");
    const w = word(t);
    if (TEST_UNARY.has(w) && toks[i + 1]?.t === "word" && !TEST_BINARY.has(word(toks[i + 1]))) {
      i += 2;
      if (!ctx || !live) return false;
      const f = unary(w, val(toks[i - 1]), ctx);
      facts.push(f); return f.v;
    }
    const a = t; i += 1;
    const op = word(peek());
    if (TEST_BINARY.has(op)) {
      i += 1;
      const b = peek();
      if (!b || b.t !== "word") refuse(`${op} needs a value after it.`);
      i += 1;
      if (!ctx || !live) {
        if (op.startsWith("-") && plain(a) && !/^-?\d+$/.test(lit(a))) refuse(`${op} compares whole numbers; ${a.raw} is not one.`);
        if (op.startsWith("-") && plain(b) && !/^-?\d+$/.test(lit(b))) refuse(`${op} compares whole numbers; ${b.raw} is not one.`);
        return false;
      }
      const f = binary(op, val(a), val(b));
      facts.push(f); return f.v;
    }
    if (op && op !== "\u0000" && /^-/.test(op)) refuse(`${op} is not a test this widget reads.`);
    if (!ctx || !live) return false;
    const s = val(a);
    const f = { v: s !== "", say: s === "" ? "the value is empty" : `"${s}" is not empty`, sayNo: "the value is empty" };
    facts.push(f); return f.v;
  }
  const v = or(true);
  if (i < toks.length) refuse(`The test cannot be read at ${toks[i].t === "op" ? toks[i].v : toks[i].raw}.`);
  return { v, facts };
}

function unary(op, s, ctx) {
  if (op === "-z") return { v: s === "", say: s === "" ? "the value is empty" : `"${s}" is not empty` };
  if (op === "-n") return { v: s !== "", say: s === "" ? "the value is empty" : `"${s}" is not empty` };
  if (s === "") return { v: false, say: "the name is empty, so there is no such file" };
  const p = resolve(s, ctx.cwd, "look at");
  const e = lookup(ctx.fs, p);
  if (!e) return { v: false, say: `${s} does not exist` };
  switch (op) {
    case "-e": return { v: true, say: `${s} exists` };
    case "-f": return e.type === "file" ? { v: true, say: `${s} is a regular file` } : { v: false, say: `${s} is a directory, not a regular file` };
    case "-d": return e.type === "dir" ? { v: true, say: `${s} is a directory` } : { v: false, say: `${s} is a file, not a directory` };
    case "-r": return e.perm[0] === "r" ? { v: true, say: `${s} is readable` } : { v: false, say: `${s} is not readable` };
    case "-w": return e.perm[1] === "w" ? { v: true, say: `${s} is writable` } : { v: false, say: `${s} is not writable` };
    case "-x": return e.perm[2] === "x" ? { v: true, say: `${s} is ${e.type === "dir" ? "a directory you may enter" : "executable"}` } : { v: false, say: `${s} is not executable` };
    case "-s": return e.type === "dir" || e.lines.length ? { v: true, say: `${s} is not empty` } : { v: false, say: `${s} is empty` };
  }
  return { v: false, say: "" };
}
const INT_SAY = { "-eq": "equal to", "-lt": "less than", "-le": "less than or equal to", "-gt": "greater than", "-ge": "greater than or equal to" };
function binary(op, a, b) {
  if (op === "==" || op === "=") return a === b ? { v: true, say: `"${a}" and "${b}" are the same` } : { v: false, say: `"${a}" and "${b}" differ` };
  if (op === "!=") return a !== b ? { v: true, say: `"${a}" and "${b}" differ` } : { v: false, say: `"${a}" and "${b}" are the same` };
  for (const x of [a, b]) if (!/^-?\d+$/.test(x)) refuse(`${op} compares whole numbers; "${x}" is not one.`);
  const m = Number(a), n = Number(b);
  if (op === "-ne") return m !== n ? { v: true, say: `${a} is not equal to ${b}` } : { v: false, say: `${a} is equal to ${b}` };
  const v = { "-eq": m === n, "-lt": m < n, "-le": m <= n, "-gt": m > n, "-ge": m >= n }[op];
  return { v, say: `${a} is ${v ? "" : "not "}${INT_SAY[op]} ${b}` };
}

/* ---------------- the file system ---------------- */

function resolve(s, cwd, verb) {
  const parts = (s.startsWith("/") ? [] : cwd.split("/").filter(Boolean));
  for (const bit of s.split("/")) {
    if (!bit || bit === ".") continue;
    if (bit === "..") parts.pop(); else parts.push(bit);
  }
  const p = "/" + parts.join("/");
  const inHome = p === HOME || p.startsWith(HOME + "/");
  const nearRoot = p === "/" || p === "/home" || parts.length === 1 || (parts.length === 2 && parts[0] === "home");
  if (!inHome && !nearRoot) refuse(`This widget's file system is your home directory, ${HOME}; it cannot ${verb} ${s}.`);
  return p;
}
const parentOf = (p) => p.slice(0, p.lastIndexOf("/")) || "/";
function lookup(fs, p) {
  if (fs.has(p)) return fs.get(p);
  if (p === "/") return { type: "dir", perm: "r-x", outside: true };
  if (p === "/home") return { type: "dir", perm: "r-x", outside: true };
  if (parentOf(p) === "/" && ROOT_DIRS.includes(p.slice(1))) return { type: "dir", perm: "r-x", outside: true };
  return null;
}
const childrenOf = (fs, p) => [...fs.keys()].filter((q) => q !== p && parentOf(q) === p).map((q) => q.slice(p.length + 1)).sort();

/* ---------------- running ---------------- */

function runCmd(cmd, env) {
  const out = [], o = (text) => out.push({ s: "out", text }), e = (text) => out.push({ s: "err", text });
  const v = env.vars, name = cmd.type;
  const done = (status, what, changes = []) => ({ status, out, what, changes });
  const args = () => cmd.args.flatMap((w) => fields(w, v));
  const outside = (p) => lookup(env.fs, p)?.outside || !(p === HOME || p.startsWith(HOME + "/"));

  if (name === "assign") {
    const val = one(cmd.value, v);
    v[cmd.name] = val;
    return done(0, `sets ${cmd.name} to "${val}"`, [{ kind: "var", name: cmd.name, value: val }]);
  }
  if (name === "test") {
    const r = parseTest(cmd.expr, { vars: v, fs: env.fs, cwd: env.cwd });
    return { status: r.v ? 0 : 1, out, test: r, changes: [] };
  }
  switch (name) {
    case "echo": {
      const words = cmd.opts.concat(args());
      o(words.join(" "));
      return done(0, words.length ? `prints "${words.join(" ")}"` : "prints an empty line");
    }
    case "true": return done(0, "does nothing, successfully");
    case "false": return done(1, "does nothing, and fails");
    case "is_even": {
      const [s] = args();
      if (!/^-?\d+$/.test(s ?? "")) refuse(`is_even takes a whole number; "${s ?? ""}" is not one.`);
      const even = Number(s) % 2 === 0;
      return done(even ? 0 : 1, `finds ${s} is ${even ? "even" : "odd"} and returns ${even ? 0 : 1}`);
    }
    case "mkdir": {
      let status = 0; const made = [], why = [];
      for (const s of args()) {
        if (s === "") { e("mkdir: cannot create directory ‘’: No such file or directory"); status = 1; why.push("an empty name is no directory"); continue; }
        const p = resolve(s, env.cwd, "make");
        const ex = lookup(env.fs, p);
        if (ex) {
          if (cmd.p && ex.type === "dir") continue;
          e(`mkdir: cannot create directory ‘${s}’: File exists`); status = 1; why.push(`${s} already exists`); continue;
        }
        const chain = [];
        let q = parentOf(p);
        while (!lookup(env.fs, q)) { chain.unshift(q); q = parentOf(q); }
        const top = lookup(env.fs, q);
        if (top.type !== "dir") { e(`mkdir: cannot create directory ‘${s}’: Not a directory`); status = 1; why.push(`${q.slice(q.lastIndexOf("/") + 1)} is a file`); continue; }
        if (chain.length && !cmd.p) { e(`mkdir: cannot create directory ‘${s}’: No such file or directory`); status = 1; why.push(`the directory it would go in does not exist`); continue; }
        if (top.perm[1] !== "w") { e(`mkdir: cannot create directory ‘${s}’: Permission denied`); status = 1; why.push(`you may not write in ${q}`); continue; }
        for (const c of chain.concat([p])) { env.fs.set(c, { type: "dir", perm: "rwx" }); made.push(c); }
      }
      const changes = made.map((p) => ({ kind: "made", path: p, type: "dir" }));
      if (status) return done(status, `cannot: ${why.join("; ")}`, changes);
      return done(0, made.length ? `makes ${made.length === 1 ? "the directory" : "the directories"} ${args().join(" ")}` : "finds the directory already there, which -p allows", changes);
    }
    case "rmdir": {
      let status = 0; const gone = [], why = [];
      for (const s of args()) {
        const p = resolve(s, env.cwd, "remove");
        if (outside(p)) refuse(`This widget's file system is your home directory, ${HOME}; rmdir ${s} is not drawn.`);
        if (env.cwd === p || env.cwd.startsWith(p + "/")) refuse(`Removing the directory you are in, or one above it, is not drawn here.`);
        const ex = lookup(env.fs, p);
        if (!ex) { e(`rmdir: failed to remove '${s}': No such file or directory`); status = 1; why.push(`${s} does not exist`); continue; }
        if (ex.type !== "dir") { e(`rmdir: failed to remove '${s}': Not a directory`); status = 1; why.push(`${s} is a file`); continue; }
        if (childrenOf(env.fs, p).length) { e(`rmdir: failed to remove '${s}': Directory not empty`); status = 1; why.push(`${s} is not empty`); continue; }
        env.fs.delete(p); gone.push(p);
      }
      const changes = gone.map((p) => ({ kind: "removed", path: p }));
      return status ? done(status, `cannot: ${why.join("; ")}`, changes) : done(0, `removes the directory ${args().join(" ")}`, changes);
    }
    case "cd": {
      const [s] = args();
      const p = s === undefined ? HOME : resolve(s, env.cwd, "go to");
      if (s !== undefined && outside(p)) refuse(`This widget's file system is your home directory, ${HOME}; cd ${s} is not drawn.`);
      const ex = lookup(env.fs, p);
      if (!ex) { e(`bash: cd: ${s}: No such file or directory`); return done(1, `cannot: ${s} does not exist, so you stay in ${env.cwd}`); }
      if (ex.type !== "dir") { e(`bash: cd: ${s}: Not a directory`); return done(1, `cannot: ${s} is a file, so you stay in ${env.cwd}`); }
      const from = env.cwd;
      env.cwd = p;
      return done(0, `moves you into ${p}`, [{ kind: "cwd", from, to: p }]);
    }
    case "ls": {
      const [s] = args();
      const p = s === undefined ? env.cwd : resolve(s, env.cwd, "list");
      if (outside(p)) refuse(`This widget's file system is your home directory, ${HOME}; ls ${s} is not drawn.`);
      const ex = lookup(env.fs, p);
      if (!ex) { e(`ls: cannot access '${s}': No such file or directory`); return done(2, `cannot: ${s} does not exist`); }
      if (ex.type === "file") { o(s); return done(0, `prints the file's name`); }
      const kids = childrenOf(env.fs, p);
      kids.forEach(o);
      return done(0, kids.length ? `lists ${s === undefined ? "the directory you are in" : s}` : `lists ${s === undefined ? "the directory you are in" : s}, which is empty`);
    }
    case "cat": {
      const [s] = args();
      const p = resolve(s, env.cwd, "read");
      if (outside(p)) refuse(`This widget's file system is your home directory, ${HOME}; cat ${s} is not drawn.`);
      const ex = lookup(env.fs, p);
      if (!ex) { e(`cat: ${s}: No such file or directory`); return done(1, `cannot: ${s} does not exist`); }
      if (ex.type === "dir") { e(`cat: ${s}: Is a directory`); return done(1, `cannot: ${s} is a directory`); }
      ex.lines.forEach(o);
      return done(0, ex.lines.length ? `prints ${s}` : `prints ${s}, which is empty`);
    }
    case "grep": {
      const [pat, s] = args();
      if (!/^[A-Za-z0-9_ >:-]*$/.test(pat)) refuse("This widget's grep takes plain text: letters, digits, spaces, _ - > and :.");
      const p = resolve(s, env.cwd, "read");
      if (outside(p)) refuse(`This widget's file system is your home directory, ${HOME}; grep on ${s} is not drawn.`);
      const ex = lookup(env.fs, p);
      if (!ex) { e(`grep: ${s}: No such file or directory`); return done(2, `cannot: ${s} does not exist`); }
      if (ex.type === "dir") { e(`grep: ${s}: Is a directory`); return done(2, `cannot: ${s} is a directory`); }
      const f = cmd.flags, norm = (x) => (f.has("i") ? x.toLowerCase() : x);
      const hit = ex.lines.filter((l) => norm(l).includes(norm(pat)) !== f.has("v"));
      if (!f.has("q")) { if (f.has("c")) o(String(hit.length)); else hit.forEach(o); }
      const which = f.has("v") ? `line${hit.length === 1 ? "" : "s"} without ${pat}` : `matching line${hit.length === 1 ? "" : "s"}`;
      const shown = f.has("q") ? ", quietly" : f.has("c") ? " and prints the count" : "";
      return done(hit.length ? 0 : 1, hit.length ? `finds ${hit.length} ${which}${shown}` : `finds no ${f.has("v") ? `line without ${pat}` : "matching line"}${f.has("c") && !f.has("q") ? " and prints 0" : ""}`);
    }
    case "touch": {
      let status = 0; const made = [], why = [];
      for (const s of args()) {
        const p = resolve(s, env.cwd, "touch");
        const ex = lookup(env.fs, p);
        if (ex) {
          if (ex.outside) refuse(`This widget's file system is your home directory, ${HOME}; touch ${s} is not drawn.`);
          continue;
        }
        const par = lookup(env.fs, parentOf(p));
        if (!par) { e(`touch: cannot touch '${s}': No such file or directory`); status = 1; why.push("the directory it would go in does not exist"); continue; }
        if (par.type !== "dir") { e(`touch: cannot touch '${s}': Not a directory`); status = 1; why.push("the place it would go is a file"); continue; }
        if (par.perm[1] !== "w") { e(`touch: cannot touch '${s}': Permission denied`); status = 1; why.push(`you may not write in ${parentOf(p)}`); continue; }
        env.fs.set(p, { type: "file", perm: "rw-", lines: [] }); made.push(p);
      }
      const changes = made.map((p) => ({ kind: "made", path: p, type: "file" }));
      if (status) return done(status, `cannot: ${why.join("; ")}`, changes);
      return done(0, made.length ? `makes the empty file ${made.map((p) => p.slice(p.lastIndexOf("/") + 1)).join(" ")}` : "updates the file's time; it was already there", changes);
    }
    case "rm": {
      let status = 0; const gone = [], why = [];
      for (const s of args()) {
        const p = resolve(s, env.cwd, "remove");
        if (outside(p)) refuse(`This widget's file system is your home directory, ${HOME}; rm ${s} is not drawn.`);
        const ex = lookup(env.fs, p);
        if (!ex) { e(`rm: cannot remove '${s}': No such file or directory`); status = 1; why.push(`${s} does not exist`); continue; }
        if (ex.type === "dir") { e(`rm: cannot remove '${s}': Is a directory`); status = 1; why.push(`${s} is a directory`); continue; }
        env.fs.delete(p); gone.push(p);
      }
      const changes = gone.map((p) => ({ kind: "removed", path: p }));
      return status ? done(status, `cannot: ${why.join("; ")}`, changes) : done(0, `removes ${args().join(" ")}`, changes);
    }
  }
  throw new Error(`no runner for ${name}`);
}

/* Walk the line in the order written. Every command gets one event, run or
   skipped, so the steps are the commands; a skipped command leaves $? alone. */
function execute(items, env) {
  const events = [];
  const skipAll = (it, why) => {
    if (it.kind === "list") it.nodes.forEach((n) => (n.cmd.kind === "if" ? skipAll(n.cmd, why) : events.push({ cmd: n.cmd, ran: false, why, before: env.vars["?"] })));
    else { for (const b of it.branches) { b.cond.forEach((c) => skipAll(c, why)); b.body.forEach((c) => skipAll(c, why)); } (it.els ?? []).forEach((c) => skipAll(c, why)); }
  };
  const runSeq = (list, first) => list.forEach((it, j) => runItem(it, j === 0 ? first : { via: ";" }));
  function runItem(it, entry) {
    if (it.kind === "list") {
      it.nodes.forEach((n, j) => {
        const why = j === 0 ? entry : { via: n.op };
        const s = env.vars["?"];
        const go = j === 0 || (n.op === "&&" ? s === 0 : s !== 0);
        if (n.cmd.kind === "if") { if (go) runIf(n.cmd, why); else skipAll(n.cmd, { ...why, skip: true }); return; }
        if (!go) { events.push({ cmd: n.cmd, ran: false, why, before: s }); return; }
        runOne(n.cmd, why);
      });
    } else runIf(it, entry);
  }
  function runOne(cmd, why) {
    const before = env.vars["?"], cwd = env.cwd;
    const r = runCmd(cmd, env);
    env.vars["?"] = r.status;
    events.push({ cmd, ran: true, why, before, cwd, ...r });
  }
  function runIf(node, entry) {
    let taken = -1;
    node.branches.forEach((b, j) => {
      if (taken >= 0) { b.cond.forEach((c) => skipAll(c, { via: "branch", key: b.key, taken })); b.body.forEach((c) => skipAll(c, { via: "branch", key: "then", taken })); return; }
      runSeq(b.cond, j === 0 ? { via: "if", entry, key: "if" } : { via: "elif" });
      if (env.vars["?"] === 0) { taken = j; runSeq(b.body, { via: "then", key: b.key }); }
      else b.body.forEach((c) => skipAll(c, { via: "then-skip", key: b.key }));
    });
    if (node.els) {
      if (taken < 0) runSeq(node.els, { via: "else" });
      else node.els.forEach((c) => skipAll(c, { via: "else-skip" }));
    } else if (taken < 0) {
      env.vars["?"] = 0;                                    // no test passed and no else: the if itself succeeds
      events.push({ ifEnd: node, before: env.vars["?"] });
    }
  }
  items.forEach((it, j) => runItem(it, j === 0 ? { via: "start" } : { via: ";" }));
  return events.filter((e) => !e.ifEnd);
}

/** Read and run one line. {items, events, status, out, fs, cwd} or {error}. */
export function evaluate(line) {
  const src = String(line ?? "");
  try {
    if (!src.trim()) refuse("Type a command, or pick an example.");
    if (src.length > MAX_LINE) refuse(`This widget reads up to ${MAX_LINE} characters; the line has ${src.length}.`);
    const items = parse(src.trim());
    const cmds = commandsOf(items);
    if (cmds.length > MAX_CMDS) refuse(`This widget draws up to ${MAX_CMDS} commands; the line has ${cmds.length}.`);
    if (items.length > MAX_ROWS) refuse(`This widget draws up to ${MAX_ROWS} commands separated by ; and the line has ${items.length}.`);
    cmds.forEach(classify);
    const env = { fs: startFs(), cwd: START, vars: { "?": 0 } };
    const events = execute(items, env);
    return {
      items, events, src: src.trim(),
      status: env.vars["?"],
      out: events.flatMap((e) => e.out ?? []),
      fs: env.fs, cwd: env.cwd,
    };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

/* ---------------- the examples ---------------- */

/* Each with what to notice, said when the last step is shown. */
export const PRESETS = [
  { group: "&& and ||", line: 'mkdir my_directory && echo "Directory created successfully."',
    point: "mkdir succeeded, so && ran echo." },
  { group: "&& and ||", line: 'mkdir /my_directory || echo "Failed to create directory."',
    point: "mkdir failed with status 1, so || ran echo. The error message came from mkdir itself." },
  { group: "&& and ||", line: 'mkdir my_directory && echo "Directory created." || echo "Directory creation failed."',
    point: "mkdir succeeded, so && ran the first echo. That echo succeeded too, so || skipped the second." },
  { group: "&& and ||", line: 'mkdir /my_directory && echo "Directory created." || echo "Directory creation failed."',
    point: "mkdir failed, so && skipped the first echo. $? was still 1, so || ran the second." },
  { group: "Running a command twice", line: 'mkdir results; mkdir results && echo "Created" || echo "Failed"',
    point: "The first mkdir made results, so the second found it there and failed." },
  { group: "Not the same as if … else", line: '[[ -f variants.txt ]] && grep -c BRCA1 variants.txt || echo "No variants file"',
    point: "variants.txt exists, yet \"No variants file\" is printed. grep found no BRCA1 and exited with 1, and || reads $? whichever command set it. In A && B || C, C runs when A fails and also when B fails." },
  { group: "Not the same as if … else", line: 'if [[ -f variants.txt ]]; then grep -c BRCA1 variants.txt; else echo "No variants file"; fi',
    point: "if chooses a part from the test alone, so the else part is skipped although grep failed. grep's 1 becomes the status of the whole if." },
  { group: "Not the same as if … else", line: '[[ -f variants.txt ]] && grep -c TP53 variants.txt || echo "No variants file"',
    point: "With a match, grep exits with 0 and || skips echo, so the line behaves like if … else. It does so only while the middle command succeeds." },
  { group: "$? holds the last status", line: "is_even 5; echo $?",
    point: "is_even returned 1 for an odd number, and $? holds it until the next command runs." },
  { group: "$? holds the last status", line: 'is_even 5; echo "Function completed"; echo $?',
    point: "The first echo succeeded, so it set $? to 0 and is_even's 1 was lost." },
  { group: "$? holds the last status", line: 'is_even 5; IS_EVEN=$?; echo "Function completed"; echo $IS_EVEN',
    point: "Saving $? straight after the command keeps it. The assignment itself then set $? to 0." },
  { group: "$? holds the last status", line: 'is_even 5; if [[ $? -eq 0 ]]; then echo "The number is even."; else echo "The number is odd."; fi',
    point: "[[ ]] is a command too: it compared $? with 0, exited with 1, and if ran the else part." },
  { group: "grep's three statuses", line: "grep TP53 variants.txt; echo $?",
    point: "0: grep found a matching line." },
  { group: "grep's three statuses", line: "grep BRCA1 variants.txt; echo $?",
    point: "1: no line matched. For grep, 1 is not an error but the answer no." },
  { group: "grep's three statuses", line: "grep TP53 missing.txt; echo $?",
    point: "2: an error. grep could not read the file, which is not the same as finding nothing." },
  { group: "; or &&", line: "cd results; ls",
    point: "cd failed, but ; does not look at $?, so ls listed the directory you were still in." },
  { group: "; or &&", line: "cd results && ls",
    point: "cd failed, so && kept ls from running in the wrong directory." },
  { group: "; or &&", line: "mkdir results && cd results && ls",
    point: "Each && looks at the command just before it. All three ran; ls printed nothing because results is empty." },
  { group: "Tests", line: '[[ -w reference.fa ]] && echo "You have write permissions" || echo "You don\'t have write permissions"',
    point: "reference.fa is read-only, so the test exited with 1 and || ran the second echo." },
  { group: "Tests", line: 'AGE=25; [[ $AGE -gt 18 && $AGE -lt 30 ]] && echo "You are in your 20s."',
    point: "The && inside [[ ]] joins two tests into one command. The && after ]] runs the next command." },
  { group: "Tests", line: "[[ ! -d results ]] && mkdir results",
    point: "! turns the test round: results is not a directory, so the test is true and mkdir runs." },
  { group: "Read left to right", line: 'mkdir /my_directory || echo "Failed" && echo "Done"',
    point: "bash reads && and || left to right, as (mkdir || echo) && echo. The first echo succeeded, so && ran the second." },
];
