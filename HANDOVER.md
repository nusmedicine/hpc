# HANDOVER

Current state and the exact next task. Rewrite this at the end of every
session; move the old one to `docs/archive/` when it stops being current.

## State, 2026-12-23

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
3. **`cpu` DRAFT 2026-12-22**, from notebook 02-1, designed in
   `_lab/cpu-mock.html` over three rounds (all eight calls the
   recommendation), then reviewed: retitled "The CPU: …" (slug `cpu`, was
   `von-neumann`), and the listing replaced by a flow chart
   (`_lab/cpu-flow-mock.html`, calls 9–11). The model and its choreography are in `model.js`, 1,202
   checks in `_lab/cpu-verify.mjs`. `shown=N` counts phases (snapshot
   index: 15 finishes the add, 63 the loop). Awaiting Kenneth's review; no
   fingerprint states yet. Driven states will need `drive: { click: "step" }`
   with enough frames to cover a bus trip (900 ms at Normal).
4. **`pipelining` SHIPPED 2026-12-22**, from notebook 02-2, designed in
   `_lab/pipeline-mock.html` over two rounds (all eleven calls the
   recommendation; round 2 made the CPU two settings and the race a 2×2).
   Scheduler in `model.js`, checks in `_lab/pipelining-verify.mjs`. Core
   gained `--c-fetch`, `--c-decode`, `--c-execute`. `shown=N` counts clock
   cycles. Nine fingerprint states: seven settled (the race at 4 and 8, one
   CPU two wide, the chain, the branch, the not-pipelined corner, dark) and
   two driven (a glide mid-flight, a Hazards run mid-cycle), identical
   across three runs. Next from 02-2: branch prediction, if wanted.
5. **`simd` DRAFT 2026-12-22**, from notebook 02-3, designed in
   `_lab/simd-mock.html` (all eleven calls the recommendation). Machine in
   `model.js`, checks in `_lab/simd-verify.mjs`. No core change. `shown=N`
   counts instructions. The height is a function of the parameters and the
   width (the panels stack under 600 px). Awaiting Kenneth's review; no
   fingerprint states. A driven state needs `drive: { click: "step" }`; one
   step is one instruction with no glide.
6. **`hierarchy` (slot 6) DRAFT 2026-12-22**, from notebook 03, designed in
   `_lab/hierarchy-mock.html` over four rounds (all sixteen calls the
   recommendation). Machine in `model.js`, checks in
   `_lab/hierarchy-verify.mjs`. Core gained `--c-from-l1`, `--c-from-l2`,
   `--c-from-l3` and `--c-from-ram` (all 25 fingerprint states still MATCH).
   Two pages: Read by read (four controls) and Many reads (three rates).
   `shown=N` counts steps: on Read by read a step is one level looked in,
   the copy up, or a hit; on Many reads one read. `anim.k` steps begun,
   `anim.p` how far the last has got; durations in `durOf()`. The height
   depends on the page and the width (the time column goes under RAM below
   700 px). Awaiting Kenneth's review; no fingerprint states. A driven state
   should stop mid-copy, with the line in flight and a line pushed out.
7. **`cache` (slot 7) DRAFT 2026-12-22**, from notebook 03, designed in
   `_lab/cache-mock.html` and `_lab/cache-motion-mock.html` (all thirteen
   calls the recommendation). Machine in
   `model.js`, checks in `_lab/cache-verify.mjs`. Core gained `--c-hit` and
   `--c-miss`. `shown=N` counts reads. The height depends on the cache size
   and the width (the cache goes under the grid below 600 px). Awaiting
   Kenneth's review; no fingerprint states. One step is one read: `anim.k`
   reads begun, `anim.p` how far the last has got, a hit lasting 60 ms and a
   miss 600 ms at Normal (`MS_PER_UNIT` × the read's cost). A driven
   fingerprint state should stop mid-miss to catch the line in flight.
8. **`bound` (slot 8) and `storage` (slot 9) DRAFT 2026-12-22**, from
   notebook 04, designed in `_lab/bound-mock.html` and
   `_lab/storage-mock.html` (all the calls the recommendation). The drives
   live in `bound/model.js` and `storage/model.js` imports them. Checks in
   `_lab/bound-verify.mjs` and `_lab/storage-verify.mjs`. Core gained
   `--c-io`, `--c-compute`, `--c-wait`, `--c-transfer`. `bound` animates on
   one clock with no step button (`stepLabel: null`); `shown=N` is a
   percentage of the run, and a driven state should stop mid-run with read
   ahead on. `storage` has no animation and no `shown`. Both heights depend
   on the width (labels move above their rows below 600 px). Awaiting
   Kenneth's review; no fingerprint states.
9. **`scheduling` (slot 10), `paging` (slot 11) and `placement` (slot 12)
   DRAFT 2026-12-23**, from notebooks 05-1, 05-2 and 05-3, designed in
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
   three runs. `paging` and `placement` await Kenneth's review; no
   fingerprint states.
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
