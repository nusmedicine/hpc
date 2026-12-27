/* Log in to a real sshd, once for every situation the ssh widget draws, and
 * write ssh-reference.json: what the ssh client printed on the screen, and the
 * order of the protocol events its -v log names (the key exchange, the host
 * key, the switch to encryption, each authentication method tried, the
 * server's answer).
 *
 * The user's keys are RSA, 4096 bits, as the notebook's ssh-keygen -t rsa -b
 * 4096 makes them; the server's host key is Ed25519, which OpenSSH prefers.
 *
 * A throwaway sshd runs as the WSL user on 127.0.0.1:2222 with its own host
 * key, in a temporary directory that is removed afterwards. The client runs
 * in a pseudo-terminal (script) so it asks its questions the way it does for
 * a person, and the answers are typed after a pause, because ssh discards
 * anything typed before it turns echo off. A sshd not running as root cannot
 * check a password, so where the widget's password is accepted the
 * reference stops at the prompt.
 *
 * Names are then put back to the widget's: 127.0.0.1:2222 becomes
 * atlas9.nus.edu.sg, the WSL user e0123456, the lab's key fingerprints and
 * paths the widget's.
 *
 *   node widgets/_lab/ssh-openssh.mjs
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

export const HOSTS = ["known", "first", "changed"];
export const KEYS = ["none", "copied", "missing", "writable"];

const scenarios = [];
for (const host of HOSTS) for (const key of KEYS) for (const phrase of key === "none" ? [false] : [false, true]) scenarios.push({ host, key, phrase });

const one = ({ host, key, phrase }) => `
echo "@@@ ${host} ${key} ${phrase}"
rm -f known_hosts home/.ssh/authorized_keys
${host === "known" ? "echo \"[127.0.0.1]:2222 $(cut -d' ' -f1,2 host_key.pub)\" > known_hosts" : ""}
${host === "changed" ? "echo \"[127.0.0.1]:2222 $(cut -d' ' -f1,2 old_host_key.pub)\" > known_hosts" : ""}
${key === "missing" ? "cp other_key.pub home/.ssh/authorized_keys" : "cat id_plain.pub id_phrase.pub > home/.ssh/authorized_keys"}
chmod ${key === "writable" ? 666 : 600} home/.ssh/authorized_keys
K=${phrase ? "id_phrase" : "id_plain"}
OPTS="-F /dev/null -v -p 2222 -o UserKnownHostsFile=$D/known_hosts -o NumberOfPasswordPrompts=1 -o ConnectTimeout=5 ${key === "none" ? "-o PubkeyAuthentication=no" : "-o IdentitiesOnly=yes -i $K"}"
( sleep 2; ${host === "first" ? "echo yes; sleep 2;" : ""} ${phrase ? "echo lab-passphrase; sleep 2;" : ""} echo not-the-password; sleep 2 ) | timeout 20 script -qc "ssh $OPTS 127.0.0.1 echo logged-in" /dev/null | tr -d '\\r'
echo "@@@ end"
`;

const script = `
D=$(mktemp -d "$HOME/sshlab.XXXX"); trap "kill \\$(cat $D/sshd.pid) 2>/dev/null; rm -rf $D" EXIT; cd $D
ssh-keygen -q -t ed25519 -N "" -f host_key; ssh-keygen -q -t ed25519 -N "" -f old_host_key
ssh-keygen -q -t rsa -b 4096 -N "" -C you@laptop -f id_plain; ssh-keygen -q -t rsa -b 4096 -N lab-passphrase -C you@laptop -f id_phrase
ssh-keygen -q -t rsa -b 4096 -N "" -f other_key
mkdir -p home/.ssh; chmod 700 home home/.ssh
cat > sshd_config <<EOF
Port 2222
ListenAddress 127.0.0.1
HostKey $D/host_key
PidFile $D/sshd.pid
AuthorizedKeysFile $D/home/.ssh/authorized_keys
StrictModes yes
UsePAM no
PasswordAuthentication yes
KbdInteractiveAuthentication no
EOF
/usr/sbin/sshd -f sshd_config -E $D/sshd.log; sleep 1
echo "@@@ fp host $(ssh-keygen -lf host_key.pub | cut -d' ' -f2)"
echo "@@@ fp old $(ssh-keygen -lf old_host_key.pub | cut -d' ' -f2)"
echo "@@@ fp plain $(ssh-keygen -lf id_plain.pub | cut -d' ' -f2)"
echo "@@@ fp phrase $(ssh-keygen -lf id_phrase.pub | cut -d' ' -f2)"
echo "@@@ dir $D"
${scenarios.map(one).join("")}
echo "@@@ version $(ssh -V 2>&1)"
`;

const raw = execFileSync("wsl", ["-e", "bash", "-s"], { input: script, encoding: "utf8", maxBuffer: 1 << 26, timeout: 900000 });

/* the protocol events, as the -v log names them */
const EVENTS = [
  [/^debug1: Connection established/, "connect"],
  [/^debug1: SSH2_MSG_KEXINIT sent/, "kexinit"],
  [/^debug1: expecting SSH2_MSG_KEX_ECDH_REPLY/, "kex-sent"],
  [/^debug1: SSH2_MSG_KEX_ECDH_REPLY received/, "kex-reply"],
  [/^debug1: Server host key:/, "host-key"],
  [/^debug1: Host '.*' is known and matches/, "host-known"],
  [/^debug1: SSH2_MSG_NEWKEYS received/, "encrypted"],
  [/^debug1: Next authentication method: publickey/, "try-key"],
  [/^debug1: Offering public key:/, "offer"],
  [/^debug1: Server accepts key:/, "key-ok"],
  [/^debug1: Next authentication method: password/, "try-password"],
  [/^debug1: Authenticated to/, "authenticated"],
];

