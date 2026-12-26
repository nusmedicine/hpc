/* permissions/model.js — the model of widget 16, "File Permissions: Owner,
 * Group and Others" (mocked 2026-12-25, built 2026-12-26).
 *
 * A small Linux file system, three people, and the commands that touch
 * permissions. Every command returns the CHECKS the kernel makes on its way to
 * an answer, one per path component, so the figure can show which three
 * letters applied and which bit was asked for, and where a command stopped.
 *
 * The reference is Linux itself: 134 commands, every example among them, were
 * run in an ubuntu:24.04 container (coreutils 9.4, bash 5.2, LANG=C.UTF-8)
 * with these users, groups and files (_lab/permissions-linux.sh), and
 * _lab/permissions-verify.mjs asserts the model prints what Linux printed.
 *
 * No root, no ACLs, no special bits (setuid, setgid, sticky): root skips every
 * check, and the rest are refused by name.
 */

export const GROUPS = { root: 0, sudo: 27, pbsgroup: 994, mscphm: 1001, biostat: 1003 };
const GNAME = Object.fromEntries(Object.entries(GROUPS).map(([k, v]) => [v, k]));

/* the notebook's own `id` output for user; a labmate in the same lab group,
   and someone from another lab */
export const PEOPLE = {
  user: { uid: 1001, gid: 1001, groups: [1001, 27, 994], home: "/home/user", about: "you" },
  amy: { uid: 1002, gid: 1001, groups: [1001], home: "/home/amy", about: "a labmate, in mscphm" },
  bob: { uid: 1003, gid: 1003, groups: [1003], home: "/home/bob", about: "from another lab, in biostat" },
};
const USERS = new Set(["root", ...Object.keys(PEOPLE)]);

export const HOST = "hpc";
const DATE0 = "Dec 25 09:00", DATE1 = "Dec 25 09:05";

const HELLO = "Hello from the cluster. This file belongs to user.";
const ALIGN = ["#!/bin/bash", 'echo "aligning sample001"'];
const SAMPLES = ["PatientID\tTissue\tCondition", "P001\tLung\tControl", "P002\tLung\tDisease"];
const NOTES = "Re-run P002 with the new reference.";

/* [path, type, owner, group, mode, lines] */
const INITIAL = [
  ["/", "d", "root", "root", 0o755],
  ["/home", "d", "root", "root", 0o755],
  ["/home/user", "d", "user", "mscphm", 0o700],
  ["/home/user/align.sh", "-", "user", "mscphm", 0o644, ALIGN],
  ["/home/user/hello.txt", "-", "user", "mscphm", 0o644, [HELLO]],
  ["/home/amy", "d", "amy", "mscphm", 0o700],
  ["/home/bob", "d", "bob", "biostat", 0o700],
  ["/project", "d", "root", "root", 0o755],
  ["/project/cohort", "d", "user", "mscphm", 0o770],
  ["/project/cohort/notes.txt", "-", "amy", "mscphm", 0o664, [NOTES]],
  ["/project/cohort/samples.tsv", "-", "user", "mscphm", 0o640, SAMPLES],
];

export function initialState() {
  const fs = new Map();
  for (const [path, type, owner, group, mode, lines] of INITIAL) {
    fs.set(path, { path, type, owner, group, mode, lines: lines ? [...lines] : null, date: DATE0, changed: false });
  }
  const cwd = Object.fromEntries(Object.entries(PEOPLE).map(([k, p]) => [k, p.home]));
  return { fs, cwd };
}
function cloneState(s) {
  const fs = new Map();
  for (const [k, n] of s.fs) fs.set(k, { ...n, lines: n.lines ? [...n.lines] : null });
  return { fs, cwd: { ...s.cwd } };
}

/* ---- paths ---- */
const parentOf = (p) => (p === "/" ? "/" : p.slice(0, p.lastIndexOf("/")) || "/");
const baseOf = (p) => (p === "/" ? "/" : p.slice(p.lastIndexOf("/") + 1));
const join = (dir, name) => (dir === "/" ? `/${name}` : `${dir}/${name}`);
export const childrenOf = (fs, dir) => [...fs.values()].filter((n) => n.path !== "/" && parentOf(n.path) === dir)
  .sort((a, b) => (baseOf(a.path) < baseOf(b.path) ? -1 : 1));

export function modeString(n) {
  let s = n.type;
  for (const shift of [6, 3, 0]) {
    const b = (n.mode >> shift) & 7;
    s += (b & 4 ? "r" : "-") + (b & 2 ? "w" : "-") + (b & 1 ? "x" : "-");
  }
  return s;
}
export const octal = (mode) => mode.toString(8).padStart(3, "0");

/* THE RULE: the first class that matches is the only one consulted. The owner
   gets the owner's three letters even when the group's or everyone else's are
   more generous. */
