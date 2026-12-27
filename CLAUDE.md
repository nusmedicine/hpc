# CLAUDE.md

Interactive widgets for teaching **high performance computing for precision
medicine** at NUS Medicine.

**This repo produces widgets and nothing else**: a static site, a gallery and a
page per widget. The teaching material lives in the course's own lessons and
reaches a widget **by a link**, which opens it in a new tab.

The architecture, the scaffold in `widgets/core/`, the scripts and the working
method were cloned from `../book-statml` on 2026-11-29. That repo holds 97
shipped widgets built this way and is the reference for anything not yet
exercised here: an animation, a pile, a gate, clickable regions, a reference
table checked against R or Python.

## Read these before changing anything

| file | why |
|---|---|
| [docs/prd.md](docs/prd.md) | What the project is, who it serves, what is out of scope. |
| [docs/design-principles.md](docs/design-principles.md) | The rules, each with the incident that earned it. Inherited from book-statml, and **not optional**: most exist because the obvious approach failed. |
| [docs/catalogue.md](docs/catalogue.md) | What gets built next and why. Each entry names the misconception its widget targets. |
| [README.md](README.md) | Layout, how to write a widget, deployment. |
| [HANDOVER.md](HANDOVER.md) | Current state and the exact next task. |

## Commands

```bash
npm run dev      # dev server, no-store. USE THIS, not python -m http.server
npm run build    # check, test, then assemble _site/ (gallery at /, widgets at /widget/)
npm run check    # invariant assertions; run before every commit
npm test         # the model checks in widgets/_lab/; build runs it too
```

**On this Windows machine the dev server is `node scripts/serve.mjs 8020`**
(`.claude/launch.json` starts it as `hpc-widgets`). A Docker container in WSL
owns `:8000`, and book-statml's server uses `:8010`. Pass the port as an
argument, never as `PORT=…`: the shell is PowerShell, which has no inline
env-var prefix. Every widget URL is relative, so no port is load bearing.

**Always the dev server.** It exists solely to send `Cache-Control: no-store`.
Widgets are ES modules loaded by URL and browsers cache them hard enough that an
edit silently does nothing, a failure that looks exactly like a bug in your
change.

## Non-negotiables

1. **Parameters are the only state of record.** The URL, the controls and the
   shareable link all track `values`. Animation state lives in `anim` and never
   writes back.
2. **`compute()` is pure and seeded, and runs on parameter change only, never
   per frame.** Animations reveal already-computed data.
3. **A data parameter change resets the animation; a `display: true` parameter
   change must not.**
4. **Widgets start empty.** No widget opens on its own answer. To publish a
   finished figure use `?shown=N`, which applies on first render only. A widget
   with no build-up (a pure function of its sliders) declares no `shown` at
   all.
5. **Never hardcode a colour, size or font.** Everything comes from
   `widgets/core/tokens.css`, and widgets reference the *semantic* roles, never
   the numbered `--series-n` slots. The roles inherited and what each means:
   `--c-empirical` (what the reader built or measured), `--c-theory` (the claim
   it is checked against), `--c-smoothed`, `--c-highlight` (the one thing to
   look at right now), `--c-reference` (the fixed benchmark the moving thing is
   judged against), `--c-group-a/b/c` (arms of a comparison you decided),
   `--c-cluster-a…f` (groups nobody assigned), `--c-extreme` (past a threshold),
   `--c-event` / `--c-nonevent`, `--c-unknown`, `--c-holdout`, `--c-prior` /
   `--c-posterior`, `--c-slope`, `--c-dim-a…d`, `--c-magnitude`, `--c-between` /
   `--c-within`. Some are statistics roles this course may never use. **Needing
   a role that does not exist is a signal to add one** (a queued job against a
   running one, say), with a dated line here saying what it means, not to reach
   for `--series-n` or to bend a statistics role to fit.
   - 2026-12-22: `--c-sign`, `--c-exponent`, `--c-fraction`, the three fields
     of a stored number (floats widget).
   - 2026-12-22: `--c-instruction`, `--c-data`, what a word in a
     stored-program memory is being used as (cpu widget).
   - 2026-12-22: `--c-fetch`, `--c-decode`, `--c-execute`, the three stages of
     an instruction in a CPU (pipelining widget).
   - 2026-12-22: `--c-hit`, `--c-miss`, whether the line a read needs was in
     the cache (cache widget).
   - 2026-12-22: `--c-from-l1`, `--c-from-l2`, `--c-from-l3`, `--c-from-ram`,
     which level of the memory hierarchy served a read (hierarchy widget).
   - 2026-12-22: `--c-io`, `--c-compute`, the drive reading and the CPU working
     (bound widget).
   - 2026-12-22: `--c-wait`, `--c-transfer`, the two parts of a read's time,
     waiting for it to start and moving its data (storage widget).
   - 2026-12-23: `--c-local`, `--c-remote`, whether a thread's memory was in
     its own socket's memory or the other socket's (placement widget).
   - 2026-12-25: `--c-stdin`, `--c-stdout`, `--c-stderr`, a program's three
     standard streams, 0, 1 and 2 (redirection widget).
   - 2026-12-26: `--c-granted`, `--c-denied`, whether a permission check
     passed or refused (permissions widget).
   - 2026-12-26: `--c-guess-right`, `--c-guess-wrong`, whether a branch
     predictor's guess was right (branches widget).
   - 2026-12-26: `--c-matched`, `--c-replacement`, the part of a value a
     pattern matched (removed or replaced) and the text a replacement puts
     in (strings widget).
   - 2026-12-27: `--c-success`, `--c-failure`, a command's exit status, 0 or
     anything else (exitstatus widget).
   - 2026-12-28: `--c-laptop`, `--c-server`, `--c-session`, whose key pair a
     key or signature belongs to, and the session key both sides share (ssh
     widget).