const fp = {}, ref = { scenarios: [] };
let dir = "", cur = null;
for (const line of raw.split("\n")) {
  let m;
  if ((m = /^@@@ fp (\w+) (\S+)/.exec(line))) { fp[m[1]] = m[2]; continue; }
  if ((m = /^@@@ dir (\S+)/.exec(line))) { dir = m[1]; continue; }
  if ((m = /^@@@ version (.*)/.exec(line))) { ref.openssh = m[1].trim(); continue; }
  if ((m = /^@@@ (\w+) (\w+) (true|false)$/.exec(line))) { cur = { host: m[1], key: m[2], phrase: m[3] === "true", screen: [], events: [] }; continue; }
  if (line === "@@@ end") { ref.scenarios.push(cur); cur = null; continue; }
  if (!cur) continue;
  const ev = EVENTS.find(([re]) => re.test(line));
  if (ev) { cur.events.push(ev[1]); continue; }
  /* "Authenticated to" is printed only because of -v; a person without -v sees nothing there */
  if (/^Authenticated to/.test(line)) { cur.events.push("authenticated"); continue; }
  if (/^debug\d:|^OpenSSH_|^Transferred:|^Bytes per second|^Session terminated|^Shell cwd/.test(line)) continue;
  /* the questions ssh asks go in the timeline too, so their order against the protocol is checked */
  if (/Are you sure you want to continue connecting/.test(line)) cur.events.push("ask-host");
  if (/^Enter passphrase for key/.test(line)) cur.events.push("ask-passphrase");
  if (/'s password: ?$/.test(line)) cur.events.push("ask-password");
  if (/WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED/.test(line)) cur.events.push("warn-changed");
  cur.screen.push(line);
}

/* the widget's names for the lab's */
const WIDGET = {
  host: "SHA256:Ow0kq2mYg7Xb8pZ0QxkV3c1oF9h5Dn2YtR4uJvLsE6A",
  old: "SHA256:7cJ3lP0qWm9xT2hVb5Nk8YzR1sFd4GaQe6UoXiB0yHw",
  key: "SHA256:q4V8nR2cXw6Lh0TzK5mJ9bYs3dPf1GuE7oAiN8kWx2Q",
};
const rename = (s) => s
  .replaceAll(`'[127.0.0.1]:2222 ([127.0.0.1]:2222)'`, `'atlas9.nus.edu.sg (192.0.2.10)'`)
  .replaceAll("[127.0.0.1]:2222", "atlas9.nus.edu.sg")
  .replaceAll("127.0.0.1", "atlas9.nus.edu.sg")
  .replace(/^\w+@atlas9/, "e0123456@atlas9")
  .replaceAll(`${dir}/known_hosts`, "/home/you/.ssh/known_hosts")
  .replaceAll("'id_phrase'", "'/home/you/.ssh/id_rsa'")
  .replaceAll(fp.host, WIDGET.host).replaceAll(fp.old, WIDGET.old)
  .replaceAll(fp.plain, WIDGET.key).replaceAll(fp.phrase, WIDGET.key);
for (const s of ref.scenarios) {
  s.screen = s.screen.map(rename);
  /* the echo of what was typed comes back before ssh turns echo off; drop it */
  s.screen = s.screen.filter((l) => !["yes", "lab-passphrase", "not-the-password", ""].includes(l.trim()) || /\?/.test(l));
}
ref.note = "Where the widget's password is accepted, the lab's sshd (not root) cannot check one; compare up to the password prompt.";
writeFileSync(new URL("./ssh-reference.json", import.meta.url), JSON.stringify(ref, null, 1) + "\n");
console.log(`${ref.scenarios.length} scenarios written (${ref.openssh})`);
