/* storage — slot 9, "Storage Performance: Bandwidth, Latency and IOPS".
 * DRAFT 2026-12-22, for notebook 04 (Storage · Data Movement): the measures a
 * drive is rated by (read and write speed, IOPS, latency), its table of hard
 * disks, SSDs and RAM, and its dd benchmarks with bs=1G.
 *
 * The misconception: a drive's MB/s tells you how fast your data will load.
 * Every read first waits for the drive's latency, so a task made of many small
 * reads is limited by how many reads the drive can start each second (IOPS),
 * not by its MB/s: a hard disk reading 1 GB in random 4 KB blocks manages
 * about 0.5 MB/s, against 139 MB/s reading it sequentially.
 *
 * Designed in `_lab/storage-mock.html`, every call the recommendation
 * (catalogue § Slot 9):
 *   1. time = reads × (latency + 2 µs) + size ÷ speed at random; sequentially the
 *      latency is paid once;
 *   2. the drives of widget 8, imported from its model;
 *   3. 1 GB read;
 *   4. six block sizes, 4 KB to 1 GB;
 *   5. sequential or random access, default random (control renamed from
 *      "In order" to the standard "Sequential", 2026-12-22);
 *   6. each drive's bar its own 100%, split waiting / moving, the sum written;
 *   7. a chart of speed achieved against block size, log–log, both orders,
 *      the current block size and each drive's bend marked;
 *   8. reads a second (IOPS) for each drive;
 *   9. reads in flight left out, said on the figure;
 *  10. the dd command for an in-order read;
 *  11. two new colour roles, --c-wait and --c-transfer; the drives in
 *      --c-group-a/b/c on the chart;
 *  12. the title.
 *
 * No animation: the figure is a function of the two controls, so it declares
 * no `shown`.
 */
import { defineWidget } from "../core/index.js";
import { DRIVES, SYSCALL, BLOCKS, cost, bend } from "./model.js";
import { rate, delay } from "../bound/model.js";

const TONES = ["groupA", "groupB", "groupC"];

defineWidget({
  slug: "storage",
  title: "Storage Performance: Bandwidth, Latency and IOPS",
  subtitle:
    "Each read from a storage device incurs a fixed delay, its latency, before data is transferred at the "
    + "device's bandwidth. With many small reads, latency dominates, and throughput is limited by IOPS, the number "
    + "of reads the device can complete per second, rather than by bandwidth. Reading in larger blocks, or "
    + "sequentially, makes latency a small share of the total time.",
  layout: "side",
  status: "draft",
  height: (v) => layout(v.w ?? 760).H,

  params: {
    bs: {
      type: "choice", label: "Block size (bytes per read)",
      options: BLOCKS.map((b, i) => ({ value: String(i), label: b.label })),
      default: "0",
      detail: "how much each read asks for; 1 GB is read in all",
    },
    order: {
      type: "segmented", label: "Access",
      options: [{ value: "seq", label: "Sequential" }, { value: "random", label: "Random" }],
      default: "random",
      detail: "sequential: each block follows the last; random: each is somewhere else in the file",
    },
  },

  legend: [
    { token: "wait", label: "Waiting for a read to start", mark: "bar" },
    { token: "transfer", label: "Moving data", mark: "bar" },
    { token: "group-a", label: "Hard disk", mark: "line" },
    { token: "group-b", label: "SSD", mark: "line" },
    { token: "group-c", label: "RAM", mark: "line" },
    { token: "highlight", label: "The block size chosen", mark: "line" },
  ],

  compute: ({ params }) => {
    const block = BLOCKS[Number(params.bs)] ?? BLOCKS[0], random = params.order === "random";
    return { block, random, rows: DRIVES.map((d) => ({ d, c: cost(d, block.mb, random) })) };
  },

  draw: (args) => drawFigure(args),

  readout: ({ state }) => [
    { label: "Reads", value: count(state.rows[0].c.n), note: `of ${state.block.label} each, ${state.random ? "random" : "sequential"} access` },
    ...state.rows.map(({ d, c }) => ({
      label: d.name,
      value: speed(c.mbps),
      note: `${iops(c.iops)} reads a second; waiting ${pct((100 * c.wait) / c.t)}% of ${time(c.t)}`,
    })),
  ],
});

/* --- helpers and layout: FUNCTION DECLARATIONS, not consts. defineWidget paints
   before the module body below it has run, and a const is still in its dead zone. */

