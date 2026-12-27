/* ssh/model.js — the model of widget 20, "SSH: Keys, Signatures and the
 * Session Key". Pure, no DOM.
 *
 * Two parts.
 *
 * 1. login(p): one login with ssh, as the sequence of messages and checks
 *    OpenSSH 9.6 goes through. The order of the steps, and every line the
 *    terminal shows, are checked against a real ssh and sshd in
 *    _lab/ssh-verify.mjs (_lab/ssh-openssh.mjs, _lab/ssh-reference.json).
 *    Each step names the events of ssh -v it stands for. The widget draws the
 *    default setting only (host key already in known_hosts, your public key
 *    copied, no passphrase); the other settings stay because the verify
 *    script checks them against the same reference, and a later widget may
 *    want a refused login.
 *
 * 2. CONCEPTS: the four chapters the widget steps through, as rows of a
 *    three-lane diagram (laptop, network, server). Each row of the SSH login
 *    names the login() steps it stands for in `model`, and the verify script
 *    asserts that, read in order, they are exactly login(LOGIN)'s steps.
 *
 * User authentication is drawn the way SSH-2 does it: the client signs data
 * unique to the connection (made from the key exchange, so drawn as the two
 * halves) with the private key, and the server checks the signature with the
 * public key. Nothing is encrypted with a user's key, so public-key
 * encryption is not one of the chapters (Kenneth, 2026-12-28, after a round
 * that taught it: "work out the current ssh mechanism and the minimal
 * concepts needed to explain it").
 */

export const USER = "e0123456";
export const HOST = "atlas9.nus.edu.sg";
export const IP = "192.0.2.10";
export const FP_HOST = "SHA256:Ow0kq2mYg7Xb8pZ0QxkV3c1oF9h5Dn2YtR4uJvLsE6A";
export const FP_OLD = "SHA256:7cJ3lP0qWm9xT2hVb5Nk8YzR1sFd4GaQe6UoXiB0yHw";
export const COMMAND = `ssh ${USER}@${HOST}`;
export const PROMPT = `[${USER}@atlas9 ~]$`;

export const HOSTS = [
  { key: "known", label: "Saved earlier" },
  { key: "first", label: "Not saved yet" },
  { key: "changed", label: "Changed" },
];
export const SETUPS = [
  { key: "none", label: "No key pair" },
  { key: "keygen", label: "ssh-keygen only" },
  { key: "copied", label: "ssh-keygen and ssh-copy-id" },
];

/* The seven scenarios, in the order a student meets them. Each changes one
 * thing from the one before (6 and 7 change one thing from 4). */
export const SCENARIOS = [
  { group: "Setting up key login", title: "First login, with a password",
    settings: { host: "first", setup: "none" },
    intro: "Your first login to atlas9. You have no key pair, and atlas9 is not in your known_hosts yet.",
    lesson: "On a first login ssh asks you to check the server's fingerprint. The password crosses the network, encrypted." },
  { group: "Setting up key login", title: "The next login",
    settings: { host: "known", setup: "none" },
    intro: "The same login again. Compared with 1, atlas9's host key is now saved in known_hosts.",
    lesson: "No question this time: the host key matched the saved one. The password still crosses the network." },
  { group: "Setting up key login", title: "After ssh-keygen",
    settings: { host: "known", setup: "keygen" },
    intro: "You have run ssh-keygen -t rsa -b 4096, which made id_rsa and id_rsa.pub on the laptop. Nothing was copied to atlas9.",
    lesson: "A key pair on the laptop alone changes nothing: the server has no copy of the public key, so it refuses the key and ssh asks for the password." },
  { group: "Setting up key login", title: "After ssh-copy-id",
    settings: { host: "known", setup: "copied" },
    intro: `You have run ssh-copy-id ${"e0123456"}@atlas9.nus.edu.sg, which added id_rsa.pub to ~/.ssh/authorized_keys on atlas9. It asked for your password once.`,
    lesson: "The key is accepted, and the laptop proves it holds the private key by signing. No password was used, and no secret crossed the network." },
  { group: "Setting up key login", title: "A key with a passphrase",
    settings: { host: "known", setup: "copied", phrase: true },
    intro: "As 4, but id_rsa was made with a passphrase, which locks the file on the laptop.",
    lesson: "The passphrase is asked on the laptop, after the server accepts the key, and is never sent." },
  { group: "When it goes wrong", title: "Copied, but it still asks for the password",
    settings: { host: "known", setup: "copied", writable: true },
    intro: "As 4, but other users can write to ~/.ssh/authorized_keys on atlas9 (its mode is -rw-rw-rw-).",
    lesson: "sshd ignores an authorized_keys file that other users could change, so the key is refused and ssh asks for the password without saying why. chmod 600 ~/.ssh/authorized_keys on atlas9 fixes it." },
  { group: "When it goes wrong", title: "The server's host key changed",
    settings: { host: "changed", setup: "copied" },
    intro: "As 4, but atlas9's host key is not the one saved in known_hosts. The server may have been reinstalled, or another machine may be answering for it.",
    lesson: "ssh stops before sending your user name or your key. Once the administrators confirm the key was changed, the ssh-keygen -R line that ssh prints removes the old entry." },
].map((s, i) => ({ n: i + 1, ...s, settings: { phrase: false, writable: false, ...s.settings } }));

