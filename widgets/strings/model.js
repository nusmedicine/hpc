/* strings/model.js — the model of widget 18 (slot 18, bash
 * string operations, Linux notebook 08-2). Pure: an assignment, one
 * parameter expansion, and every step bash takes to its result.
 *
 * The seven forms the notebook teaches, and nothing else:
 *   ${V#pat}  ${V##pat}   remove the shortest / longest PREFIX the pattern matches
 *   ${V%pat}  ${V%%pat}   remove the shortest / longest SUFFIX the pattern matches
 *   ${V/pat/rep}          replace the first match (the leftmost start, the longest there)
 *   ${V//pat/rep}         replace every match, left to right, never overlapping
 *   ${V:off} ${V:off:len} the characters from index off, len of them
 *
 * A pattern is a glob, the same language as a wildcard on the command line:
 * * any run of characters (none included), ? any one character, [...] one of
 * a set, and anything else itself; quotes or a backslash make * ? [ literal.
 * The pattern is matched against the WHOLE prefix or suffix being tried, never
 * searched for inside the value: that is the point the figure exists to make.
 *
 * Asserted against what bash itself printed for every case in
 * _lab/strings-cases.mjs (_lab/strings-bash.mjs builds strings-reference.json),
 * in _lab/strings-verify.mjs.
 */

export const MAX_VALUE = 48;

