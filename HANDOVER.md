# HANDOVER

Current state and the exact next task. Rewrite this at the end of every
session; move the old one to `docs/archive/` when it stops being current.

## State, 2026-12-26

- **Slots 3 and 5–12 SHIPPED 2026-12-24** (`cpu`, `simd`, `hierarchy`, `cache`,
  `bound`, `storage`, `paging`, `placement`), on Kenneth's word, with 44
  fingerprint states identical across three runs; see Next, items 3–9. All
  twelve widgets are now shipped.
- **`expansion` (slot 13) SHIPPED 2026-12-25**, built the same day from Linux notebook
  03, on "approve the calls and build it" (13 calls, catalogue § Slot 13).
  Model in `expansion/model.js`, 2,500 assertions in
  `_lab/expansion-verify.mjs` against bash's own arguments. Review round 1
  (2026-12-25): spacing loosened; the figure moved to `expansion/figure.js`;
  motion chosen from four in `_lab/expansion-motion-mock.html` (D, whole
  words). Eight fingerprint states, six settled and two driven, identical across three runs.
- **Core changed for it:** a text field may declare `examples` (a dropdown
  above it that fills it, the same parameter) and any field `alsoSets` (other
  parameters written with it as one change, in `setParam`). The full
  fingerprint suite was run after.
- **`redirection` (slot 14) SHIPPED 2026-12-25**, built the same day from Linux
  notebook 03 §2–3, on "Approve, build it" (11 calls, catalogue § Slot 14).
  Model in `redirection/model.js`, figure in `redirection/figure.js`, 831
  assertions in `_lab/redirection-verify.mjs` against what bash printed and
  wrote for 76 commands. Shipped on Kenneth's word ("ship it") with ten
  fingerprint states, eight settled and two driven, identical across three runs.
- **Core changed for it:** three colour roles (`--c-stdin`, `--c-stdout`,
  `--c-stderr`, with `env.js`); a text field may declare `rerun` (Enter on
  an unchanged box commits again). The full fingerprint suite was run after.
- **`texttools` (slot 15) SHIPPED 2026-12-25**, built the same day from Linux
  notebook 05 §1–3, on "Approve, build it" (12 calls, catalogue § Slot 15).
  Model in `texttools/model.js` (cat, head, tail, sort, uniq, cut, grep, wc,
  each recording where every line it writes came from), figure in
  `texttools/figure.js`, 1,023 assertions in `_lab/texttools-verify.mjs`
  against what coreutils printed for 83 commands. No core change. Shipped on
  Kenneth's word ("ship it") with ten fingerprint states, eight settled and
  two driven, identical across three runs. Fixed while fingerprinting: a
  first program stopping on a bad option (`cut -d ab -f1 file`) threw
  mid-draw. The verify script now draws every reference command at every
  step against a stub canvas (2,719 checks).
- **`permissions` (slot 16) SHIPPED 2026-12-26**, built the same day from Linux notebook
  02 (Permissions), on "Approve, build it" (11 calls, catalogue § Slot 16).
  Model in `permissions/model.js` (three people, eleven files, the checks the
  kernel makes per path component), figure in `permissions/figure.js`, 7,429
  assertions in `_lab/permissions-verify.mjs`: 134 commands, every example
  among them, against what an ubuntu:24.04 container printed
  (`_lab/permissions-linux.sh`, `permissions-cases.mjs`,
  `permissions-reference.json`; Docker in WSL, image already local), the
  walk rules, and every state drawn on a stub canvas. Checked in the browser,
  light and dark. Shipped on Kenneth's word ("ship it") with eleven
  fingerprint states, nine settled and two driven (each caught mid-fade),
  identical across three runs.