/* the reference's name for a setting: which key the client had, and where */
export const refKey = ({ setup, writable }) =>
  setup === "none" ? "none" : setup === "keygen" ? "missing" : writable ? "writable" : "copied";

const PUB = "public", PRIV = "private", PLAIN = "plain";

/** What each machine holds before the login, and after each step. */
export function filesOf(p) {
  return {
    laptop: [
      ...(p.setup === "none" ? [] : [
        { name: "~/.ssh/id_rsa", role: PRIV, note: p.phrase ? "private key, locked by a passphrase" : "private key" },
        { name: "~/.ssh/id_rsa.pub", role: PUB, note: "public key" },
      ]),
      { name: "~/.ssh/known_hosts", role: PUB, id: "known", note: p.host === "known" ? `atlas9: ${short(FP_HOST)}` : p.host === "changed" ? `atlas9: ${short(FP_OLD)}` : "no entry for atlas9" },
    ],
    server: [
      { name: "/etc/ssh/ssh_host_ed25519_key", role: PRIV, note: "host private key" },
      { name: "/etc/ssh/ssh_host_ed25519_key.pub", role: PUB, note: "host public key" },
      { name: "~/.ssh/authorized_keys", role: PUB, id: "auth",
        note: p.setup === "copied" ? (p.writable ? "your public key; -rw-rw-rw-" : "your public key; -rw-------") : "your public key is not here" },
    ],
  };
}
export const short = (fp) => fp.slice(0, 15) + "…";

