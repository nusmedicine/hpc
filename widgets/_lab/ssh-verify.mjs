/* Checks the ssh model against a real login (ssh-reference.json, written by
 * ssh-openssh.mjs from OpenSSH 9.6 in WSL):
 *   - the model's steps name the same ssh -v events, in the same order;
 *   - its terminal shows the same lines, in the same order.
 * The reference typed a wrong password (its sshd, not root, cannot check
 * one), so where the model's password is accepted both are compared up to
 * the password prompt. The reference ran `echo logged-in` where the model
 * draws a shell prompt.
 * Then the rules the figure relies on: no private item is ever sent except
 * a password, everything after the switch is encrypted, a passphrase is
 * asked only for a key the server accepted.
 *
 * Last, the four chapters the widget draws (M.CONCEPTS): the login's rows name
 * login(LOGIN)'s steps in order, no message carries a private key or a secret,
 * every message after the switch is encrypted and none before it, and every
 * key, signature and half names an owner.
 *
 *   node widgets/_lab/ssh-verify.mjs
 */
import { readFileSync } from "node:fs";
import * as M from "../ssh/model.js";

const ref = JSON.parse(readFileSync(new URL("./ssh-reference.json", import.meta.url), "utf8"));
let n = 0, bad = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log("FAIL", msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}\n   model: ${JSON.stringify(a)}\n   ssh:   ${JSON.stringify(b)}`);

const settings = [];
for (const host of M.HOSTS.map((h) => h.key))
  for (const setup of M.SETUPS.map((s) => s.key))
    for (const phrase of setup === "none" ? [false] : [false, true])
      for (const writable of setup === "copied" ? [false, true] : [false])
        settings.push({ host, setup, phrase, writable });

const cut = (a, last) => { const i = a.indexOf(last); return i < 0 ? a : a.slice(0, i + 1); };
for (const p of settings) {
  const name = JSON.stringify(p);
  const r = ref.scenarios.find((s) => s.host === p.host && s.key === M.refKey(p) && s.phrase === p.phrase);
  ok(r, `${name}: no reference`); if (!r) continue;
  const L = M.login(p);
  let ev = L.steps.flatMap((s) => s.events), screen = L.steps.flatMap((s) => s.screen);
  let rev = r.events, rscreen = r.screen.filter((l) => l !== "logged-in");
  if (ev.includes("ask-password")) { ev = cut(ev, "ask-password"); rev = cut(rev, "ask-password"); }
  const pw = `${M.USER}@${M.HOST}'s password: `;
  if (screen.includes(pw)) { screen = cut(screen, pw); rscreen = cut(rscreen, pw); }
  else screen = screen.filter((l) => l !== M.PROMPT);
  eq(ev, rev, `${name}: events`);
  eq(screen, rscreen, `${name}: screen`);

  /* the rules */
  const sw = L.steps.findIndex((s) => s.id === "encrypt");
  L.steps.forEach((s, i) => {
    if (s.kind === "send") for (const it of s.items) ok(it.role !== "private" || (it.text === "password" && s.encrypted), `${name}: ${s.id} sends ${it.text}`);
    if (sw >= 0 && i > sw) ok(s.encrypted, `${name}: ${s.id} after the switch is encrypted`);
    if (sw >= 0 && i <= sw) ok(!s.encrypted, `${name}: ${s.id} before the switch is not encrypted`);
    ok(typeof s.sentence === "string" && s.sentence.length > 20 && !/\.\.|  /.test(s.sentence), `${name}: ${s.id} sentence`);
  });
  ok(L.steps.some((s) => s.id === "passphrase") === (p.phrase && p.setup === "copied" && !p.writable && p.host !== "changed"), `${name}: passphrase asked only for an accepted key`);
  ok(L.ok === (p.host !== "changed"), `${name}: outcome`);
  ok(L.secrets.length === (L.steps.some((s) => s.id === "password") ? 1 : 0), `${name}: secrets sent`);
  ok(L.steps.filter((s) => s.end).length === 1 && L.steps.at(-1).end, `${name}: one end, last`);
}
ok(settings.length === 21, "21 settings");
/* the scenarios: seven, each a setting the reference has, each but 6 and 7 one change from the one before */
ok(M.SCENARIOS.length === 7, "seven scenarios");
const diff = (a, b) => Object.keys(a).filter((k) => a[k] !== b[k]).length;
M.SCENARIOS.forEach((sc, i) => {
  ok(settings.some((p) => diff(p, sc.settings) === 0), `scenario ${sc.n}: a checked setting`);
  const base = i === 0 ? null : i >= 5 ? M.SCENARIOS[3] : M.SCENARIOS[i - 1];
  if (base) ok(diff(sc.settings, base.settings) === 1, `scenario ${sc.n}: one change from ${base.n}`);
  ok(new Set(M.SCENARIOS.map((x) => JSON.stringify(x.settings))).size === 7, "scenarios distinct");
});
/* the chapters */
ok(M.CONCEPTS.map((c) => c.slug).join() === "symmetric,exchange,signatures,login", "four chapters, in order");
const login = M.conceptOf("login");
eq(login.events.flatMap((e) => e.model ?? []), M.login(M.LOGIN).steps.map((s) => s.id), "login rows name the model's steps in order");
const flat = (it) => (it.kind === "boxed" ? [it, ...it.content.flatMap(flat)] : [it]);
for (const c of M.CONCEPTS) {
  const sw = c.events.findIndex((e) => e.t === "switch");
  ok(c.slug !== "login" || sw >= 0, `${c.slug}: the login has a switch`);
  ok(typeof c.term === "string" && typeof c.gloss === "string" && typeof c.intro === "string", `${c.slug}: words`);
  for (const s of ["L", "S"]) for (const [it, lab] of c.holds[s]) ok(it && typeof lab === "string", `${c.slug}: holding ${lab}`);
  c.events.forEach((e, i) => {
    const items = [...(e.chips ?? []), ...(e.chipsS ?? [])].flatMap(flat);
    for (const it of items) {
      ok(["key", "sig", "chal", "num", "data", "boxed", "arrow"].includes(it.kind), `${c.slug} row ${i + 1}: glyph ${it.kind}`);
      if (it.kind === "sig" || (it.kind === "key" && it.role !== "session")) ok(it.pair === "you" || it.pair === "srv", `${c.slug} row ${i + 1}: ${it.kind} has an owner`);
    }
    ok(["msg", "local", "switch"].includes(e.t), `${c.slug} row ${i + 1}: type`);
    if (e.t === "msg") {
      ok(e.from === "L" || e.from === "S", `${c.slug} row ${i + 1}: sender`);
      ok(typeof e.label === "string" && e.label.length > 0, `${c.slug} row ${i + 1}: label`);
      for (const it of items) ok(it.role !== "private", `${c.slug} row ${i + 1}: sends nothing private`);
      if (sw >= 0) ok(Boolean(e.encrypted) === i > sw, `${c.slug} row ${i + 1}: encrypted exactly after the switch`);
    }
    if (e.t === "local") ok(["L", "S", "both"].includes(e.at), `${c.slug} row ${i + 1}: where`);
  });
}
console.log(`ssh: ${n} checks, ${bad} failed`);
if (bad) process.exit(1);