export function classOf(who, n) {
  if (n.owner === who) return "owner";
  if (PEOPLE[who].groups.includes(GROUPS[n.group])) return "group";
  return "others";
}
const SHIFT = { owner: 6, group: 3, others: 0 };
export const bitsFor = (n, cls) => (n.mode >> SHIFT[cls]) & 7;
const BIT = { r: 4, w: 2, x: 1 };
function whyClass(who, n, cls) {
  if (cls === "owner") return `${who} owns it`;
  if (cls === "group") return `${who} is in ${n.group}`;
  return `${who} is not ${n.owner} and not in ${n.group}`;
}

/* One check: does `who` have every letter in `need` on node `n`? */
function check(who, n, need, role) {
  const cls = classOf(who, n), b = bitsFor(n, cls);
  const ok = [...need].every((c) => b & BIT[c]);
  return { path: n.path, node: snap(n), role, need, cls, why: whyClass(who, n, cls), ok };
}
function ownerCheck(who, n, role, extra = null) {
  const ok = n.owner === who && (extra ? extra.ok : true);
  return { path: n.path, node: snap(n), role, need: "owner", cls: classOf(who, n), why: n.owner === who ? `${who} owns it` : `${n.owner} owns it, not ${who}`, ok, extra };
}
const snap = (n) => ({ path: n.path, type: n.type, owner: n.owner, group: n.group, mode: n.mode, name: baseOf(n.path) });

/* Walk a path as the kernel does: from / or from the working directory, each
   directory needing x (search) to look up the next name. Stops at the first
   refusal or missing name. `upto`: "parent" stops before the last component
   (which may not exist); "target" looks it up too. */
function resolve(st, who, text) {
  let t = text;
  if (t === "~" || t.startsWith("~/")) t = PEOPLE[who].home + t.slice(1);
  else if (/^~[a-z]+(\/|$)/.test(t)) {
    const name = t.slice(1).split("/")[0];
    if (PEOPLE[name]) t = PEOPLE[name].home + t.slice(1 + name.length);
  }
  const abs = t.startsWith("/");
  const parts = t.split("/").filter((x) => x && x !== ".");
  return { start: abs ? "/" : st.cwd[who], parts, abs };
}
function walk(st, who, text, upto) {
  const { start, parts } = resolve(st, who, text);
  const checks = [];
  let cur = start;
  const steps = upto === "parent" ? parts.slice(0, -1) : parts;
  for (const name of steps) {
    const n = st.fs.get(cur);
    if (n.type !== "d") return { checks, cur, fail: "notdir" };
    const c = check(who, n, "x", "pass");
    checks.push(c);
    if (!c.ok) return { checks, cur, fail: "denied", unreached: beyond(st, start, parts, cur) };
    const next = name === ".." ? parentOf(cur) : join(cur, name);
    if (!st.fs.has(next)) return { checks, cur: next, fail: "missing" };
    cur = next;
  }
  if (upto === "parent") {
    const last = parts.at(-1);
    if (last === undefined) return { checks, cur, last: null };
    const n = st.fs.get(cur);
    if (n.type !== "d") return { checks, cur, fail: "notdir" };
    return { checks, cur, last: last === ".." ? null : last, target: last === ".." ? parentOf(cur) : join(cur, last) };
  }
  return { checks, cur };
}

/* the names a refused walk never reached, so the figure can show them faded */
function beyond(st, start, parts, cur) {
  let p = start;
  const seen = [];
  for (const name of parts) {
    p = name === ".." ? parentOf(p) : join(p, name);
    if (!st.fs.has(p)) break;
    seen.push(p);
  }
  return seen.slice(seen.indexOf(cur) + 1).map((x) => snap(st.fs.get(x)));
}

/* ---- the command line ---- */
function tokens(line) {
  const out = [];
  let cur = null, q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q) q = null; else cur += c; continue; }
    if (c === "'" || c === '"') { q = c; cur ??= ""; continue; }
    if (c === " " || c === "\t") { if (cur !== null) { out.push(cur); cur = null; } continue; }
    if (c === ">") {
      if (cur !== null) { out.push(cur); cur = null; }
      if (line[i + 1] === ">") { out.push(">>"); i++; } else out.push(">");
      continue;
    }
    cur = (cur ?? "") + c;
  }
  if (q) return { refuse: "A quote is not closed." };
  if (cur !== null) out.push(cur);
  return { argv: out };
}

export const COMMANDS = ["id", "whoami", "pwd", "ls", "cat", "cd", "echo", "rm", "mkdir", "chmod", "chown", "chgrp", "./script"];