/** The login, one step at a time. */
export function login(p) {
  const steps = [];
  const add = (s) => steps.push({ items: [], screen: [], events: [], encrypted: false, result: null, ...s });
  const enc = () => steps.some((s) => s.id === "encrypt");

  /* opening the connection and the laptop's half are one step: the lesson is the login, not TCP */
  add({ id: "kex-out", kind: "send", from: "laptop", label: "connect to port 22; key exchange: the laptop's half",
    items: [{ text: "its half", role: PUB }], events: ["connect", "kexinit", "kex-sent"],
    sentence: `ssh connects to ${HOST} on port 22 and sends its half of the key exchange, a number made for this connection only. Nothing is encrypted yet, and anyone may see it.` });
  add({ id: "kex-in", kind: "send", from: "server", label: "key exchange: the server's half",
    items: [{ text: "its half", role: PUB }, { text: "host public key", role: PUB }, { text: "signature", role: PLAIN }],
    events: ["kex-reply", "host-key"],
    sentence: "The server sends its half, its host public key, and a signature made with its host private key. From the two halves each side computes the same session key, which is never sent. The session key will encrypt the connection; the host key pair only proves which server this is." });

  if (p.host === "known") {
    add({ id: "host", kind: "check", at: "laptop", label: "host key matches known_hosts", result: "granted", events: ["host-known"],
      sentence: `ssh looks up ${HOST} in ~/.ssh/known_hosts. The saved fingerprint matches the host key just received, so this is the same server as before.` });
  } else if (p.host === "first") {
    add({ id: "host", kind: "check", at: "laptop", label: "not in known_hosts: ask, then save", result: "granted", events: ["ask-host"], saves: "known",
      screen: [
        `The authenticity of host '${HOST} (${IP})' can't be established.`,
        `ED25519 key fingerprint is ${FP_HOST}.`,
        "This key is not known by any other names.",
        "Are you sure you want to continue connecting (yes/no/[fingerprint])? yes",
        `Warning: Permanently added '${HOST}' (ED25519) to the list of known hosts.`,
      ],
      sentence: `${HOST} has no entry in ~/.ssh/known_hosts, so ssh shows the host key's fingerprint and asks. Answering yes saves it; later logins are checked against it.` });
  } else {
    add({ id: "host", kind: "check", at: "laptop", label: "host key differs from known_hosts", result: "denied", events: ["warn-changed"], end: true,
      screen: [
        "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
        "@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @",
        "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
        "IT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!",
        "Someone could be eavesdropping on you right now (man-in-the-middle attack)!",
        "It is also possible that a host key has just been changed.",
        "The fingerprint for the ED25519 key sent by the remote host is",
        `${FP_HOST}.`,
        "Please contact your system administrator.",
        "Add correct host key in /home/you/.ssh/known_hosts to get rid of this message.",
        "Offending ED25519 key in /home/you/.ssh/known_hosts:1",
        "  remove with:",
        `  ssh-keygen -f '/home/you/.ssh/known_hosts' -R '${HOST}'`,
        `Host key for ${HOST} has changed and you have requested strict checking.`,
        "Host key verification failed.",
      ],
      sentence: `The host key received does not match the one saved in ~/.ssh/known_hosts, so ssh closes the connection before sending your user name. Either the server's key was replaced, or another machine is answering for ${HOST}.` });
    return finish(steps, p);
  }

  add({ id: "encrypt", kind: "switch", label: "both sides switch to the session key", events: ["encrypted"],
    sentence: "Both sides switch to the session key. Everything sent from here on is encrypted." });

  const password = () => {
    add({ id: "ask-password", kind: "prompt", at: "laptop", label: "ask for the password", events: ["try-password", "ask-password"], encrypted: enc(),
      screen: [`${USER}@${HOST}'s password: `],
      sentence: `ssh asks for the password of ${USER} on ${HOST}.` });
    add({ id: "password", kind: "send", from: "laptop", label: "the password", items: [{ text: "password", role: PRIV }], encrypted: true,
      sentence: "The password is sent inside the encrypted connection. The server receives the password itself." });
    add({ id: "check-password", kind: "check", at: "server", label: "password matches the account", result: "granted", encrypted: true,
      sentence: "sshd checks the password against the one stored for the account, and it matches." });
    add({ id: "in", kind: "send", from: "server", label: "login accepted; a shell starts", encrypted: true, screen: [PROMPT], end: true,
      sentence: "The server accepts the login and starts a shell." });
  };

  if (p.setup === "none") { password(); return finish(steps, p); }

  add({ id: "offer", kind: "send", from: "laptop", label: "your user name and public key",
    items: [{ text: USER, role: PLAIN }, { text: "id_rsa.pub", role: PUB }], encrypted: true, events: ["try-key", "offer"],
    sentence: "The laptop sends your user name and your public key, id_rsa.pub, and asks whether the server accepts it." });

  if (p.setup === "copied" && !p.writable) {
    add({ id: "lookup", kind: "check", at: "server", label: "key is in authorized_keys", result: "granted", encrypted: true,
      sentence: `sshd finds the same public key in ~/.ssh/authorized_keys of ${USER}, where ssh-copy-id put it.` });
    add({ id: "key-ok", kind: "send", from: "server", label: "this key would be accepted", encrypted: true, events: ["key-ok"],
      sentence: "The server replies that it accepts this key if the laptop proves it holds the matching private key." });
    if (p.phrase) add({ id: "passphrase", kind: "prompt", at: "laptop", label: "ask for the passphrase; unlock id_rsa", encrypted: true, events: ["ask-passphrase"],
      screen: ["Enter passphrase for key '/home/you/.ssh/id_rsa': "],
      sentence: "The private key file is locked with a passphrase, so ssh asks for it. The passphrase unlocks the file on the laptop and is not sent." });
    add({ id: "sign", kind: "send", from: "laptop", label: "a signature made with id_rsa", items: [{ text: "signature", role: PLAIN }], encrypted: true,
      sentence: "The laptop signs data unique to this connection with the private key and sends the signature. The private key stays on the laptop." });
    add({ id: "verify", kind: "check", at: "server", label: "signature checks out with the public key", result: "granted", encrypted: true,
      sentence: "sshd checks the signature with the public key from authorized_keys. Only the matching private key can make a signature that passes." });
    add({ id: "in", kind: "send", from: "server", label: "login accepted; a shell starts", encrypted: true, events: ["authenticated"], screen: [PROMPT], end: true,
      sentence: "The server accepts the login and starts a shell." });
    return finish(steps, p);
  }

  add({ id: "lookup", kind: "check", at: "server", result: "denied", encrypted: true,
    label: p.setup === "keygen" ? "key is not in authorized_keys" : "authorized_keys is writable by others: ignored",
    sentence: p.setup === "keygen"
      ? "sshd does not find the key in ~/.ssh/authorized_keys. ssh-keygen made the pair on the laptop, but the public key has not been copied to the server."
      : "The key is in ~/.ssh/authorized_keys, but other users can write to that file, so sshd ignores it. Its log records \"bad ownership or modes\"; ssh shows nothing." });
  add({ id: "refused", kind: "send", from: "server", label: "refused; publickey or password remain", encrypted: true,
    sentence: "The server refuses the key and names the methods left to try: publickey and password. ssh has no other key, so it asks for the password." + (p.phrase ? " The private key was never used, so ssh did not ask for its passphrase." : "") });
  password();
  return finish(steps, p);
}

