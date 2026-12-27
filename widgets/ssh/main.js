/* ssh — slot 20, "SSH Login: Encryption, Key Exchange and Signatures".
 * DRAFT 2026-12-28, for Linux notebook 09 (Tools: Connecting to Servers), its
 * key pairs, ssh-keygen, ssh-copy-id, known_hosts and authorized_keys.
 *
 * The misconception: an SSH key login sends the private key, or a password,
 * or encrypts something with the key pair. In current SSH (SSH-2, OpenSSH
 * 9.6) the key pairs only sign. A key exchange makes a session key that both
 * sides compute and neither sends; the server signs the exchange with its host
 * key, which the laptop checks against known_hosts; then you sign the same
 * exchange with your private key, and the server checks it against the public
 * key listed in authorized_keys. Nothing secret crosses the network, and
 * everything after the key exchange is encrypted with the session key.
 *
 * Four chapters, each answering the question the one before leaves open:
 *   1. symmetric encryption: one key encrypts and decrypts, but both sides
 *      need it;
 *   2. key exchange: both sides make the same key without sending it, but
 *      who is at the other end?
 *   3. digital signatures: what a private key signs, only the matching public
 *      key accepts;
 *   4. the SSH login, which uses all three, row for row in the order OpenSSH
 *      does it (model.js, checked in _lab/ssh-verify.mjs).
 *
 * Designed over twelve rounds of mocks in _lab/ (ssh-lanes-mock.html is the
 * approved one; its calls table is the record). figure.js says what each round
 * taught. The animation is a clock over the rows: one row per step.
 */
import { defineWidget } from "../core/index.js";
import { CONCEPTS } from "./model.js";
import { stateOf, durOf, render, heightOf, sentence } from "./figure.js";

const PAUSE = 500;   // between rows, when playing

defineWidget({
  slug: "ssh",
  status: "draft",
  title: "SSH Login: Encryption, Key Exchange and Signatures",
  subtitle:
    "An SSH login rests on three ideas. A session key encrypts everything once the login is under way. "
    + "A key exchange lets both sides make that key without sending it. A signature, made with a private key "
    + "and checked with the matching public key, shows who is at each end.",
  layout: "side",
  height: (v) => heightOf(stateOf(v), v.w ?? 760),

  params: {
    concept: {
      type: "segmented", label: "Show", style: "grid",
      options: CONCEPTS.map((c, i) => ({ value: c.slug, label: `${i + 1}. ${c.term}` })),
      default: CONCEPTS[0].slug,
      detail: "each one answers the question the one before leaves open; the login uses all three",
    },
    /* authoring escape hatch, first render only: rows already shown */
    shown: { type: "int", min: 0, max: 20, default: 0, hidden: true },
  },

  compute: ({ params }) => stateOf(params),

  animation: {
    stepLabel: "Next step",
    stepTitle: "Show the next message or action",
    runLabel: "Play",
    runTitle: "Show every step in turn",

    init: ({ params, state, fromScratch }) => {
      const k = fromScratch ? 0 : Math.min(state.n, Math.max(0, Number(params.shown) || 0));
      return { k, t: durOf(state, k), hold: 0, done: k >= state.n };
    },

    /* the frame that begins a row also moves it on; Play pauses between rows */
    advance: (anim, { dt, state }) => {
      if (anim.t >= durOf(state, anim.k)) {
        if (anim.k >= state.n) { anim.done = true; return false; }
        if (anim.mode !== "step" && anim.k > 0 && anim.hold < PAUSE) { anim.hold += dt; return true; }
        anim.k += 1; anim.t = 0; anim.hold = 0;
      }
      anim.t = Math.min(durOf(state, anim.k), anim.t + dt);
      if (anim.t < durOf(state, anim.k)) return true;
      if (anim.k >= state.n) { anim.done = true; return false; }
      return anim.mode !== "step";
    },
  },

  draw: ({ ctx, colors, w, state, anim }) => { render(ctx, colors, w, state, anim); },

  summary: ({ state: S, anim }) => {
    const k = anim ? anim.k : S.n;
    return `${S.concept.term}: step ${k} of ${S.n}. ${sentence(S, k)}`;
  },
});