6. **All randomness comes from the seeded `rng` passed to `compute`.** Never
   `Math.random()`.
7. **Zero runtime dependencies, no build step for widgets.** `package.json` has
   no `dependencies` block and should stay that way.

## Verifying changes

**Screenshots for judgement: is this legible, is this pleasing. Assertions for
facts. Never the reverse.** The automation browser throttles
`requestAnimationFrame` and generates stray pointer input; both produced phantom
bugs next door.

- `npm run check` asserts the invariants that are cheap to state in code.
- `npm test` runs every `widgets/_lab/*-verify.mjs` listed in
  `scripts/verify.mjs`. **A widget whose numbers come from a model keeps the
  model in its own pure module and asserts it there** (book-statml's
  `integration/engine.js` and its `_lab/*-verify.mjs` scripts are the pattern).
- `widgets/_lab/fingerprint.html` hashes each recorded state twice: `px` over
  the canvas and `tx` over the figure's text. **Run the full suite when you
  touch `widgets/core/`**, the only kind of change that can reach a widget you
  are not looking at. It auto-runs on load; never click Run.

### Order of work, and why baselining comes last

Build → cheap checks (console, programmatic reads of the numbers, `npm test`) →
if core changed, one fingerprint run → **show the human and iterate** → and only
then promote from `draft`, add fingerprint states, prove determinism across
three runs, baseline, commit. A baseline recorded before the design is settled
is thrown away.

A **draft** is exempt from fingerprint states, which is what lets a widget be
shown before it is frozen. Promotion to `shipped` is the gate: `check` then
demands settled states, a driven state if the widget declares `animation`, and a
hit-driven state if it declares `regions`. Each state carries both hashes.

## Where things live

```
widgets/core/       the scaffold: everything a widget does not have to write
  tokens.css        DESIGN TOKENS. Single source of visual style.
  widget.js         defineWidget(): the contract, and its three invariants
  accumulator.js    createPile(): a distribution built one value at a time
  canvas.js         plot primitives; mark specs are fixed here
  controls.js       controls generated from the parameter spec
  params.js         URL <-> typed values; param types and what each is for
  attribution.js    the line at the foot of every widget page
  rng.js  stats.js  env.js
widgets/<slug>/     one widget: index.html (a stub) + main.js (+ model.js)
widgets/_lab/       verify scripts, mock-ups, the fingerprint harness; NOT deployed
widgets/manifest.json  registry of BUILT widgets; gallery cards, and nothing else
index.html          THE GALLERY, deployed at /; SHIPPED only
lab/index.html      the drafts, deployed at /lab/; NOT linked from the gallery
scripts/site.mjs    the one place the published `widget` namespace is named
docs/               prd, design principles, catalogue
```

## Things that will bite you

- **Every push to `main` publishes.** The remote is `nusmedicine/hpc` (public,
  since 2026-12-22) and `.github/workflows/deploy.yml` deploys it to
  https://nusmedicine.github.io/hpc/ with no staging step, which is what
  makes `npm run check` before committing load-bearing. Drafts deploy too, to
  their final URLs and `/lab/`; only the gallery is limited to shipped.
- **The site is served from a subpath** (`/hpc/`), so every path in a deployed file
  must be relative. An absolute one works in dev and 404s in production;
  `npm run check` fails on it.
- **`widget` (singular) is the published namespace, `widgets/` is the source
  directory.** `scripts/site.mjs` is the only place that name is written.
- **The repo is inside Dropbox.** Avoid long-running writes; Dropbox can race
  with `.git` and with `_site/` (build.mjs retries its delete for this reason).
- **A widget's height is recorded nowhere but `defineWidget`.**
- **`scripts/check.mjs` carries an `INHERITED` list** of core exports cloned
  from book-statml that no widget here imports yet. It can only shrink: a name
  that gains an importer fails until it is struck off. Do not add to it; a new
  core export needs a reader in the same commit.
- **`widgets/core/torch.js` was not brought over.** It prints tensors the way
  PyTorch does and is in book-statml if a GPU widget ever wants it.

## Style

Match the surrounding code. Comments explain *why*, especially where a simpler
approach was tried and failed. Prose in widgets is teaching material: plain,
specific, no filler. That register covers every reader-facing string (control
labels and their `detail`, readout notes, canvas captions). No lesson or
notebook references on any of them; the lesson links to the widget, never the
reverse, and `check` enforces it. Source comments are exempt.