function finish(steps, p) {
  /* what crossed the network, and what never did */
  const sent = steps.filter((s) => s.kind === "send").flatMap((s) => s.items);
  const secrets = sent.filter((i) => i.role === PRIV).map((i) => i.text);
  const stayed = [p.setup !== "none" && "private key", p.setup !== "none" && p.phrase && "passphrase", "host private key", "session key"].filter(Boolean);
  const ok = steps.at(-1).id === "in";
  return { steps, ok, secrets, stayed, files: filesOf(p) };
}

/* ---------------- the chapters ---------------- */

/** The setting the SSH login chapter draws. */
export const LOGIN = { host: "known", setup: "copied", phrase: false, writable: false };

/* What a row carries, as glyphs. `pair` is whose key pair: "you" (your
   laptop's) or "srv" (the server's). A num's owner follows its letter, a/A the
   laptop's, b/B the server's. */
export const key = (role, pair) => ({ kind: "key", role, pair });
export const sig = (pair) => ({ kind: "sig", pair });
export const chal = () => ({ kind: "chal" });
export const num = (value, role) => ({ kind: "num", value, role });
export const data = () => ({ kind: "data" });
/** Something encrypted: its contents drawn in a box with a padlock in the colour of the key used. */
export const boxed = (content, role) => ({ kind: "boxed", content, role });
export const arrow = () => ({ kind: "arrow" });
export const numOwner = (it) => it.pair ?? (/^[aA]/.test(it.value) ? "you" : "srv");

/* Each chapter:
     holds   what each side has before the first row: [glyph, name, where it lives]
     msg     a message from one side to the other (from: L or S), its glyphs
             starting in the sender's lane and landing in the receiver's;
             encrypted: true draws an encrypted box crossing
     local   something one side does (at: L, S or both; labelS/chipsS for the
             server's half of a "both" row). With an arrow among its glyphs it
             makes something; with ok it is a check that passes
     switch  from here on every message is encrypted with the session key
   cap is the sentence beside the row. */