- **Core changed for it:** an `examples` entry may carry `sets`, other
  parameters written with it as one change (`setParam`'s third argument,
  over the field's `alsoSets`); the list then shows an entry only while those
  match too. Two colour roles, `--c-granted` and `--c-denied` (aqua and
  orange, the cache widget's hit and miss), with `env.js`. The full
  fingerprint suite was run after: 104 of 104 match.
- **`branches` (slot 17) SHIPPED 2026-12-26**, branch prediction, built the
  same day from notebook 02-2, on "Approve, build it" (11 calls, catalogue § Slot 17).
  Model in `branches/model.js` (five predictors over a loop's outcomes),
  figure in `branches/figure.js`, 13,651 checks in
  `_lab/branches-verify.mjs`: every guess against a second implementation,
  the closed forms the sentences state, every view drawn. The mock
  (`_lab/branches-mock.html`) imports the widget's model. The notes for the
  notebook's author were measured in WSL (g++ 13.3): example 2's loop is ten
  times example 1's, which is all of their timing difference. Shipped on
  Kenneth's word ("ship it") with twelve fingerprint states, ten settled and
  two driven (each caught mid-fade), identical across three runs.
- **Core changed for it:** two colour roles, `--c-guess-right` and
  `--c-guess-wrong` (aqua and orange again), with `env.js`; and a `select`
  now renders its own `detail`, which it never had, so placement's "or click
  a core or a socket in the figure" shows for the first time. The full
  fingerprint suite was run after: 115 of 115 match (in the front tab; a
  run in a background tab gave five false pixel differences).
- **Linux series (notebooks 01–07) read.** Other candidates: PATH and
  compression, both optional.
- **Linux 08-1 to 08-5 (scripting) and 09 (connecting to servers) read
  2026-12-26.** Candidates proposed to Kenneth, none mocked yet: trimming
  strings with `${V#…}` `##` `%` `%%` (08-2), exit status, `$?`, `&&` and
  `||` and `return` (08-3, 08-5), and SSH key login, what crosses the
  network (09). Loop and array quoting is mostly expansion's word
  splitting. Pitfalls checked in WSL bash: the notebook's `${VAR:#…}` form
  is a syntax error; `NAME=Alice Chan` leaves NAME unset (its "Alice" was
  left from the cell before); `return 300` gives 44; `echo "" | wc -l` is 1,
  so 08-5's count_files prints 1 when nothing matches.
- **strings (slot 18) SHIPPED 2026-12-27**, built the day before from
  `_lab/strings-mock.html` with every call as recommended: `widgets/strings/` (model.js, figure.js,
  main.js), verified by `_lab/strings-verify.mjs` (1,385 checks: 61 cases
  against bash 5.2.21, a regex second implementation on 4,000 random
  operations, refusals, every step drawn inside its height). Two new roles,
  `--c-matched` and `--c-replacement` (core change; full fingerprint suite
  127/127 match). The subtitle was reworded on review to drop
  personification ("# and % try…"). Shipped on Kenneth's word ("ship it")
  with thirteen fingerprint states, eleven settled and two driven (Run
  caught as step 2 fades in, Next step halfway through step 1), identical
  across three runs. `strings-bash.mjs` reruns bash after editing
  `strings-cases.mjs`.
- **exitstatus (slot 19) SHIPPED 2026-12-27**, built the same day from
  `_lab/exitstatus-mock.html` with every call as recommended:
  `widgets/exitstatus/` (model.js, figure.js, main.js), verified by
  `_lab/exitstatus-verify.mjs` (4,310 checks: 304 lines against bash 5.2.21
  and coreutils, 200 of them seeded random chains; && || ; and if checked on
  the trace; refusals; every step drawn inside its height and width). The
  model is a small shell over a fixed home directory; `exitstatus-bash.mjs`
  rebuilds that directory in a temporary HOME in WSL and reruns every case.
  Two new roles, `--c-success` and `--c-failure` (core change; full
  fingerprint suite 140/140 match). Shipped on Kenneth's word ("ship it")
  with fourteen fingerprint states, twelve settled and two driven (Run
  caught as the skipped echo fades in, Next step as the test's status
  fades in), identical across three runs.
- **ssh (slot 20) SHIPPED 2026-12-28**, built the same day from Linux notebook 09, on
  "Yes, build it", after twelve rounds of mocks ending in
  `_lab/ssh-lanes-mock.html` (catalogue § Slot 20 has the eleven calls).
  `widgets/ssh/` (model.js, figure.js, main.js). `_lab/ssh-model.mjs` is now
  a re-export of `ssh/model.js` so the old mocks still load.
  `_lab/ssh-verify.mjs` (808 checks) is registered in `scripts/verify.mjs`.
  Three new roles, `--c-laptop`, `--c-server`, `--c-session` (core change:
  `tokens.css`, `env.js`); full fingerprint suite after, 154/154 match.
  Shipped on Kenneth's word ("ship it") with nine fingerprint states, seven
  settled (every chapter, both themes) and two driven (Play caught as the
  session key's copy crosses the network, Next step as the secrets slide
  into their halves), identical across three runs.

- **Slots 10–12 built as drafts** from the three OS notebooks (05-1, 05-2,
  05-3); see Next, item 9.

- **Notebook 01 (Foundations · Digital Data) read.** Two widgets chosen from it,
  both mocked in `widgets/_lab/` (`integers-mock.html`, `floats-mock.html`).
  Kenneth: "Both, integers first", taking every recommended call.
- **`integers` (slot 1) built as a draft.** Model in `model.js`, 10,529
  assertions in `_lab/integers-verify.mjs` (two's complement against
  `BigInt.asIntN`, the overflow registers against `asIntN/asUintN`). Checked in
  the browser on both pages, light and dark. **Not yet reviewed by Kenneth, not
  judged projected, no fingerprint states.**
- **Core changed for it:** the `style: "bits"` control in `controls.js` gained
  `order: "msb"`, `digits: true` and `ops` (press buttons that rewrite the
  value), with two CSS rules in `tokens.css`. No other widget exists here, so
  nothing else could move.
- **`floats` (slot 2) built as a draft.** Model in `model.js`, 52,736
  assertions in `_lab/floats-verify.mjs` (against `Math.fround`, exact
  decimals by BigInt). The mock's chromosome slider dropped for a generic
  whole number, following slot 1's review. Checked in the browser on both
  pages, light and dark. **Not yet reviewed by Kenneth.**
- **Core changed for it:** three colour roles, `--c-sign`, `--c-exponent`,
  `--c-fraction` (`tokens.css`, read in `env.js`); `sci` and `sup` struck off
  `INHERITED` in `check.mjs` now that floats imports them.
- **Published 2026-12-22**: first commit pushed to `nusmedicine/hpc` (public),
  Pages built by the workflow, live at https://nusmedicine.github.io/hpc/.
  The gallery is empty until a widget ships; both drafts are reachable at
  `/lab/`.

## Next

1. **`integers` SHIPPED 2026-12-22** after review round 1 (subtitle and blurb
   in statml's register; generic Overflow page). Seven fingerprint states,
   five settled and two driven, identical across three runs. The Bits page's
   glide has no driven state: the harness's `set` cannot work a bits control,
   so its mid-glide frame is untested. The register-width parameter is
   `nbits`, not `reg` (`&reg` is an HTML entity).
2. **`floats` SHIPPED 2026-12-22** after review round 1 (pages *Bits* /
   *Gaps*, float64 width, close-up, shorter blurb) and a retitle to "Floating
   Point in Binary: Representation and Rounding". Nine fingerprint states:
   seven settled, two hit-driven (the sign bit of 3.14 in float32, the last
   fraction bit in float64), identical across three runs.
3. **`cpu` SHIPPED 2026-12-24**, from notebook 02-1, designed in
   `_lab/cpu-mock.html` over three rounds (all eight calls the
   recommendation), then reviewed: retitled "The CPU: …" (slug `cpu`, was
   `von-neumann`), and the listing replaced by a flow chart
   (`_lab/cpu-flow-mock.html`, calls 9–11). The model and its choreography are in `model.js`, 1,202
   checks in `_lab/cpu-verify.mjs`. `shown=N` counts phases (snapshot
   index: 15 finishes the add, 63 the loop). Five fingerprint states:
   four settled (add finished, the loop finished, the loop by instruction,
   dark at 1 GHz) and one driven (the first phase part way, a step and 15
   frames).
4. **`pipelining` SHIPPED 2026-12-22**, from notebook 02-2, designed in
   `_lab/pipeline-mock.html` over two rounds (all eleven calls the
   recommendation; round 2 made the CPU two settings and the race a 2×2).
   Scheduler in `model.js`, checks in `_lab/pipelining-verify.mjs`. Core
   gained `--c-fetch`, `--c-decode`, `--c-execute`. `shown=N` counts clock
   cycles. Nine fingerprint states: seven settled (the race at 4 and 8, one
   CPU two wide, the chain, the branch, the not-pipelined corner, dark) and
   two driven (a glide mid-flight, a Hazards run mid-cycle), identical
   across three runs. Next from 02-2: branch prediction, if wanted.
5. **`simd` SHIPPED 2026-12-24**, from notebook 02-3, designed in
   `_lab/simd-mock.html` (all eleven calls the recommendation). Machine in
   `model.js`, checks in `_lab/simd-verify.mjs`. No core change. `shown=N`
   counts instructions. The height is a function of the parameters and the
   width (the panels stack under 600 px). Five fingerprint states:
   four settled (both pages, 512-bit f64 part way, dark tenths) and one
   driven (a 128-bit run part way; the 256-bit default finishes inside 40
   frames).
6. **`hierarchy` (slot 6) SHIPPED 2026-12-24**, from notebook 03, designed in
   `_lab/hierarchy-mock.html` over four rounds (all sixteen calls the
   recommendation). Machine in `model.js`, checks in
   `_lab/hierarchy-verify.mjs`. Core gained `--c-from-l1`, `--c-from-l2`,
   `--c-from-l3` and `--c-from-ram` (all 25 fingerprint states still MATCH).
   Two pages: Read by read (four controls) and Many reads (three rates).
   `shown=N` counts steps: on Read by read a step is one level looked in,
   the copy up, or a hit; on Many reads one read. `anim.k` steps begun,
   `anim.p` how far the last has got; durations in `durOf()`. The height
   depends on the page and the width (the time column goes under RAM below
   700 px). Five fingerprint states: four settled (both pages, two settings
   each, one dark) and one driven (Run for 220 frames of 32 ms: three
   misses, RAM found, the first line half way up; nothing is pushed out yet).
7. **`cache` (slot 7) SHIPPED 2026-12-24**, from notebook 03, designed in
   `_lab/cache-mock.html` and `_lab/cache-motion-mock.html` (all thirteen
   calls the recommendation). Machine in
   `model.js`, checks in `_lab/cache-verify.mjs`. Core gained `--c-hit` and
   `--c-miss`. `shown=N` counts reads. The height depends on the cache size
   and the width (the cache goes under the grid below 600 px). Five
   fingerprint states: One step is one read: `anim.k`
   reads begun, `anim.p` how far the last has got, a hit lasting 60 ms and a
   miss 600 ms at Normal (`MS_PER_UNIT` × the read's cost). Four settled (by
   columns, by rows, 16 lines, dark column-major) and one driven (the first read, a miss, part way).
8. **`bound` (slot 8) and `storage` (slot 9) SHIPPED 2026-12-24**, from
   notebook 04, designed in `_lab/bound-mock.html` and
   `_lab/storage-mock.html` (all the calls the recommendation). The drives
   live in `bound/model.js` and `storage/model.js` imports them. Checks in
   `_lab/bound-verify.mjs` and `_lab/storage-verify.mjs`. Core gained
   `--c-io`, `--c-compute`, `--c-wait`, `--c-transfer`. `bound` animates on
   one clock with no step button (`stepLabel: null`); `shown=N` is a
   percentage of the run, and a driven state should stop mid-run with read
   ahead on. `storage` has no animation and no `shown`. Both heights depend
   on the width (labels move above their rows below 600 px). `bound` has five
   fingerprint states (four settled, one driven with read ahead on);
   `storage` four settled.
9. **`scheduling` (slot 10), `paging` (slot 11) and `placement` (slot 12)
   built 2026-12-23**, from notebooks 05-1, 05-2 and 05-3, designed in
   `_lab/scheduling-mock.html`, `_lab/paging-mock.html` (its translation
   motion chosen in `_lab/translation-mock.html`) and
   `_lab/placement-mock.html`, every call the recommendation after two review
   rounds. Checks in `_lab/{scheduling,paging,placement}-verify.mjs`. Core
   gained `--c-local` and `--c-remote`. All three animate with `shown=N` a
   percentage; `paging` has two pages and one clock, `placement` declares
   `regions` (one parameter, `pin`), so promotion needs a hit-driven state.
   `paging` and `placement` take seeds (default 3 each). `scheduling`
   SHIPPED 2026-12-23 with seven fingerprint states: six settled (the default
   run, 8 threads on 4 cores, waiting for data, processes on 2 cores, Python
   threads half way, dark) and one driven (a run part way), identical across
   three runs. `paging` and `placement` SHIPPED 2026-12-24: `paging`
   seven states (five settled across both pages, two driven, one per page;
   its address tops out at 0x3FFC), `placement` eight (five settled, one
   driven, two hit-driven: socket 1 at (500, 250) and core 0 at (40, 170),
   in the harness's 532 px canvas, which is the narrow layout).
10. On promoting a widget: `status: "shipped"` in the manifest and `main.js`,
   settled states (`shown=` for `integers`' counter page), a driven state (it
   animates), three determinism runs, baseline, a MATCH run.

## Working on Windows

- Dev server: `node scripts/serve.mjs 8020`. `:8000` belongs to a Docker
  container in WSL and `:8010` to book-statml.
- Files are LF (`.gitattributes`). Some files in book-statml's working tree are
  CRLF; anything copied across from there should be normalised.
- The folder is in Dropbox, which can hold `_site/` open during a build;
  `build.mjs` retries its delete.

## Differences from book-statml, so they are not rediscovered

- `scripts/check.mjs` has an `INHERITED` list: core exports cloned across that
  nothing here imports yet. It only shrinks.
- `scripts/verify.mjs` lists no scripts yet.
- book-statml's `HANDOVER.md` holds recipes not copied here: driving an
  animation in node, collecting a canvas's `fillText` strings, serving a
  baseline's own commit in a worktree. Read them there when first needed.
