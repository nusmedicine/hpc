# PRD

What this project is, who it is for, and what it will not do.

| document | answers |
|---|---|
| [design-principles.md](design-principles.md) | **how** a widget behaves, each rule traced to the incident that earned it |
| [catalogue.md](catalogue.md) | **which** concepts earn a widget, in what order, on what evidence |

This one answers what the thing is, who it serves, and what is out of scope.
It is the frame of `../book-statml/docs/prd.md` restated for this course; that
document carries the full reasoning and the tests behind each decision, and is
the place to look before reopening one.

---

## 1 · What this is

A collection of small, seeded, URL-addressable interactive figures for teaching
high performance computing for precision medicine at NUS Medicine.

**This repo produces widgets and nothing else.** It is a static site: a gallery
and one page per widget. The teaching material lives elsewhere and reaches a
widget by its URL.

A widget is one HTML page and one `main.js`, loaded as an ES module, with zero
runtime dependencies and no build step. Its entire state is in its URL.

## 2 · Who it is for

| | who | doing what |
|---|---|---|
| **primary** | the instructor, live | driving a widget on a projector, narrating it |
| **secondary** | a student, later | opening it from a link in a lesson |
| **third** | the instructor, as author | tuning a figure by hand until it makes the point, then copying the link into a lesson |

One author. No contributor scaffolding, no API stability guarantee:
`widgets/core/` may be changed freely with all call sites updated in the same
commit. Documentation is written for a future session with no memory, which is
what `HANDOVER.md` and the `new-widget` skill are.

## 3 · A widget never arrives without a host

Every widget has a narrator: the instructor in a lecture, the lesson that links
to it in self-study. So prose in the widget stays thin, and the bar is
**self-explanatory, not self-teaching**: title and subtitle say what you are
looking at and what question it answers, because the link opens in a new tab
and the lesson is then on another screen.

**The governing surface is a projector.** No control budget, but every control
must carry an idea. Projection legibility is a requirement: judge every widget
projected, or at least from across the room, before calling it done.

## 4 · How a widget reaches a lesson

**A plain link that opens a new tab.** book-statml tested the alternatives on
the live JupyterLab instance: an `<iframe>` in a markdown cell is stripped by
the sanitiser, and an iframe from a code cell shows blank in an untrusted
notebook until the cell is run. A link needs no kernel, no trust and no code.
If this course's lessons are hosted somewhere with different rules, test there
before assuming either result carries over.

## 5 · What makes this subject different from statml

Recorded because the scaffold was built for statistics and three of its habits
need a second look here.

- **Much of HPC is a system changing over time, not a distribution building
  up.** A queue draining, jobs packing onto nodes, a pipeline's stages
  finishing. The animation contract already fits (compute the whole schedule
  once, seeded; reveal it), but the pile accumulator mostly will not be the
  right mark. Expect to add a timeline or Gantt primitive to `canvas.js` at the
  second widget that needs one, not the first (principle 5.8).
- **The numbers must be the cluster's, not invented.** A statml engine is
  verified against R or scikit-learn. The equivalent here is the documented
  behaviour of the tools the course runs: the scheduler's priority and
  fair-share formulas, a tool's published thread scaling, real file sizes for a
  genome at a given depth. A widget that teaches a made-up scheduler teaches
  nothing a student can use on the real one. Each catalogue entry names its
  source.
- **Colour roles.** The inherited roles are statistical (empirical, theory,
  prior, posterior). Scheduling will want its own: queued, running, idle,
  wasted. Add them to `tokens.css` as semantic roles when the first widget
  needs them, one meaning each across the collection.

## 6 · Out of scope

So these can be pointed at rather than re-argued.

- **No book, no notebook helper, no embedder.** book-statml built a Quarto book
  and a Python helper and deleted both for having no host.
- **No terminal emulator and no fake shell.** A widget shows what a command
  causes, not a place to type it. The course has a real cluster for that.
- **No live connection to a cluster**, no real job submission, no credentials.
- **No bundler, no framework, no runtime dependency.**
- **No widget for a topic with no named misconception.** A concept that a
  static figure or a sentence teaches as well does not earn one.
- **No slides surface.** The lecture surface is the widget page in a browser.

## 7 · Deployment

Static, from `main`, by `.github/workflows/deploy.yml` to GitHub Pages under a
subpath. Not set up yet: there is no remote. The repo name decides the public
URL and every lesson link will carry it, so choose it once. Licence undecided;
a public repo with no licence is all rights reserved by default.
