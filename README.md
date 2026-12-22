# book-hpc

Interactive widgets for teaching high performance computing for precision
medicine at NUS Medicine. A static site: a gallery and one page per widget,
each a seeded, URL-addressable figure with zero runtime dependencies.

The architecture and working method are cloned from `../book-statml`
(2026-11-29). Start with [CLAUDE.md](CLAUDE.md).

## Run it

```bash
node scripts/serve.mjs 8020   # dev server; sends no-store, serves the deployed layout
npm run check                 # invariants
npm test                      # model checks in widgets/_lab/
npm run build                 # check + test + assemble _site/
```

| URL in dev | what |
|---|---|
| `/` | the gallery: shipped widgets only |
| `/lab/` | drafts, unlinked from the gallery |
| `/widget/<slug>/` | one widget, the same path it has when deployed |
| `/widgets/_lab/fingerprint.html` | the rendering-equivalence harness |

Requires Node 20 or later. Nothing to install.

## Layout

```
widgets/core/          the scaffold every widget is written against
widgets/<slug>/        index.html (stub) + main.js (+ model.js for the arithmetic)
widgets/_lab/          verify scripts, mock-ups, fingerprint harness; not deployed
widgets/manifest.json  the registry the gallery and the lab page read
index.html             the gallery
lab/index.html         the drafts
scripts/               serve, check, verify (npm test), build, site
docs/                  prd, design principles, catalogue
.claude/skills/new-widget/   how to build one, step by step
```

## Writing a widget

The `new-widget` skill is the full procedure. In short:

1. Give it an entry in [docs/catalogue.md](docs/catalogue.md) naming the
   misconception it targets and the source of its numbers.
2. Start from a book-statml widget of the same shape. Keep the arithmetic in
   `model.js`, pure and DOM-free; `main.js` calls `defineWidget` exactly once.
3. Add it to `widgets/manifest.json` with `"status": "draft"`, and declare
   `status: "draft"` in `defineWidget`. The title must be identical in the
   manifest, `main.js` and the `<title>`; the meta description is the blurb.
4. Assert the model in `widgets/_lab/<slug>-verify.mjs` and list it in
   `scripts/verify.mjs`.
5. Show it, iterate, and only then promote to `shipped` and record fingerprint
   states (CLAUDE.md, *Order of work*).

A widget's state is its URL: tune one, press **Copy link**, and paste the link
into a lesson. `?theme=light` or `?theme=dark` pins the theme.

## Deployment

`.github/workflows/deploy.yml` builds and publishes `_site/` to GitHub Pages on
every push to `main`. Not active yet: this folder has no remote. Once it does,
a widget is at `https://<pages-host>/<repo>/widget/<slug>/`, and that URL goes
into lessons, so pick the repository name once.