function time(s) {
  return s < 1e-3 ? `${(s * 1e6).toFixed(1)} µs` : s < 1 ? `${(s * 1e3).toFixed(s < 0.01 ? 2 : 1)} ms`
    : s < 60 ? `${s.toFixed(s < 10 ? 2 : 1)} s` : s < 3600 ? `${(s / 60).toFixed(1)} min` : `${(s / 3600).toFixed(1)} h`;
}
function speed(m) { return m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} GB/s` : m >= 10 ? `${Math.round(m)} MB/s` : `${m.toFixed(m < 1 ? 2 : 1)} MB/s`; }
function count(n) { return n.toLocaleString("en-US"); }
function iops(x) { return x >= 100 ? count(Math.round(x)) : x.toFixed(1); }
/* one decimal only where rounding would say 100% or 0% of something that is not */
function pct(v) { return (v > 99 && v < 100) || (v > 0 && v < 1) ? v.toFixed(1) : String(Math.round(v)); }

/* Drive labels in a column on the left from 600 px; below that each drive's
   label goes on a line above its bar, and the sum may wrap. */
function layout(w) {
  const narrow = w < 600, rowH = narrow ? 96 : 74, rows0 = 76;
  const bx = narrow ? 12 : 150, bw = narrow ? w - 24 : w - 150 - 130;
  const cy0 = rows0 + 3 * rowH + (narrow ? 24 : 14), py = cy0 + (narrow ? 50 : 34), ph = narrow ? 180 : 210;
  const px = 70, pw = w - px - (narrow ? 44 : 120), ky = py + ph + 34;
  return { narrow, rowH, rows0, bx, bw, cy0, px, pw, py, ph, ky, H: ky + (narrow ? 64 : 36) };
}

function label(ctx, colors, s, x, y, { size = "fsSm", mono = false, weight = "", fill = colors.ink1, align = "left", base = "alphabetic" } = {}) {
  ctx.font = `${weight} ${colors[size]} ${mono ? colors.mono : colors.font}`.trim();
  ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
function rect(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
function wrapped(ctx, colors, s, x, y, room, lead, opts) {
  label(ctx, colors, "", x, y, opts);
  const out = [];
  for (const word of s.split(" ")) {
    const tryLine = out.length ? `${out.at(-1)} ${word}` : word;
    if (out.length && ctx.measureText(tryLine).width <= room) out[out.length - 1] = tryLine; else out.push(word);
  }
  out.forEach((line, i) => label(ctx, colors, line, x, y + i * lead, opts));
  return y + out.length * lead;
}

function drawFigure({ ctx, colors, w, state }) {
  const G = layout(w), { block, random, rows } = state, n = rows[0].c.n;
  const y1 = wrapped(ctx, colors, `Read 1 GB in ${block.label} blocks, ${random ? "at random" : "sequentially"}: ${count(n)} read${n === 1 ? "" : "s"}.`, 12, 22, w - 24, 19, { size: "fsMd", weight: "600" });
  wrapped(ctx, colors, random ? "Every read waits for the drive's latency before its data starts to move."
    : "Read sequentially, the drive waits once and then streams; each read still makes a system call.", 12, y1 + 2, w - 24, 16, { fill: colors.ink2 });

  /* each drive: a bar split waiting / moving, its own 100% (call 6) */
  rows.forEach(({ d, c }, k) => {
    const y = G.rows0 + k * G.rowH, spec = `${rate(d.bw)}, ${delay(d.lat)} a read`;
    const by = G.narrow ? y + 18 : y;
    if (G.narrow) {
      label(ctx, colors, `${d.name}  ·  ${spec}`, 12, y + 10, { weight: "600" });
      label(ctx, colors, speed(c.mbps), w - 12, y + 10, { size: "fsMd", weight: "700", mono: true, align: "right" });
    } else {
      label(ctx, colors, d.name, 12, y + 12, { weight: "600" });
      label(ctx, colors, spec, 12, y + 28, { size: "fsXs", fill: colors.ink3 });
      label(ctx, colors, speed(c.mbps), w - 12, y + 14, { size: "fsMd", weight: "700", mono: true, align: "right" });
      label(ctx, colors, `${iops(c.iops)} reads a second`, w - 12, y + 32, { size: "fsXs", fill: colors.ink2, align: "right" });
    }
    const share = (100 * c.wait) / c.t, fw = (c.wait / c.t) * G.bw;
    rect(ctx, G.bx, by, fw, 22, colors.wait); rect(ctx, G.bx + fw, by, G.bw - fw, 22, colors.transfer);
    if (fw > 74) label(ctx, colors, `waiting ${pct(share)}%`, G.bx + 6, by + 11, { size: "fsXs", weight: "600", fill: colors.surface, base: "middle" });
    if (G.bw - fw > 80) label(ctx, colors, `moving ${pct(100 - share)}%`, G.bx + G.bw - 6, by + 11, { size: "fsXs", weight: "600", fill: colors.surface, align: "right", base: "middle" });
    const waits = random ? `${count(c.n)} × ${time(d.lat + SYSCALL)} = ${time(c.wait)} waiting` : `${time(d.lat)} + ${count(c.n)} × 2 µs = ${time(c.wait)} waiting`;
    wrapped(ctx, colors, `${waits} + ${time(c.move)} moving = ${time(c.t)}`, G.bx, by + 38, G.bw, 14, { size: "fsXs", mono: true, fill: colors.ink2 });
  });
  const cy0 = G.cy0;
  label(ctx, colors, "Moving the data takes 1 GB ÷ the drive's speed, however it is read.", 12, cy0 - 20, { size: "fsXs", fill: colors.ink2 });
  wrapped(ctx, colors, random ? "dd reads only sequentially; random reads are what a database or an index lookup makes."
    : `The same read as a command: dd if=data of=/dev/null bs=${block.label.replace(" ", "")} iflag=direct`, 12, cy0 - 4, w - 24, 14, { size: "fsXs", mono: !random, fill: colors.ink2 });

  /* speed achieved against block size, log–log (call 7) */
  const { px, pw, py, ph } = G, lo = BLOCKS[0].mb, hi = BLOCKS.at(-1).mb;
  const X = (mb) => px + (Math.log2(mb / lo) / Math.log2(hi / lo)) * pw;
  const yLo = 0.1, yHi = 20000, Y = (m) => py + ph - (Math.log10(m / yLo) / Math.log10(yHi / yLo)) * ph;
  label(ctx, colors, "Speed achieved against block size", px, py - 12, { weight: "600", fill: colors.ink2 });
  [0.1, 1, 10, 100, 1000, 10000].forEach((v) => {
    ctx.strokeStyle = colors.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, Y(v)); ctx.lineTo(px + pw, Y(v)); ctx.stroke();
    label(ctx, colors, speed(v), px - 6, Y(v), { size: "fsXs", fill: colors.ink3, align: "right", base: "middle" });
  });
  BLOCKS.forEach((b, i) => { if (!G.narrow || i === 0 || i === 2 || i === BLOCKS.length - 1) label(ctx, colors, b.label, X(b.mb), py + ph + 14, { size: "fsXs", fill: colors.ink3, align: "center" }); });
  const xc = X(block.mb);
  ctx.strokeStyle = colors.highlight; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xc, py); ctx.lineTo(xc, py + ph); ctx.stroke();
  DRIVES.forEach((d, k) => {
    const tone = colors[TONES[k]];
    for (const rnd of [false, true]) {
      ctx.strokeStyle = tone; ctx.lineWidth = rnd ? 2.5 : 1.5; ctx.setLineDash(rnd ? [] : [5, 4]); ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const mb = lo * (hi / lo) ** (i / 120), x = X(mb), y = Y(cost(d, mb, rnd).mbps);
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
    }
    /* where waiting and moving take equal time; open, so it reads as a landmark, not a reading */
    const kb = bend(d);
    if (kb >= lo && kb <= hi) {
      ctx.beginPath(); ctx.arc(X(kb), Y(cost(d, kb, true).mbps), 3.5, 0, Math.PI * 2); ctx.strokeStyle = tone; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(xc, Y(cost(d, block.mb, random).mbps), 5, 0, Math.PI * 2); ctx.fillStyle = tone; ctx.fill();
    label(ctx, colors, G.narrow ? d.name.split(" ")[0] : d.name, px + pw + 8, Y(cost(d, hi, true).mbps), { size: "fsXs", weight: "600", fill: tone, base: "middle" });
  });
  const ny = wrapped(ctx, colors, "Solid: random. Dashed: sequential. Open dot: the block size where waiting and moving take equal time (latency × speed).", 12, G.ky, w - 24, 15, { size: "fsXs", fill: colors.ink2 });
  wrapped(ctx, colors, "An SSD's rated hundreds of thousands of IOPS need many reads in flight at once; one at a time it manages about 10,000.", 12, ny + 1, w - 24, 15, { size: "fsXs", fill: colors.ink3 });
}