export const CONCEPTS = [
  {
    slug: "symmetric",
    term: "Symmetric encryption",
    gloss: "One key both encrypts and decrypts. In SSH this key is the session key, and it encrypts everything once the login is under way.",
    holds: { L: [[data(), "your data"], [key("session"), "session key"]], S: [] },
    intro: "The laptop has data to send and a session key to encrypt it with. The server has no key yet.",
    events: [
      { t: "msg", from: "L", label: "a copy of the session key", chips: [key("session")], cap: "The server needs the same key to decrypt anything the laptop encrypts, so the laptop sends it a copy." },
      { t: "local", at: "L", label: "encrypt", chips: [data(), key("session"), arrow(), boxed([data()], "session")], cap: "The session key turns the data into encrypted data." },
      { t: "msg", from: "L", label: "your data, encrypted", chips: [boxed([data()], "session")], cap: "The encrypted data crosses the network." },
      { t: "local", at: "S", label: "decrypt", chips: [boxed([data()], "session"), key("session"), arrow(), data()], cap: "The same session key turns it back into the data." },
    ],
  },
  {
    slug: "exchange",
    term: "Key exchange",
    gloss: "Each side keeps a secret and sends a half made from it. Combining the other side's half with your own secret gives both sides the same session key, which is never sent.",
    holds: { L: [[num("a", "private"), "laptop's secret"]], S: [[num("b", "private"), "server's secret"]] },
    intro: "Each side picks a secret number it never sends. Blue is the laptop\u2019s, magenta the server\u2019s; a filled box is a secret, an outlined one is sent.",
    events: [
      { t: "local", at: "both", label: "make half A", chips: [num("a", "private"), arrow(), num("A", "public")], labelS: "make half B", chipsS: [num("b", "private"), arrow(), num("B", "public")],
        cap: "Each side makes a half from its secret. Working the secret back out of the half is impractical." },
      { t: "msg", from: "L", label: "half A", chips: [num("A", "public")] },
      { t: "msg", from: "S", label: "half B", chips: [num("B", "public")], cap: "The halves cross the network in the open." },
      { t: "local", at: "both", label: "combine", chips: [num("B", "public"), num("a", "private"), arrow(), key("session")], labelS: "combine", chipsS: [num("A", "public"), num("b", "private"), arrow(), key("session")],
        cap: "Each side combines the other's half with its own secret. Both get the same session key." },
    ],
  },
  {
    slug: "signatures",
    term: "Digital signatures",
    gloss: "A key pair: a private key and a public key made together. What the private key signs, only the public key of the same pair accepts.",
    holds: { L: [[key("private", "you"), "your private key", "the file id_rsa; never leaves the laptop"], [key("public", "you"), "your public key", "the file id_rsa.pub"]],
      S: [[key("public", "you"), "your public key", "listed in authorized_keys"]] },
    intro: "You made a key pair with ssh-keygen; both keys are drawn in blue with an L, the laptop's pair; the private key is filled, the public key outlined. ssh-copy-id put a copy of the public key on the server. The private key never leaves the laptop.",
    events: [
      { t: "local", at: "S", label: "make a challenge", chips: [chal()], cap: "A random value, new every time." },
      { t: "msg", from: "S", label: "challenge", chips: [chal()] },
      { t: "local", at: "L", label: "sign it", chips: [chal(), key("private", "you"), arrow(), sig("you")], cap: "Your private key turns the challenge into a signature. Only that key can make it." },
      { t: "msg", from: "L", label: "signature", chips: [sig("you")], cap: "The signature crosses the network; the private key stays on the laptop." },
      { t: "local", at: "S", label: "check it", chips: [sig("you"), key("public", "you")], ok: true, cap: "Your public key accepts it for this challenge, so whoever answered holds your private key." },
    ],
  },
  {
    slug: "login",
    term: "The SSH login",
    gloss: "A key exchange makes the session key. The server signs the halves and so do you, each with a private key. Everything after is encrypted with the session key.",
    holds: {
      L: [[key("private", "you"), "your private key", "id_rsa; stays on the laptop"], [key("public", "srv"), "server's public key", "in known_hosts, saved on first visit"],
        [num("a", "private"), "a new secret", "for this connection only"]],
      S: [[key("private", "srv"), "server's private key", "the host key; stays on the server"], [key("public", "you"), "your public key", "in authorized_keys, via ssh-copy-id"],
        [num("b", "private"), "a new secret", "for this connection only"]] },
    intro: "You type ssh user@server. Both key pairs already exist: blue with L is yours, magenta with S the server's. Filled keys are private, outlined keys public. known_hosts is the laptop's list of servers it has connected to, with each one's public key; authorized_keys is the server's list of public keys allowed to log in to your account.",
    events: [
      { t: "local", at: "L", label: "make half A", chips: [num("a", "private"), arrow(), num("A", "public")], cap: "Key exchange: the laptop makes a half from its secret." },
      { t: "msg", from: "L", label: "half A", chips: [num("A", "public")], model: ["kex-out"] },
      { t: "local", at: "S", label: "make half B", chips: [num("b", "private"), arrow(), num("B", "public")], cap: "The server makes its own half from its secret." },
      { t: "local", at: "S", label: "combine", chips: [num("A", "public"), num("b", "private"), arrow(), key("session")], cap: "It combines half A with its secret: the session key." },
      { t: "local", at: "S", label: "sign the halves", chips: [num("A", "public"), num("B", "public"), key("private", "srv"), arrow(), sig("srv")],
        cap: "It signs both halves with its private key, so the laptop can tell it swapped halves with the real server and not with someone in the middle." },
      { t: "msg", from: "S", label: "half B, public key, signature", chips: [num("B", "public"), key("public", "srv"), sig("srv")], model: ["kex-in"] },
      { t: "local", at: "L", label: "combine", chips: [num("B", "public"), num("a", "private"), arrow(), key("session")], cap: "The laptop combines half B with its secret: the same session key. It never crossed the network." },
      { t: "local", at: "L", label: "check with known_hosts key", chips: [sig("srv"), key("public", "srv")], ok: true, model: ["host"],
        cap: "The server's public key saved in known_hosts accepts the signature: this is the server you connected to before. (On a first visit nothing is saved yet: ssh shows the key's fingerprint, asks you to confirm, and saves it.)" },
      { t: "switch", model: ["encrypt"], cap: "From here on, every message is encrypted with the session key before it leaves and decrypted when it arrives." },
      { t: "msg", from: "L", label: "your public key", chips: [key("public", "you")], encrypted: true, model: ["offer"], cap: "Which key pair you will sign with." },
      { t: "local", at: "S", label: "listed in authorized_keys", ok: true, model: ["lookup"], cap: "This public key is allowed to log in to your account." },
      { t: "msg", from: "S", label: "key accepted", chips: [data()], encrypted: true, model: ["key-ok"] },
      { t: "local", at: "L", label: "sign the halves", chips: [num("A", "public"), num("B", "public"), key("private", "you"), arrow(), sig("you")],
        cap: "You sign the same two halves with your private key. They are new for every connection, so they work as the challenge: an old signature never fits a new login." },
      { t: "msg", from: "L", label: "your signature", chips: [sig("you")], encrypted: true, model: ["sign"] },
      { t: "local", at: "S", label: "check with your public key", chips: [sig("you"), key("public", "you")], ok: true, model: ["verify"], cap: "Your public key from authorized_keys accepts the signature: it is you." },
      { t: "msg", from: "S", label: "logged in: a shell starts", chips: [data()], encrypted: true, model: ["in"], cap: "Everything you type and see from now on travels encrypted." },
    ],
  },

];

export const conceptOf = (slug) => CONCEPTS.find((c) => c.slug === slug) ?? CONCEPTS[0];