function refuseOf(line) {
  if (/\|/.test(line)) return "Pipes are not shown here; one command at a time.";
  if (/[;&]/.test(line)) return "One command at a time here.";
  if (/</.test(line) || /\d>/.test(line)) return "Only echo with > or >> is shown here.";
  if (/[*?]/.test(line)) return "Wildcards are not shown here; name the file.";
  if (/[$`]/.test(line)) return "Variables and command substitution are not shown here.";
  return null;
}

/* Run one line as `who` on state `st` (not changed). Returns the checks, what
   was printed, and the state after. */
export function runLine(who, line, st0 = initialState()) {
  const text = line.trim();
  if (!PEOPLE[who]) return { kind: "refuse", reason: `${who} is not one of this figure's people.` };
  if (!text) return { kind: "refuse", reason: "Type a command." };
  const r0 = refuseOf(text);
  if (r0) return { kind: "refuse", reason: r0 };
  const tk = tokens(text);
  if (tk.refuse) return { kind: "refuse", reason: tk.refuse };
  const argv = tk.argv, prog = argv[0];
  const st = cloneState(st0);
  const res = (o) => ({ kind: "run", who, line: text, cwd: st0.cwd[who], checks: [], out: [], err: [], change: null, ...o, state: st });

  if (prog === "sudo" || prog === "su") return { kind: "refuse", reason: `${prog} runs a command as root, and root skips every check shown here.` };
  if (prog === "id" || prog === "whoami" || prog === "pwd") {
    if (argv.length > 1) return { kind: "refuse", reason: `${prog} on its own here.` };
    const p = PEOPLE[who];
    if (prog === "whoami") return res({ out: [who] });
    if (prog === "pwd") return res({ out: [st.cwd[who]] });
    const g = (id) => `${id}(${GNAME[id]})`;
    return res({ out: [`uid=${p.uid}(${who}) gid=${g(p.gid)} groups=${p.groups.map(g).join(",")}`], id: true });
  }
  if (prog === "echo") return echo(who, argv, st, res);
  if (prog === "cat") return cat(who, argv, st, res);
  if (prog === "ls") return ls(who, argv, st, res);
  if (prog === "cd") return cd(who, argv, st, res);
  if (prog === "rm") return rm(who, argv, st, res);
  if (prog === "mkdir") return mkdir(who, argv, st, res);
  if (prog === "chmod") return chmod(who, argv, st, res);
  if (prog === "chown" || prog === "chgrp") return chown(who, argv, st, res);
  if (prog.includes("/")) return exec(who, argv, st, res);
  if (st.fs.has(join(st.cwd[who], prog)) || ["align.sh"].includes(prog)) {
    return res({ err: [`bash: ${prog}: command not found`], note: "notfound" });
  }
  return { kind: "refuse", reason: `${prog} is not one of this figure's commands: ${COMMANDS.join(", ")}.` };
}
const one = (argv, what = "file") => (argv.length !== 2 ? `One ${what} at a time here.` : null);

function missingErr(prog, path) {
  return {
    cat: `cat: ${path}: No such file or directory`,
    cd: `bash: cd: ${path}: No such file or directory`,
    rm: `rm: cannot remove '${path}': No such file or directory`,
    mkdir: `mkdir: cannot create directory ‘${path}’: No such file or directory`,
    chmod: `chmod: cannot access '${path}': No such file or directory`,
    chown: `chown: cannot access '${path}': No such file or directory`,
    chgrp: `chgrp: cannot access '${path}': No such file or directory`,
    ls: `ls: cannot access '${path}': No such file or directory`,
    exec: `bash: ${path}: No such file or directory`,
    echo: `bash: ${path}: No such file or directory`,
  }[prog];
}
function deniedErr(prog, path) {
  return {
    cat: `cat: ${path}: Permission denied`,
    cd: `bash: cd: ${path}: Permission denied`,
    rm: `rm: cannot remove '${path}': Permission denied`,
    mkdir: `mkdir: cannot create directory ‘${path}’: Permission denied`,
    chmod: `chmod: cannot access '${path}': Permission denied`,
    chown: `chown: cannot access '${path}': Permission denied`,
    chgrp: `chgrp: cannot access '${path}': Permission denied`,
    ls: `ls: cannot access '${path}': Permission denied`,
    exec: `bash: ${path}: Permission denied`,
    echo: `bash: ${path}: Permission denied`,
  }[prog];
}
function notDirErr(prog, path) {
  return {
    cat: `cat: ${path}: Not a directory`, cd: `bash: cd: ${path}: Not a directory`,
    rm: `rm: cannot remove '${path}': Not a directory`, mkdir: `mkdir: cannot create directory ‘${path}’: Not a directory`,
    chmod: `chmod: cannot access '${path}': Not a directory`, chown: `chown: cannot access '${path}': Not a directory`,
    chgrp: `chgrp: cannot access '${path}': Not a directory`, ls: `ls: cannot access '${path}': Not a directory`,
    exec: `bash: ${path}: Not a directory`, echo: `bash: ${path}: Not a directory`,
  }[prog];
}
/* a walk that stopped: the message the command prints */
function stopped(prog, path, w, res, extra = {}) {
  const err = w.fail === "missing" ? missingErr(prog, path) : w.fail === "notdir" ? notDirErr(prog, path) : deniedErr(prog, path);
  return res({ checks: w.checks, err: [err], stop: w.fail, unreached: w.unreached ?? [], ...extra });
}

function cat(who, argv, st, res) {
  const bad = one(argv);
  if (bad) return { kind: "refuse", reason: bad };
  const path = argv[1];
  const w = walk(st, who, path, "target");
  if (w.fail) return stopped("cat", path, w, res);
  const n = st.fs.get(w.cur);
  const c = check(who, n, "r", "target");
  const checks = [...w.checks, c];
  if (!c.ok) return res({ checks, err: [deniedErr("cat", path)], stop: "denied" });
  if (n.type === "d") return res({ checks, err: [`cat: ${path}: Is a directory`] });
  return res({ checks, out: [...n.lines] });
}

function cd(who, argv, st, res) {
  if (argv.length > 2) return { kind: "refuse", reason: "cd takes one directory." };
  const path = argv[1] ?? "~";
  const w = walk(st, who, path, "target");
  if (w.fail) return stopped("cd", path, w, res);
  const n = st.fs.get(w.cur);
  if (n.type !== "d") return res({ checks: w.checks, err: [`bash: cd: ${path}: Not a directory`] });
  const c = check(who, n, "x", "target");
  const checks = [...w.checks, c];
  if (!c.ok) return res({ checks, err: [deniedErr("cd", path)], stop: "denied" });
  st.cwd[who] = w.cur;
  return res({ checks, change: { kind: "cwd", to: w.cur } });
}

function lsSize(n, h) {
  const size = n.type === "d" ? 4096 : n.lines.reduce((a, l) => a + new TextEncoder().encode(l).length + 1, 0);
  if (!h) return String(size);
  return size < 1024 ? String(size) : `${(Math.ceil(size / 102.4) / 10).toFixed(1)}K`;
}
const blocks = (n) => (n.type === "d" ? 4 : n.lines.length ? 4 : 0);
function nlink(fs, n) { return n.type === "d" ? 2 + childrenOf(fs, n.path).filter((c) => c.type === "d").length : 1; }
function longLines(fs, entries, h) {
  const rows = entries.map(({ n, name }) => [modeString(n), String(nlink(fs, n)), n.owner, n.group, lsSize(n, h), n.date, name]);
  const wd = [1, 2, 3, 4].map((i) => Math.max(...rows.map((r) => r[i].length)));
  return rows.map((r) => `${r[0]} ${r[1].padStart(wd[0])} ${r[2].padEnd(wd[1])} ${r[3].padEnd(wd[2])} ${r[4].padStart(wd[3])} ${r[5]} ${r[6]}`);
}
function ls(who, argv, st, res) {
  const flags = new Set(), args = [];
  for (const a of argv.slice(1)) {
    if (a.startsWith("-") && a.length > 1) { for (const f of a.slice(1)) flags.add(f); } else args.push(a);
  }
  for (const f of flags) if (!"lh".includes(f)) return { kind: "refuse", reason: `ls -${f} is not shown here; ls, ls -l and ls -lh are.` };
  if (args.length > 1) return { kind: "refuse", reason: "One directory or file at a time here." };
  const path = args[0] ?? ".", L = flags.has("l"), H = flags.has("h");
  const w = walk(st, who, path, "target");
  if (w.fail) return stopped("ls", path, w, res);
  const n = st.fs.get(w.cur);
  if (n.type !== "d") {
    return res({ checks: w.checks, out: L ? longLines(st.fs, [{ n, name: path }], H) : [path], lsFile: true });
  }
  /* r reads the names; x is needed again to look each one up for -l */
  const cr = check(who, n, "r", "target");
  const checks = [...w.checks, cr];
  if (!cr.ok) return res({ checks, err: [`ls: cannot open directory '${path}': Permission denied`], stop: "denied" });
  const kids = childrenOf(st.fs, n.path);
  if (!L) return res({ checks, out: kids.length ? [kids.map((k) => baseOf(k.path)).join("  ")] : [] });
  const cx = check(who, n, "x", "detail");
  checks.push(cx);
  if (!cx.ok) {
    const shown = path.replace(/\/$/, "");
    return res({
      checks,
      out: ["total 0", ...kids.map((k) => `${k.type}????????? ? ? ? ?            ? ${baseOf(k.path)}`)],
      err: kids.map((k) => `ls: cannot access '${shown}/${baseOf(k.path)}': Permission denied`),
      partial: true,
    });
  }
  const total = kids.reduce((a, k) => a + blocks(k), 0);
  return res({ checks, out: [`total ${H && total ? `${total.toFixed(1)}K` : total}`, ...longLines(st.fs, kids.map((k) => ({ n: k, name: baseOf(k.path) })), H)] });
}

/* creating or removing a name changes the DIRECTORY: w to change its list of
   names, x to reach it. The file's own bits are not consulted. */
function parentChecks(who, st, w) {
  const p = st.fs.get(w.cur);
  return check(who, p, "wx", "parent");
}

function echo(who, argv, st, res) {
  const ri = argv.findIndex((a) => a === ">" || a === ">>");
  if (ri < 0) return res({ out: [argv.slice(1).join(" ")] });
  if (ri !== argv.length - 2) return { kind: "refuse", reason: "Write echo TEXT > file or echo TEXT >> file." };
  const op = argv[ri], path = argv[ri + 1], text = argv.slice(1, ri).join(" ");
  const w = walk(st, who, path, "parent");
  if (w.fail) return stopped("echo", path, w, res);
  if (!w.last) return res({ checks: w.checks, err: [`bash: ${path}: Is a directory`] });
  const ex = st.fs.get(w.target);
  if (ex) {
    const c0 = check(who, st.fs.get(w.cur), "x", "pass");
    const checks = [...w.checks, c0];
    if (!c0.ok) return res({ checks, err: [deniedErr("echo", path)], stop: "denied" });
    if (ex.type === "d") return res({ checks, err: [`bash: ${path}: Is a directory`] });
    const c = check(who, ex, "w", "target");
    checks.push(c);
    if (!c.ok) return res({ checks, err: [deniedErr("echo", path)], stop: "denied" });
    ex.lines = op === ">" ? [text] : [...ex.lines, text];
    ex.date = DATE1; ex.changed = true;
    return res({ checks, change: { kind: op === ">" ? "write" : "append", path: ex.path } });
  }
  const c = parentChecks(who, st, w);
  const checks = [...w.checks, c];
  if (!c.ok) return res({ checks, err: [deniedErr("echo", path)], stop: "denied", creates: w.target });
  const p = PEOPLE[who];
  st.fs.set(w.target, { path: w.target, type: "-", owner: who, group: GNAME[p.gid], mode: 0o644, lines: [text], date: DATE1, changed: true });
  return res({ checks, change: { kind: "create", path: w.target }, creates: w.target });
}

function rm(who, argv, st, res) {
  const args = argv.slice(1);
  const force = args[0] === "-f";
  const rest = force ? args.slice(1) : args;
  if (rest.some((a) => a.startsWith("-"))) return { kind: "refuse", reason: "rm and rm -f are shown here; rm -r is not." };
  if (rest.length !== 1) return { kind: "refuse", reason: "One file at a time here." };
  const path = rest[0];
  const w = walk(st, who, path, "parent");
  if (w.fail) return stopped("rm", path, w, res);
  if (!w.last) return res({ checks: w.checks, err: [`rm: cannot remove '${path}': Is a directory`] });
  const c0 = check(who, st.fs.get(w.cur), "x", "pass");
  if (!c0.ok) return res({ checks: [...w.checks, c0], err: [deniedErr("rm", path)], stop: "denied" });
  const n = st.fs.get(w.target);
  if (!n) return force ? res({ checks: [...w.checks, c0] }) : res({ checks: [...w.checks, c0], err: [missingErr("rm", path)], stop: "missing" });
  if (n.type === "d") return res({ checks: [...w.checks, c0], err: [`rm: cannot remove '${path}': Is a directory`] });
  /* In a terminal rm asks before removing a file you cannot write; it is
     rm's own question, not a check, and -f skips it. */
  const cw = check(who, n, "w", "target");
  if (!force && !cw.ok) {
    return { kind: "refuse", reason: `In a terminal rm would first ask "remove write-protected regular file '${path}'?" and wait for an answer. Use rm -f, which does not ask.` };
  }
  const c = parentChecks(who, st, w);
  const checks = [...w.checks, c];
  const notChecked = { path: n.path, node: snap(n), role: "unchecked", need: "", cls: classOf(who, n), why: "its own permissions are not checked", ok: true };
  if (!c.ok) return res({ checks, err: [deniedErr("rm", path)], stop: "denied", untouched: notChecked });
  st.fs.delete(w.target);
  return res({ checks, change: { kind: "remove", path: n.path }, untouched: notChecked });
}

function mkdir(who, argv, st, res) {
  if (argv.length !== 2 || argv[1].startsWith("-")) return { kind: "refuse", reason: "mkdir with one directory name here." };
  const path = argv[1];
  const w = walk(st, who, path, "parent");
  if (w.fail) return stopped("mkdir", path, w, res);
  if (!w.last) return res({ checks: w.checks, err: [`mkdir: cannot create directory ‘${path}’: File exists`] });
  const c0 = check(who, st.fs.get(w.cur), "x", "pass");
  if (!c0.ok) return res({ checks: [...w.checks, c0], err: [deniedErr("mkdir", path)], stop: "denied" });
  if (st.fs.has(w.target)) return res({ checks: [...w.checks, c0], err: [`mkdir: cannot create directory ‘${path}’: File exists`] });
  const c = parentChecks(who, st, w);
  const checks = [...w.checks, c];
  if (!c.ok) return res({ checks, err: [deniedErr("mkdir", path)], stop: "denied", creates: w.target });
  st.fs.set(w.target, { path: w.target, type: "d", owner: who, group: GNAME[PEOPLE[who].gid], mode: 0o755, lines: null, date: DATE1, changed: true });
  return res({ checks, change: { kind: "mkdir", path: w.target }, creates: w.target });
}

/* chmod's modes: three or fewer octal digits, or [ugoa]*[+-=][rwx]*, joined by
   commas. With no who, bits in the umask (022) are left alone. */
const UMASK = 0o022;
export function parseMode(spec, mode) {
  if (/^[0-7]{1,4}$/.test(spec)) {
    if (spec.length === 4 && spec[0] !== "0") return { refuse: "The fourth digit sets setuid, setgid and sticky bits, which are not shown here." };
    return { mode: parseInt(spec, 8) & 0o777 };
  }
  let m = mode;
  for (const part of spec.split(",")) {
    const mt = /^([ugoa]*)([-+=][rwx]*)+$/.exec(part);
    if (!mt) {
      if (/[stX]/.test(part)) return { refuse: "s, t and X set special bits, which are not shown here." };
      if (/[-+=][ugo]/.test(part)) return { refuse: "Copying one class's letters to another (like g=u) is not shown here." };
      return { invalid: true };
    }
    const who = mt[1] || "", ops = part.slice(who.length).match(/[-+=][rwx]*/g);
    let mask = 0;
    const set = who === "" || who.includes("a") ? "ugo" : who;
    for (const c of set) mask |= { u: 0o700, g: 0o070, o: 0o007 }[c];
    const limit = who === "" ? ~UMASK & 0o777 : 0o777;
    for (const op of ops) {
      let b = 0;
      for (const c of op.slice(1)) b |= { r: 0o444, w: 0o222, x: 0o111 }[c];
      b &= mask;
      if (op[0] === "+") m |= b & limit;
      else if (op[0] === "-") m &= ~(b & limit);
      else m = (m & ~(mask & limit)) | (b & limit);
    }
  }
  return { mode: m };
}

function chmod(who, argv, st, res) {
  if (argv.length !== 3) return { kind: "refuse", reason: "Write chmod MODE file, one file at a time." };
  const [, spec, path] = argv;
  if (spec.startsWith("-") && !/^-[rwx]+$/.test(spec)) return { kind: "refuse", reason: "chmod's options (like -R) are not shown here." };
  const w = walk(st, who, path, "target");
  if (w.fail) return stopped("chmod", path, w, res);
  const n = st.fs.get(w.cur);
  const pm = parseMode(spec, n.mode);
  if (pm.refuse) return { kind: "refuse", reason: pm.refuse };
  if (pm.invalid) return res({ checks: w.checks, err: [`chmod: invalid mode: ‘${spec}’`, "Try 'chmod --help' for more information."] });
  const c = ownerCheck(who, n, "target");
  const checks = [...w.checks, c];
  if (!c.ok) return res({ checks, err: [`chmod: changing permissions of '${path}': Operation not permitted`], stop: "denied" });
  const before = n.mode;
  n.mode = pm.mode; n.changed = n.changed || before !== pm.mode;
  /* GNU chmod says so when a mode with no who left a bit on that it was asked
     to take off, because the umask protected it (`chmod -w` on rw-rw-rw-).
     A bit the umask kept from being ADDED passes without a word. */
  const err = [];
  const asked = parseMode(spec.replace(/(^|,)(?=[-+=])/g, "$1a"), before).mode;
  if (!/^[0-7]+$/.test(spec) && (pm.mode & ~asked)) {
    err.push(`chmod: ${path}: new permissions are ${modeString(n).slice(1)}, not ${modeString({ type: "-", mode: asked }).slice(1)}`);
  }
  return res({ checks, err, change: { kind: "chmod", path: n.path, before, after: pm.mode } });
}

function chown(who, argv, st, res) {
  const prog = argv[0];
  if (argv.length !== 3) return { kind: "refuse", reason: `Write ${prog} ${prog === "chown" ? "OWNER[:GROUP]" : "GROUP"} file, one file at a time.` };
  const [, spec, path] = argv;
  if (spec.startsWith("-")) return { kind: "refuse", reason: `${prog}'s options (like -R) are not shown here.` };
  let owner = null, group = null;
  if (prog === "chgrp") group = spec;
  else {
    const i = spec.indexOf(":");
    owner = i < 0 ? spec : spec.slice(0, i) || null;
    group = i < 0 ? null : spec.slice(i + 1) || null;
    if (owner && !USERS.has(owner)) return res({ err: [`chown: invalid user: ‘${spec}’`] });
    if (i >= 0 && !group && owner) group = GNAME[PEOPLE[owner]?.gid ?? 0];
  }
  if (group && !(group in GROUPS)) return res({ err: [prog === "chgrp" ? `chgrp: invalid group: ‘${spec}’` : `chown: invalid group: ‘${spec}’`] });
  const w = walk(st, who, path, "target");
  if (w.fail) return stopped(prog, path, w, res);
  const n = st.fs.get(w.cur);
  /* Only root gives a file away. The owner may change its group, to a group
     they are in. */
  const giving = owner && owner !== n.owner;
  const member = group ? PEOPLE[who].groups.includes(GROUPS[group]) : true;
  const extra = group ? { group, ok: member, why: member ? `${who} is in ${group}` : `${who} is not in ${group}` } : null;
  const c = ownerCheck(who, n, "target", extra);
  if (giving) { c.ok = false; c.why = `only root can give a file to another user`; }
  const checks = [...w.checks, c];
  if (!c.ok) {
    return res({ checks, err: [prog === "chgrp" ? `chgrp: changing group of '${path}': Operation not permitted` : `chown: changing ownership of '${path}': Operation not permitted`], stop: "denied" });
  }
  const before = { owner: n.owner, group: n.group };
  if (group) n.group = group;
  n.changed = n.changed || before.group !== n.group;
  return res({ checks, change: { kind: "chown", path: n.path, before, after: { owner: n.owner, group: n.group } } });
}

function exec(who, argv, st, res) {
  if (argv.length > 1) return { kind: "refuse", reason: "Run a script on its own here, with no arguments." };
  const path = argv[0];
  const w = walk(st, who, path, "target");
  if (w.fail) return stopped("exec", path, w, res);
  const n = st.fs.get(w.cur);
  if (n.type === "d") return res({ checks: w.checks, err: [`bash: ${path}: Is a directory`] });
  const cx = check(who, n, "x", "target");
  const checks = [...w.checks, cx];
  if (!cx.ok) return res({ checks, err: [deniedErr("exec", path)], stop: "denied" });
  /* a script is read by the program that runs it, so it needs r as well */
  const cr = check(who, n, "r", "read");
  checks.push(cr);
  if (!cr.ok) return res({ checks, err: [`/bin/bash: ${path}: Permission denied`], stop: "denied" });
  const out = [];
  for (const l of n.lines) {
    if (l.startsWith("#!") || !l.trim()) continue;
    const t = tokens(l);
    if (t.argv?.[0] !== "echo" || t.argv.includes(">") || t.argv.includes(">>")) {
      return { kind: "refuse", reason: "Only scripts whose lines are echo commands are run here." };
    }
    out.push(t.argv.slice(1).join(" "));
  }
  return res({ checks, out });
}

/* ---- history: the commands that changed something, run again first ---- */
export function historyOf(text) {
  return (text ?? "").split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = /^([a-z]+)\$\s*(.*)$/.exec(s);
    return m ? { who: m[1], line: m[2] } : { who: "?", line: s };
  });
}
export const historyText = (h) => h.map((e) => `${e.who}$ ${e.line}`).join("; ");
export function replay(h) {
  let st = initialState();
  for (const e of h) {
    const r = runLine(e.who, e.line, st);
    if (r.kind === "run") st = r.state;
  }
  return st;
}
/* worth keeping: a command that changed a file, a mode or a directory */
export const keeps = (r) => r.kind === "run" && r.change !== null;