/* ---- the assignment: NAME=value, NAME="value" or NAME='value' ---- */
export function parseAssign(text) {
  const t = text.trim();
  const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(t);
  if (!m) return { error: "Write a variable as NAME=value, with no spaces around the =." };
  const [, name, raw] = m;
  let value;
  if (/^"[^"$`\\]*"$/.test(raw) || /^'[^']*'$/.test(raw)) value = raw.slice(1, -1);
  else if (/^[^\s"'$`\\;|&<>(){}*?[\]]*$/.test(raw)) value = raw;
  else if (/\$|`/.test(raw)) return { error: "This figure's values are plain text: no $ or backquotes inside them." };
  else if (/\s/.test(raw) && !/^["']/.test(raw)) { const [first, cmd] = raw.split(/\s+/); return { error: `This runs ${cmd} as a command, with ${name}=${first} for that command only; ${name} itself is not set. Put quotes round a value with spaces.` }; }
  else return { error: "Quote the whole value, \"like this\", or leave it bare with no spaces or special characters." };
  if (value.length > MAX_VALUE) return { error: `Values here are at most ${MAX_VALUE} characters, so every character has room to be drawn.` };
  if (!value.length) return { error: "Give the variable a value with at least one character." };
  return { name, value };
}

/* ---- the expansion ---- */
const OPS = ["##", "#", "%%", "%", "//", "/", ":"];
export const OP_INFO = {
  "#": { kind: "prefix", which: "shortest", say: "remove the shortest prefix that matches" },
  "##": { kind: "prefix", which: "longest", say: "remove the longest prefix that matches" },
  "%": { kind: "suffix", which: "shortest", say: "remove the shortest suffix that matches" },
  "%%": { kind: "suffix", which: "longest", say: "remove the longest suffix that matches" },
  "/": { kind: "replace", which: "first", say: "replace the first match" },
  "//": { kind: "replace", which: "all", say: "replace every match" },
  ":": { kind: "slice", say: "take characters by position" },
};

export function parseExpansion(text, assigned) {
  const t = text.trim();
  if (!t.startsWith("${") || !t.endsWith("}")) return { error: "Write one expansion, starting ${ and ending }, such as ${FULL_NAME#*_}." };
  const body = t.slice(2, -1);
  if (body.startsWith("#")) return { error: "${#NAME} is the length of the value, which this figure does not draw." };
  const m = /^([A-Za-z_][A-Za-z0-9_]*)(.*)$/s.exec(body);
  if (!m) return { error: "After ${ comes the variable's name." };
  const [, name, rest] = m;
  if (assigned && name !== assigned) return { error: `The variable set above is ${assigned}, not ${name}.` };
  if (rest === "") return { name, op: null };
  if (/^[\^,]/.test(rest)) return { error: "Changing case (^ and ,) is not one of the operations this figure draws." };
  if (/^:[-=?+]/.test(rest) || /^[-=?+]/.test(rest)) return { error: "Default values (:- := :? :+) are not one of the operations this figure draws." };
  if (/^\/[#%]/.test(rest)) return { error: "Anchored replacement (/# and /%) is not one of the operations this figure draws; # and % remove from the ends." };
  const op = OPS.find((o) => rest.startsWith(o));
  if (!op) return { error: `${rest[0]} after the name is not one of # ## % %% / // or :.` };
  const arg = rest.slice(op.length);
  if (/\$|`/.test(arg)) return { error: "A variable or command inside the pattern is not drawn here; write the pattern out." };
  if (op === ":") {
    const s = /^(\d+)(?::(\d+))?$/.exec(arg);
    if (!s) {
      if (/^[#%]/.test(arg)) return { error: `bash reads : as taking characters by position, so \${${name}:${arg}} is an error ("operand expected"). Leave the colon out: \${${name}${arg}}.` };
      if (/^\s*-|:-/.test(arg) || /:\s*-/.test(arg)) return { error: "Counting from the end (a negative number) is not drawn here; give a start of 0 or more and a length." };
      return { error: "After : comes a start index (0 is the first character), then optionally : and a length, such as ${FILE:6:3}." };
    }
    return { name, op, off: +s[1], len: s[2] === undefined ? null : +s[2] };
  }
  let pat = arg, rep = null;
  if (op === "/" || op === "//") {
    const k = splitAtSlash(arg);
    if (k >= 0) { pat = arg.slice(0, k); rep = arg.slice(k + 1); } else { rep = ""; }
    if (/[\\"']/.test(rep ?? "")) return { error: "Keep the replacement plain text: no quotes or backslashes in it." };
    if ((rep ?? "").includes("&")) return { error: "Leave & out of the replacement: bash 5.2 reads it as the matched text, and older bash as an &." };
  }
  const compiled = compile(pat);
  if (compiled.error) return { error: compiled.error };
  return { name, op, pat, rep, tokens: compiled.tokens };
}

/* the first / not inside quotes or a bracket and not escaped ends the pattern */
function splitAtSlash(s) {
  let q = null, br = false;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (q) { if (c === q) q = null; continue; }
    if (c === "\\") { i += 1; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === "[") br = true; else if (c === "]") br = false;
    else if (c === "/" && !br) return i;
  }
  return -1;
}

/* ---- the pattern, as pieces the figure can name ---- */
const CLASSES = { digit: "0-9", alpha: "a-zA-Z", upper: "A-Z", lower: "a-z", alnum: "a-zA-Z0-9" };
export function compile(pat) {
  const tokens = [];
  let q = null;
  for (let i = 0; i < pat.length; i += 1) {
    const c = pat[i];
    if (q) { if (c === q) { q = null; continue; } lit(c, `${q}…${q}`); continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === "\\") { if (i + 1 >= pat.length) return { error: "A backslash at the end of the pattern escapes nothing." }; lit(pat[i + 1], `\\${pat[i + 1]}`); i += 1; continue; }
    if (c === "*") { if (tokens.at(-1)?.t !== "star") tokens.push({ t: "star", src: "*" }); else tokens.at(-1).src += "*"; continue; }
    if (c === "?") { tokens.push({ t: "one", src: "?" }); continue; }
    if (c === "[") {
      const end = classEnd(pat, i);
      if (end < 0) { lit("[", "["); continue; }   // an unclosed [ is itself, as in bash
      const src = pat.slice(i, end + 1);
      const parsed = parseClass(pat.slice(i + 1, end));
      if (parsed.error) return parsed;
      tokens.push({ t: "set", src, ...parsed });
      i = end;
      continue;
    }
    if (/[!@+]/.test(c) && pat[i + 1] === "(") return { error: "Extended patterns like !( ) and +( ) are not drawn here." };
    lit(c, c);
  }
  if (q) return { error: "A quote in the pattern is not closed." };
  return { tokens };

  function lit(ch, src) {
    const last = tokens.at(-1);
    if (last?.t === "lit" && !src.startsWith("\\") && last.plain) { last.text += ch; last.src += ch; return; }
    tokens.push({ t: "lit", text: ch, src, plain: !src.startsWith("\\") && !src.includes("…") });
  }
}
function classEnd(p, i) {
  let j = i + 1;
  if (p[j] === "!" || p[j] === "^") j += 1;
  if (p[j] === "]") j += 1;
  for (; j < p.length; j += 1) {
    if (p[j] === "[" && p[j + 1] === ":") { const k = p.indexOf(":]", j + 2); if (k > 0) { j = k + 1; continue; } }
    if (p[j] === "]") return j;
  }
  return -1;
}
function parseClass(inner) {
  let neg = false, s = inner;
  if (s[0] === "!" || s[0] === "^") { neg = true; s = s.slice(1); }
  const ranges = [];
  let say = [];
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === "[" && s[i + 1] === ":") {
      const k = s.indexOf(":]", i + 2), nm = s.slice(i + 2, k);
      if (!CLASSES[nm]) return { error: `[:${nm}:] is not one of the classes drawn here (digit, alpha, upper, lower, alnum).` };
      for (const r of CLASSES[nm].match(/.-./g)) ranges.push([r[0], r[2]]);
      say.push(nm === "digit" ? "a digit" : `a ${nm} character`);
      i = k + 1;
      continue;
    }
    if (s[i + 1] === "-" && i + 2 < s.length) { ranges.push([s[i], s[i + 2]]); say.push(`${s[i]} to ${s[i + 2]}`); i += 2; continue; }
    ranges.push([s[i], s[i]]); say.push(s[i]);
  }
  return { neg, ranges, say: `${neg ? "any one character except " : "one of "}${say.join(", ")}` };
}

/* ---- matching: the whole of str against the pattern ---- */
function inSet(tok, ch) {
  const hit = tok.ranges.some(([a, b]) => ch >= a && ch <= b);
  return tok.neg ? !hit : hit;
}
export function matches(tokens, str) {
  /* dp over (token, position); small enough for 48 characters */
  const memo = new Map();
  const go = (ti, si) => {
    const key = ti * 1000 + si;
    if (memo.has(key)) return memo.get(key);
    let r;
    if (ti === tokens.length) r = si === str.length;
    else {
      const tok = tokens[ti];
      if (tok.t === "star") { r = false; for (let k = si; k <= str.length && !r; k += 1) r = go(ti + 1, k); }
      else if (tok.t === "one") r = si < str.length && go(ti + 1, si + 1);
      else if (tok.t === "set") r = si < str.length && inSet(tok, str[si]) && go(ti + 1, si + 1);
      else r = str.startsWith(tok.text, si) && go(ti + 1, si + tok.text.length);
    }
    memo.set(key, r);
    return r;
  };
  return go(0, 0);
}

/** What each piece of the pattern stands for, in words. */
export function sayToken(tok) {
  if (tok.t === "star") return "any characters, or none";
  if (tok.t === "one") return "any one character";
  if (tok.t === "set") return tok.say;
  return tok.text.length === 1 ? `the character ${tok.text}` : `the text ${tok.text}`;
}

/**
 * Every step bash takes, for the figure to reveal.
 *   tries   each candidate tried, in bash's order, with whether it matched
 *   chosen  the candidate(s) used: one for # % /, every one for //
 *   result  the new string; the variable itself is never changed
 */
export function run(value, E) {
  const n = value.length;
  if (E.op === null) return { kind: "none", tries: [], chosen: [], result: value, pieces: [{ s: value, keep: true }] };
  const info = OP_INFO[E.op];
  if (info.kind === "slice") {
    const a = Math.min(E.off, n), b = E.len === null ? n : Math.min(n, a + E.len);
    return { kind: "slice", start: a, end: b, tries: [], chosen: [{ start: a, end: b }], result: value.slice(a, b), past: E.off > n };
  }
  const tries = [];
  if (info.kind === "prefix") {
    for (let i = 0; i <= n; i += 1) tries.push({ start: 0, end: i, ok: matches(E.tokens, value.slice(0, i)) });
    const ok = tries.filter((t) => t.ok);
    const pick = ok.length ? (info.which === "shortest" ? ok[0] : ok.at(-1)) : null;
    return finish(pick ? [pick] : []);
  }
  if (info.kind === "suffix") {
    for (let i = n; i >= 0; i -= 1) tries.push({ start: i, end: n, ok: matches(E.tokens, value.slice(i)) });
    const ok = tries.filter((t) => t.ok);
    const pick = ok.length ? (info.which === "shortest" ? ok[0] : ok.at(-1)) : null;
    return finish(pick ? [pick] : []);
  }
  /* replace: from each start, left to right, the longest match there */
  const chosen = [];
  let p = 0;
  while (p <= n) {
    let found = null;
    for (let e = n; e >= p; e -= 1) {
      const ok = matches(E.tokens, value.slice(p, e));
      if (ok) { found = { start: p, end: e, ok: true }; break; }
    }
    tries.push(found ?? { start: p, end: p, ok: false });
    if (found && found.end > found.start) {
      chosen.push(found);
      if (info.which === "first") break;
      p = found.end;
    } else {
      p += 1;
    }
  }
  return finish(chosen);

  function finish(chosen) {
    const pieces = [];
    let at = 0, result = "";
    for (const c of chosen) {
      if (c.start > at) { pieces.push({ s: value.slice(at, c.start), keep: true, from: at }); result += value.slice(at, c.start); }
      if (c.end > c.start || info.kind === "replace") pieces.push({ s: value.slice(c.start, c.end), keep: false, from: c.start, rep: info.kind === "replace" ? E.rep : null });
      if (info.kind === "replace") result += E.rep;
      at = c.end;
    }
    if (at < n) { pieces.push({ s: value.slice(at), keep: true, from: at }); result += value.slice(at); }
    return { kind: info.kind, tries, chosen, result, pieces };
  }
}

/** Where the pattern's literal text appears in the value at all, for "it is here, but not at the start". */
export function elsewhere(value, E, R) {
  if (!E.tokens || R.chosen.length || !E.tokens.length) return null;
  for (let a = 0; a < value.length; a += 1) {
    for (let b = value.length; b > a; b -= 1) if (matches(E.tokens, value.slice(a, b))) return { start: a, end: b };
  }
  return null;
}

export function evaluate(assignText, expText) {
  const A = parseAssign(assignText);
  if (A.error) return { error: A.error, where: "assign" };
  const E = parseExpansion(expText, A.name);
  if (E.error) return { error: E.error, where: "exp" };
  const R = run(A.value, E);
  return { A, E, R };
}

/* ---- the examples, in teaching order; each sets both fields ---- */
const FULL = 'FULL_NAME="SAMPLE_TUMOR_001.fastq.gz"';
const FILE = 'FILE="SAMPLE001.fastq.gz"';
const READS = 'READS="/data/cohort/tumor/SAMPLE_TUMOR_001.fastq.gz"';
export const PRESETS = [
  { group: "Removing from the start", assign: FULL, exp: "${FULL_NAME#SAMPLE_}", point: "With no wildcard, the pattern is plain text, and it matches only if the value starts with it." },
  { group: "Removing from the start", assign: FULL, exp: "${FULL_NAME#*_}", point: "* can match any characters, so two prefixes match: up to the first _ and up to the second. # takes the shorter." },
  { group: "Removing from the start", assign: FULL, exp: "${FULL_NAME##*_}", point: "The same two prefixes match. ## takes the longer, so everything up to the last _ goes." },
  { group: "Removing from the start", assign: FULL, exp: "${FULL_NAME#TUMOR_}", point: "TUMOR_ is in the value, but # only tries prefixes, and no prefix is TUMOR_. Nothing is removed." },
  { group: "Removing from the end", assign: FULL, exp: "${FULL_NAME%.fastq.gz}", point: "% tries suffixes. The value ends in .fastq.gz, so that is removed." },
  { group: "Removing from the end", assign: FULL, exp: "${FULL_NAME%.*}", point: "Two suffixes match .*: .gz and .fastq.gz. % takes the shorter, so only .gz goes." },
  { group: "Removing from the end", assign: FULL, exp: "${FULL_NAME%%.*}", point: "%% takes the longer, .fastq.gz, leaving the sample name: the usual way to strip a double extension." },
  { group: "Removing from the end", assign: FULL, exp: "${FULL_NAME%.fastq}", point: ".fastq is in the value, but the value does not end with it. Nothing is removed." },
  { group: "Paths", assign: READS, exp: "${READS##*/}", point: "The longest prefix ending in / is the whole directory part, so what is left is the file name." },
  { group: "Paths", assign: READS, exp: "${READS%/*}", point: "The shortest suffix starting with / is the file name, so what is left is the directory." },
  { group: "Paths", assign: READS, exp: "${READS#*/}", point: "The shortest prefix ending in / is just the first /, so only that goes. Usually ## was meant." },
  { group: "Replacing", assign: 'FASTQ_FILE="SAMPLE_TUMOR_001.fastq.gz"', exp: "${FASTQ_FILE/.fastq.gz/.bam}", point: "/ finds the pattern anywhere, not only at an end, and puts the replacement in its place." },
  { group: "Replacing", assign: FULL, exp: "${FULL_NAME/_/-}", point: "One / replaces the first match only." },
  { group: "Replacing", assign: FULL, exp: "${FULL_NAME//_/-}", point: "Two // replace every match, left to right." },
  { group: "Replacing", assign: FULL, exp: "${FULL_NAME/_*_/_}", point: "From the first place a match starts, / takes the longest: from the first _ to the last." },
  { group: "Replacing", assign: FULL, exp: "${FULL_NAME/TUMOR}", point: "With no second /, the match is replaced by nothing: removed from anywhere in the value." },
  { group: "Extracting by position", assign: FILE, exp: "${FILE:6:3}", point: "Counting from 0, the characters at 6, 7 and 8: the sample number." },
  { group: "Extracting by position", assign: FILE, exp: "${FILE:0:6}", point: "From the start, 6 characters." },
  { group: "Extracting by position", assign: FILE, exp: "${FILE:9}", point: "With no length, everything from index 9 to the end." },
  { group: "Other wildcards", assign: FULL, exp: "${FULL_NAME#SAMPLE_?????_}", point: "Each ? is exactly one character, so ????? is TUMOR, or any other five." },
  { group: "Other wildcards", assign: FILE, exp: "${FILE##*[0-9]}", point: "[0-9] is one digit, so the longest prefix ending in a digit runs up to the last 1." },
  { group: "Other wildcards", assign: FILE, exp: "${FILE%%[0-9]*}", point: "The longest suffix starting with a digit begins at the first 0, leaving SAMPLE." },
];