/* ---- examples, in teaching order: each sets the person, the command, and
   the commands run before it, so it shows the same thing however it is reached ---- */
const H044 = "user$ chmod 044 hello.txt";
const NB = ["user$ chmod g+w hello.txt", "user$ chmod g-w hello.txt", "user$ chmod o-r hello.txt", "user$ chmod 600 hello.txt"];
export const PRESETS = [
  { group: "1 · Reading the ten characters", who: "user", line: "id", history: "",
    point: "Every check compares these numbers with a file's owner and group. user is in three groups: mscphm, sudo and pbsgroup." },
  { group: "1 · Reading the ten characters", who: "user", line: "ls -l", history: "",
    point: "Each line starts with ten characters: the type (d for a directory, - for a file), then three letters for the owner, three for the group and three for everyone else. A dash is a permission not given." },
  { group: "1 · Reading the ten characters", who: "user", line: "cat hello.txt", history: "",
    point: "user owns hello.txt, so only the owner's three letters count: rw-, and r is there." },

  { group: "2 · Which three letters apply", who: "amy", line: "id", history: "",
    point: "amy is in one group, mscphm, the same lab group as user." },
  { group: "2 · Which three letters apply", who: "amy", line: "cat /project/cohort/samples.tsv", history: "",
    point: "amy does not own samples.tsv but is in its group, mscphm, so the group's three letters apply: r--." },
  { group: "2 · Which three letters apply", who: "bob", line: "ls -l /project", history: "",
    point: "cohort is drwxrwx---. bob is not user and not in mscphm, so bob gets the last three letters, ---." },
  { group: "2 · Which three letters apply", who: "bob", line: "cat /project/cohort/samples.tsv", history: "",
    point: "bob stops at cohort, before reaching the file: passing through a directory needs x, and everyone else has none." },
  { group: "2 · Which three letters apply", who: "user", line: "cat hello.txt", history: H044,
    point: "The group and everyone else can read hello.txt, but its owner cannot. Only the first class that matches is used, and user is the owner." },
  { group: "2 · Which three letters apply", who: "user", line: "chmod 644 hello.txt", history: H044,
    point: "Changing the mode needs ownership, not any of the nine letters, so the owner can always put them back." },

  { group: "3 · Every directory on the path", who: "amy", line: "cat /home/user/hello.txt", history: "",
    point: "hello.txt lets everyone read it, but amy never reaches it: /home/user is drwx------, and passing through it needs x." },
  { group: "3 · Every directory on the path", who: "amy", line: "cat /home/user/hello.txt", history: "user$ chmod 750 /home/user",
    point: "With r-x for the group on /home/user, amy passes through and reads the file." },
  { group: "3 · Every directory on the path", who: "amy", line: "ls /home/user", history: "user$ chmod 710 /home/user",
    point: "x without r: amy can pass through /home/user but cannot list what is in it." },
  { group: "3 · Every directory on the path", who: "amy", line: "cat /home/user/hello.txt", history: "user$ chmod 710 /home/user",
    point: "amy can still open a file in it whose name is known." },
  { group: "3 · Every directory on the path", who: "amy", line: "ls -l /home/user", history: "user$ chmod 740 /home/user",
    point: "r without x: amy can read the names in /home/user but cannot look any of them up, so ls -l prints question marks." },
  { group: "3 · Every directory on the path", who: "amy", line: "cd /project/cohort", history: "",
    point: "cd needs x on every directory, the last one included. The prompt now shows where amy is." },

  { group: "4 · Creating and deleting change the directory", who: "amy", line: "echo \"P003 done\" >> /project/cohort/samples.tsv", history: "",
    point: "Adding a line changes the file, so it needs w on samples.tsv, and the group has only r." },
  { group: "4 · Creating and deleting change the directory", who: "amy", line: "rm -f /project/cohort/samples.tsv", history: "",
    point: "Yet amy can delete it. Removing a name changes the directory, which gives the group w and x; the file's own letters are not checked." },
  { group: "4 · Creating and deleting change the directory", who: "user", line: "rm -f hello.txt", history: "user$ chmod 444 hello.txt",
    point: "A file nobody can write is still deleted by anyone who can write its directory." },
  { group: "4 · Creating and deleting change the directory", who: "amy", line: "echo \"P003 queued\" > /project/cohort/queue.txt", history: "",
    point: "A new file is a new name in the directory, so it needs w and x on cohort. The new file belongs to amy and to mscphm, with rw-r--r--." },
  { group: "4 · Creating and deleting change the directory", who: "bob", line: "mkdir /project/results", history: "",
    point: "/project belongs to root and gives everyone else r-x: bob can look in it but cannot add a name." },

  { group: "5 · Changing permissions", who: "user", line: "chmod g+w hello.txt", history: "",
    point: "g+w adds w for the group and leaves the other eight letters as they were." },
  { group: "5 · Changing permissions", who: "user", line: "chmod g-w hello.txt", history: NB[0],
    point: "g-w takes it away again." },
  { group: "5 · Changing permissions", who: "user", line: "chmod o-r hello.txt", history: NB.slice(0, 2).join("; "),
    point: "o-r stops everyone outside the owner and the group from reading it." },
  { group: "5 · Changing permissions", who: "user", line: "chmod 600 hello.txt", history: NB.slice(0, 3).join("; "),
    point: "A number sets all nine letters at once. Each digit is 4 for r plus 2 for w plus 1 for x: 6 is rw-, 0 is ---." },
  { group: "5 · Changing permissions", who: "user", line: "chmod 666 hello.txt", history: NB.join("; "),
    point: "666 gives everyone read and write. A file of patient data should never be left like this." },
  { group: "5 · Changing permissions", who: "user", line: "./align.sh", history: "",
    point: "Running a file needs x, and align.sh has none." },
  { group: "5 · Changing permissions", who: "user", line: "chmod u+x align.sh", history: "",
    point: "u+x gives the owner x." },
  { group: "5 · Changing permissions", who: "user", line: "./align.sh", history: "user$ chmod u+x align.sh",
    point: "Now it runs. A script also needs r, because the program that runs it reads it." },
  { group: "5 · Changing permissions", who: "amy", line: "chmod 666 /project/cohort/samples.tsv", history: "",
    point: "Only the owner can change a file's mode. amy can delete samples.tsv, but cannot change its permissions." },
  { group: "5 · Changing permissions", who: "user", line: "chown amy hello.txt", history: "",
    point: "A file cannot be given away: only root can change its owner." },
  { group: "5 · Changing permissions", who: "user", line: "chgrp pbsgroup hello.txt", history: "",
    point: "Its owner can change its group, to a group they are in." },
];
