# Catalogue

Which concepts earn a widget, in what order, and on what evidence.

**An entry earns its place by naming a misconception**: something a student
believes, and acts on, that the widget lets them watch fail. A topic without
one is a diagram, and a diagram does not need this repo.

Each entry also names its **source**: where its numbers come from, so the
widget teaches the real system rather than an invented one (prd §5).

> **How this list is filled.** Kenneth provides the lesson notebooks and each
> widget is designed with him, one at a time, to align with its lesson. An
> entry is written when its notebook arrives, not before.

| slot | slug | title | notebook | status |
|---|---|---|---|---|
| 1 | `integers` | Integers in Binary: Signed, Unsigned and Overflow | 01 Foundations · Digital Data | **shipped** 2026-12-22 |
| 2 | `floats` | Floating Point in Binary: Representation and Rounding | 01 Foundations · Digital Data | **shipped** 2026-12-22 |
| 3 | `cpu` | The CPU: Fetch, Decode and Execute | 02-1 CPU · Overview or Architecture | draft 2026-12-22 |
| 4 | `pipelining` | Instruction Pipelining: Overlap and Hazards | 02-2 CPU · Instruction Parallelism | **shipped** 2026-12-22 |
| 5 | `simd` | SIMD: One Instruction, Many Values | 02-3 CPU · Data Parallelism | draft 2026-12-22 |
| 6 | `hierarchy` | The Memory Hierarchy: Levels, Hits and Misses | 03 Memory · Hierarchy and Caching | draft 2026-12-22 |
| 7 | `cache` | CPU Caches: Hits, Misses and Access Order | 03 Memory · Hierarchy and Caching | draft 2026-12-22 |
| 8 | `bound` | Compute-Bound and I/O-Bound Tasks | 04 Storage · Data Movement | draft 2026-12-22 |
| 9 | `storage` | Storage Performance: Bandwidth, Latency and IOPS | 04 Storage · Data Movement | draft 2026-12-22 |

From notebook 01 (Digital Data), not given a widget: number-base conversion
(Python cells do it, and the integers bit row prints binary and hex beside
the readings), the bits-and-bytes table, word size, and the kilo/kibi
prefixes with bits against bytes (a transfer-time calculator at most).
Static figures and a cell teach those as well.

---

## Slot 1 · `integers` · Integers in Binary: Signed, Unsigned and Overflow

**Notebook.** 01 Foundations · Digital Data, *Binary Representation of
Integers*: unsigned, then two's complement, with the 4-bit figures for 10, 5
and −5.

**Misconception.** A negative number is the positive one with the sign bit
switched on (−5 as `1101`), and a number that grows past the largest value
stops there. Acted on as: keeping a running total in a 32-bit integer and
getting a negative number back, with no error raised.

**What the student does.** Page *Bits*: flips bits, presses +1, −1, Invert.
Invert then +1 negates. +1 from `0111` moves the dot one step round the wheel
and across the seam where the signed reading jumps from 7 to −8. Page
*Overflow*: adds one amount again and again (20, 5,000 or 300,000,000) to a
register of 8, 16 or 32 bits, beside the exact total, and watches the signed
reading go negative around the seventh addition and the unsigned one drop back
near zero around the fourteenth.

**Source.** Two's complement and the n-bit wrap are asserted against
`BigInt.asIntN` and `BigInt.asUintN`, the language's own definitions, in
`widgets/_lab/integers-verify.mjs`.

**Design**, from `_lab/integers-mock.html`, every call the recommendation
(Kenneth, 2026-12-22: "Both, integers first"):
1. the wheel, not two number lines;
2. 4 and 8 bits;
3. overflow on a page of its own. First built as a genome counter
   (chromosome lengths into a 32-bit int); review, 2026-12-22: "too
   specific … it can be generic and not refer to genome". Now generic;
4. +1 moves the dot round the wheel rather than jumping;
5. the two readings in `--c-group-a` / `--c-group-b`;
6. the title above.

Review round 1, 2026-12-22: page names *Bits* and *Gaps* (no "32 bits" in
them, as integers says *Bits*); float64 on the Bits page; a close-up ("zoom
in") under the staircase; a shorter blurb.

---

## Slot 2 · `floats` · Floating Point in Binary: Representation and Rounding

**Notebook.** 01 Foundations · Digital Data, *Binary Representation of
Floating Point Numbers*: sign, exponent, mantissa; the 32- and 64-bit layouts;
3.14 converted by a link to baseconvert.com.

**Misconception.** A float holds any number up to 3.4 × 10³⁸ to about seven
significant figures, so it is safe for any value in range. The 23 fraction
bits are a fixed number of steps per power of two, so the gap between
neighbours doubles with each power. Above 2²⁴ the gap exceeds 1, and whole
numbers start to be rounded: 250,459,137 is stored as 250,459,136.

**What the student does.** Page *Bits*: picks float32 or float64, types a
number (3.14 to start, the notebook's) and reads its sign, exponent and
fraction decoded line by line down to the exact value stored; clicks any bit
to flip it, so the last fraction bit moves 3.14 by one gap, 2.4 × 10⁻⁷ in
float32. Readouts give the rounding error at that width and at the other.
Page *Gaps*: drags a whole number from 1 to about 2 billion along the
staircase of gaps, sees the gap pass 1 at 16,777,216, and in the close-up
under it sees which nearby whole numbers float32 can store and where the
chosen one is carried.

**Source.** float32 rounding asserted against `Math.fround`, exact decimals
by BigInt and against IEEE 754's published figures (0.1 stored as
0.100000001490116119384765625, 3.14 as `0x4048F5C3`), in
`widgets/_lab/floats-verify.mjs`.

**Design**, from `_lab/floats-mock.html`, every call the recommendation except
call 4 (2026-12-22, "ok now the floats widget"):
1. both pages in one widget;
2. the bits clickable; the typed number is the one parameter, and a click
   writes the shortest decimal that reads back as the flipped pattern;
3. float64 as a readout only; review round 1 asked for "32 and 64", so it
   is a width of its own, two rows of 32 cells;
4. **no genome**: the mock put chromosome 1 on the gaps page; review of slot
   1 asked for generic, so the page takes any whole number;
5. three new roles, `--c-sign`, `--c-exponent`, `--c-fraction`;
6. the title above, chosen in review over the mock's "Precision Runs Out"
   (no cutesy titles), to pair with "Integers in Binary: …".

Review round 1, 2026-12-22: page names *Bits* and *Gaps* (no "32 bits" in
them, as integers says *Bits*); float64 on the Bits page; a close-up ("zoom
in") under the staircase; a shorter blurb.

---

## Slot 3 · `cpu` · The CPU: Fetch, Decode and Execute

**Notebook.** 02-1 CPU · Overview or Architecture: the von Neumann model
(one memory for instructions and data, the bus, the bottleneck), the CPU's
parts, an instruction set (ADD, SUB, LOAD, STORE, CMP, JUMP), the
fetch-decode-execute cycle with `ADD R1, R2, R3`, which it illustrates by a
link to the Little Man Computer simulator, and the clock cycle.

**Misconception.** The CPU runs "the program" as a whole, and instructions
are a different kind of thing from data, kept apart. In a von Neumann machine
both sit in one memory as plain numbers, and every instruction is fetched over
the same bus as the data before the CPU can do anything with it: the add
program makes 8 trips for 5 instructions, the loop 25 for 21, all but 4 of
them only to fetch the next instruction.

**What the student does.** Picks a program (the notebook's ADD, or a loop
adding 4 + 3 + 2 + 1) and steps it one phase or one instruction at a time, or
runs it. The address travels out on the address bus and the word comes back
on the data bus as labelled tokens; at Decode the four hex digits fly to what
they mean; LOAD and STORE make a second trip while the ALU waits. Memory
shows numbers, with the program beside it as a flow chart: plain-word
steps, each over its instructions and their addresses, the loop's test a
diamond whose taken branch lights while the jump executes. Readouts
count clock cycles (as time at 1 or 3 GHz), instructions and bus trips.

**Source.** A toy machine of our own (sixteen 16-bit words, R1–R3), its
results and counts asserted in `widgets/_lab/cpu-verify.mjs`, which
also checks that every field changing in a phase is carried by a token.

**Design**, from `_lab/cpu-mock.html`, three rounds, every call the
recommendation (2026-12-22, "Build with those"):
1. numbers in memory, the program as written beside it, the instruction in
   progress lit; round 1's numbers alone drew "where are the instructions?";
2. one phase per step, or one instruction (a `unit` control);
3. two fixed programs, no editor (LMC has one);
4. one clock cycle a phase; real memory latency is the caching lesson's;
5. two new roles, `--c-instruction`, `--c-data`;
6. the title above; the mock's "Von Neumann Architecture: …" was cut in
   review ("say CPU, don't need Von Neumann");
7. every bus trip the same duration whatever the address (LMC's dot crawls
   along RAM, so a far address looks slower, which is false);
8. Decode animated, the digits flying to their meanings.

Review of the built draft (2026-12-22): the title cut to the CPU, and "a
flow chart depiction if it's simpler to understand conceptually", mocked in
`_lab/cpu-flow-mock.html`:
9. the chart replaces the listing ("A, replace the listing"), over a strip
   under the machine that kept the listing;
10. plain words in the boxes, the instructions under them;
11. the add program charted too.

Round 2 ("make some animation", 2026-12-22) took from LMC the labelled tokens
on drawn wires, a sentence naming the phase, and a speed control.

From notebook 02-1, not given a widget: the clock (a cell computes T = 1/f),
word size and the 4 GB limit (slot 1's widths cover bits), and the previews
of pipelining, SIMD and caching, which their own lessons will bring.

---

## Slot 4 · `pipelining` · Instruction Pipelining: Overlap and Hazards

**Notebook.** 02-2 CPU · Instruction Parallelism: non-pipelined against
pipelined cycle tables (4 instructions, 12 cycles against 6), a 2-way
superscalar table (8 in 6), data hazards (`a = 5; b = a + 1; c = b * 2`),
control hazards (`if (x > y)`), and branch prediction with two timed loops.

**Misconception.** Pipelining makes each instruction faster. Every
instruction still takes three cycles; what changes is how many are in flight,
so a program of n takes 3 + n − 1 cycles instead of 3n: up to the number of
stages faster, never more, and much less for a short program, which spends
its first and last cycles filling and emptying the pipeline. And a second:
superscalar is a different technique from pipelining. It is pipelining with
two of every stage, and the two gains multiply.

**What the student does.** On the Overlap page, races all four CPUs on one
clock as a 2×2, pipelined or not by one or two at once (8 instructions: 24,
12, 10 and 6 cycles), or watches one CPU with its stages as boxes and the
instructions gliding through them, the schedule filling in below as a
staircase. On the Hazards page, runs a dependency chain and a branch on any
of the four CPUs: a reader waits in Fetch, hatched, with a sentence saying
what for; a branch holds fetching until it executes; an empty stage is
labelled a bubble.

**Source.** The scheduler in `model.js`, asserted in
`widgets/_lab/pipelining-verify.mjs`: the notebook's worked examples, closed
forms for every n, and every schedule against stage capacity, program order
and the data and control rules.

**Design**, from `_lab/pipeline-mock.html`, two rounds, every call the
recommendation (2026-12-22, "Build with those"):
1. the schedule as a staircase, with the stages as boxes above in the
   one-CPU view;
2. the race the first page's default, one CPU its other setting;
3. two pages, Overlap and Hazards;
4. operands read at Decode, a result ready the cycle after its Execute, no
   forwarding (with forwarding a three-stage pipeline never stalls here);
5. after a branch, fetching waits; guessing is branch prediction's widget;
6. three new roles, `--c-fetch`, `--c-decode`, `--c-execute`;
7. 1 to 8 register-to-register instructions, default 4;
8. the title above.

Round 2, after "do you think a diagram to show the difference between pipe
and superscaling? and are both combined?":
9. the CPU is two settings (Pipelined; Instructions in each stage), not a
   list of three that read superscalar as a rival technique;
10. the "not pipelined, two at once" corner kept, tagged a thought
   experiment. It ties pipelining at 4 instructions, and a branch costs it
   nothing while it costs the pipeline 2 cycles;
11. an empty stage a "bubble" when pipelined, "idle" when not.

From notebook 02-2, still to design: branch prediction (proposed as the
second widget). Its timed loops: example 1 never uses `sum`, so a compiler
may delete the loop; example 2's alternating `i % 2` is learned by modern
predictors and may be compiled branchless, where sorted against unsorted
random data shows the gap reliably; and 500000000 against 50000000 is a typo.

---

## Slot 5 · `simd` · SIMD: One Instruction, Many Values

**Notebook.** 02-3 CPU · Data Parallelism: SIMD and vector registers (256
bits holding eight 32-bit integers), a table of extensions by register width
(MMX to AVX-512, NEON), and summing an array one element at a time against
four at once, in pseudocode, with two timed programs.

**Misconception.** Two, a page each. *Lanes*: SIMD is a fixed speed-up ("four
at once"). The lanes are the register's width over the size of a value (a
256-bit register: 8 floats, 4 doubles, 32 bytes), and the instruction count
only heads for n ÷ lanes on a long array: the lanes are added together at the
end and a short last row is done one at a time, so 20 values in 8 lanes take
13 instructions, not 3. *Same answer?*: vectorising cannot change the result.
Each lane keeps its own partial sum, so float additions group differently and
round differently: 16,777,216 then thirty-two 1s sums to 16,777,216 one at a
time and 16,777,244 in 8 float32 lanes (true total 16,777,248).

**What the student does.** Picks a register width and a value type and
watches the array, wrapped into rows as wide as the register, summed both
ways on one clock: one element per instruction on the left, a row per
instruction into the lanes on the right, then the lanes added together, then
the leftovers, the instruction just run written under each title in the
pseudocode's terms. On the second page, runs a float array both ways and
compares the two totals with the true one.

**Source.** The machine in `model.js`, asserted in
`widgets/_lab/simd-verify.mjs`: lane counts, both sums for every length,
width and type the controls offer, every value added once, and page 2's
totals against `Math.fround` worked by hand.

**Design**, from `_lab/simd-mock.html`, every call the recommendation
(2026-12-22, "Build with those"):
1. the array wrapped into rows as wide as the register, a column per lane,
   both methods side by side on one clock;
2. instructions counted, not time;
3. a vector add counts as one instruction, its load folded in;
4. the lanes added lane by lane (L − 1 adds), as the pseudocode does, not
   by halving (log₂ L, as real code does);
5. the leftovers shown;
6. 128, 256 and 512 bits; 8-, 16- and 32-bit integers, 32- and 64-bit floats;
7. page 2's arrays: one big value then 1s, and 0.1 forty times;
8. the true total is that of the values as stored;
9. integer overflow in a lane left out;
10. no new colour roles;
11. the title above.
The mock's weakness, a 44 px lane unable to show 16,777,216, is met by
writing vectorSum out in full under its boxes where the line fits.

**Notes on the notebook**, for its author:
- the non-vectorised program must be compiled with auto-vectorisation off
  (`-fno-tree-vectorize`); at `-O3` gcc and clang vectorise the plain loop,
  and the two programs run alike;
- summing 100 million elements is mostly limited by memory bandwidth, so the
  measured speed-up sits well below the lane count (a lead-in to caching);
- 100 million 32-bit integers summed into a 32-bit total can overflow;
- the pseudocode's SIMD loop reads past the end unless the length is a
  multiple of 4;
- in the table, AMD also implements SSE, AVX and AVX2 (and AVX-512 from Zen
  4), and FMA is a set of instructions on the AVX registers, not a register
  width.

---

## Slot 6 · `hierarchy` · The Memory Hierarchy: Levels, Hits and Misses

**Notebook.** 03 Memory · Hierarchy and Caching: the levels of memory and
their latencies, what a cache, a hit and a miss are, and its example of a
read of `0x100` passed down from L1 to L2, L3 and RAM. It comes before
`cache` because the notebook teaches it first and `cache` builds on its
words (a line, a hit, a miss).

**Misconception.** A cache that answers 95% of reads makes memory about 95%
as fast as the cache, and a miss costs a little more than a hit. A read that
misses everywhere walks down four levels and costs about a hundred L1 reads
(97 ns against 1). At the defaults of Many reads the 5 reads in 100 that miss
L1 take 58% of the time, and the average read is 2.2 L1 reads.

**What the student does.** On *Read by read*, sets how many values are
read, how far apart they sit, whether they are read twice, and how many
lines each cache holds, then follows each read a level at a time: a dot goes
down the levels, each level says miss or hit, and a read that came from
below L1 has its whole 64-byte line lifted up, out of a close-up of RAM,
into every level above, pushing out the line used longest ago where a cache
is full. A sentence at the top says what just happened and why it matters
(a memory stall, spatial or temporal locality). On the right, the time bars
of the reads around the current one on one scale, and a square per read
coloured by where it was found, a row per pass. On *Many reads*, sets three
rates and watches 100 reads, each lasting as long as it costs, fill a grid
and a time bar.

**Source.** The machine in `model.js`, asserted in
`widgets/_lab/hierarchy-verify.mjs`: the costs (1, 5, 17, 97 ns); every one
of the 576 Read by read settings replayed against an independently written
hierarchy (each cache a map of lines to the time of their last use): the
level each read is served from, every cache's lines after it, the steps a
read takes and the time each adds; the effects the teaching note relies on;
and Many reads' 100 reads in exact proportion for every setting of the rates.

**Design**, from `_lab/hierarchy-mock.html` over four rounds, every call the
recommendation (2026-12-22, "Build with those"):
1. two pages, Read by read and Many reads; storage (SSD, disk) named with
   its time but never read from;
2. typical times: L1 1 ns, L2 4, L3 12, RAM 80, a few ns either way;
3. each level looked in adds its time, so a read from RAM costs 97 ns;
4. one linear time scale: a log scale would make 80 ns look like twice 1;
5. a human scale: if an L1 read took a second, a trip to RAM takes a minute
   and a half;
6. Many reads: L1's rate of all reads, L2's and L3's of what is left, 100
   reads in exact proportion, shuffled by the seed; defaults 95, 50, 50;
7. on Many reads a read lasts as long as it costs, 25 ms a ns at Normal;
8. four new colour roles, `--c-from-l1` … `--c-from-ram`, L1 and RAM in the
   hit and miss hues so the two widgets agree;
9. the title above;
10. (round 2) a press is one level looked in, the copy up, or a hit;
11. (round 2) a sentence at the top saying what just happened, and a second
    with the time so far or the idea it shows;
12. (round 2) RAM close up: two lines of 4-byte values with their addresses,
    each line bracketed, the address being read outlined, and one line saying
    hex is how addresses are written;
13. (round 2) the line moving: sixteen values lifted together, level by
    level; L1 shows each line's sixteen values and lights the one read;
14. (round 4, replacing round 3's set scenarios and address buttons, "no
    need for set scenarios: controls I can vary, and explain their effects")
    four controls: Reads 1 to 16, Step 4 to 128 bytes, Read them once or
    twice, Caches 1·2·4, 2·4·8 or 4·8·16 lines; the reads start at `0x100`;
    a line-size control left out, as every current CPU uses 64 bytes;
15. (round 3) caches that fill: least recently used pushed out, each line
    copied into every level above where it was found, so L2 keeps what L1
    drops;
16. (round 4) on the right, the time bars of the four reads around the
    current one and a square per read, a row per pass, with the counts and
    average in the readout.

Built at the stage's 770 px rather than the mock's 1000: the levels take
60% of the width and the time column the rest, and below 700 px the time
column goes under RAM. A slot too narrow for its label (L3 holding 16 lines,
L1 holding 4) shows the line's presence and not its address. A slot holding
the line being read lights only once the read reaches its level, so the
figure does not answer "where will it be found?" early.

**Teach it like this** (the mock's note, every effect asserted). Step 4, 4
reads: one trip to RAM, then three L1 hits. Reads 16: still one trip, as 16
values of 4 bytes are one line. Step 32, then 64: a miss every second read,
then every read. Step 4, Reads 16, twice: the second pass is all L1. Step
64, Reads 4, twice: the second pass comes from L2; Reads 8, from L3; Reads 9,
one line more than L3 holds, and every second-pass read goes back to RAM,
because the line needed next is always the one just pushed out. Caches
4·8·16: the same nine come from L3. Then Many reads at the defaults.

---

## Slot 7 · `cache` · CPU Caches: Hits, Misses and Access Order

**Notebook.** 03 Memory · Hierarchy and Caching: the memory hierarchy and
its latencies, cache hits and misses, temporal and spatial locality,
row-major and column-major storage, and summing a matrix by rows against by
columns, timed and profiled with cachegrind.

**Misconception.** A cache keeps the values you used, so the order you read
them in hardly matters. It loads whole lines (64 bytes: 16 four-byte ints).
Read along the storage order and every value of each line loaded is used;
read across it and each line gives up one value, and once the reads touch
more lines than the cache holds, every read misses. The notebook's own
cachegrind output is this exactly: the column-major run misses 144 million
times in L1 (about 512 lines, far fewer than 10,000 rows) and only 7,530
times on reads in the last level, which holds a line for every row.

**What the student does.** Chooses how an 8 × 8 matrix is stored and in
which order it is read, and a cache size, then reads it one value at a
time. The matrix is drawn as a grid (outlines mark the values sharing a
line), as the strip of memory it really is, and beside it the cache, most
recently used line on top. Each read lights as a hit or a miss. A hit
moves its line to the top at once; a miss waits ten times as long while
its line travels up from memory, and the oldest line drops out. A time bar
adds each read's cost, so the two reading orders compare by length: 208
units in storage order against 640 across it.

**Source.** The machine in `model.js`, asserted in
`widgets/_lab/cache-verify.mjs`: addresses one-to-one, lines against their
addresses, every read made once, the cache replayed read by read against an
independently written least-recently-used cache for all 60 settings, and
the miss counts taught (16 reading along the storage order at any size; 64
reading across it up to 7 lines, 16 from 8), and the time they cost (208
units against 640).

**Design**, from `_lab/cache-mock.html`, every call the recommendation
(2026-12-22, "Build with those"):
1. scaled down: an 8 × 8 matrix, lines of 4 values, a cache of 2 to 16
   lines, the real sizes said on the figure;
2. one fully associative cache, the least recently used line pushed out;
   set-associativity (conflict misses) left out;
3. cache size a control, for the cliff at one line per row;
4. storage order and reading order both choosable;
5. three views: the grid, the memory strip, the cache;
6. hits and misses counted (time added by 11 to 13);
7. two new colour roles, `--c-hit` and `--c-miss`;
8. one read per step, Run, and a speed;
9. the title above.

and from `_lab/cache-motion-mock.html`, again every call the
recommendation (2026-12-22, "Build with those"), after the subtitle was
rewritten to say what a hit and a miss are and what a miss costs:

10. retrieval and eviction drawn: on a miss the line travels up from the
    memory strip into the top of the cache, the others move down and the
    oldest drops out and fades; on a hit the line moves to the top;
11. a miss lasts ten times a hit on screen (60 ms and 600 ms at Normal), so
    a run of misses is sat through;
12. a time bar, a hit 1 unit and a miss 10 on a fixed scale (the full bar
    is 64 misses), with the real ratio, 50 to 100, said on the figure;
13. a readout tile for the time, compared at the end with reading in
    storage order.

Subtitle and blurb chosen then too: neither names a matrix, which is only
the example. The final tile ("each line loaded once / 4 times") stays blank until the
whole matrix is read, so the widget does not open on its answer.
Read across the storage order with 8 lines or more, the two orders cost
the same; the Time and Each line notes then say why (the cache holds the 8
lines each column touches), or a reader with a large cache concludes order
never mattered (2026-12-22). The default, 4 lines, shows the difference.

**Notes on the notebook**, for its author:
- the latency tables are optimistic for current CPUs (L1 about 4 to 5
  cycles, L2 about 12 to 15, L3 about 30 to 70);
- the row-major cachegrind run has no saved output, so the comparison
  cannot be read off the page;
- the timings shown were measured under valgrind, many times slower than
  the program alone;
- "50-150 µs" is mangled in the first table;
- "moves from L1 to L2 to L3" reads as data migrating downward as it ages;
  a line is copied up on a miss and pushed out when room is needed;
- "column-major" is shown by writing the matrix out transposed; storage
  order is where values sit in memory, which a one-dimensional picture
  shows directly.

---

## Slot 8 · `bound` · Compute-Bound and I/O-Bound Tasks

**Notebook.** 04 Storage · Data Movement: compute-bound and I/O-bound tasks,
and its test of running the same program with its file on a hard disk and
copied into RAM (`/dev/shm`).

**Misconception.** A faster drive makes a program faster. It shortens only
the time spent waiting for data. At 0.1 s of work per chunk the CPU waits
90% of the hard disk run and RAM makes it 8.5× faster; at 2 s it is busy
70% of the time and RAM makes it 1.4× faster, 1.05× with read ahead.

**What the student does.** Chooses the CPU work each of eight 128 MB
chunks needs and whether the drive reads ahead, then runs the same program
with its file on a hard disk, an SSD and in RAM, side by side on one clock.
Each run has a row for the drive and a row for the CPU, so a CPU waiting is
an empty stretch. When the runs end, a sentence gives the speed-up from the
hard disk to RAM and names the task I/O-bound or compute-bound.

**Source.** The schedules in `model.js`, asserted in
`widgets/_lab/bound-verify.mjs`: for every drive, work and read-ahead
setting, each chunk read before it is worked on, one read and one piece of
work at a time, read ahead at most one chunk ahead, totals against their
closed forms (8(r + c) without read ahead, r + c + 7·max(r, c) with it),
and the speed-ups the teaching note quotes.

**Design**, from `_lab/bound-mock.html`, every call the recommendation
(2026-12-22, "Build both"):
1. all three drives in lanes on one clock, not one run at a time;
2. hard disk 150 MB/s and 8 ms a read, NVMe SSD 2 GB/s and 0.1 ms, RAM as a
   file in `/dev/shm` 10 GB/s; shared with `storage` through this model;
3. a 1 GB file in eight 128 MB chunks;
4. CPU work per chunk 0.01, 0.1, 0.5, 2 or 10 s, default 0.1;
5. read ahead, off by default, one chunk ahead;
6. two rows per run, the drive's and the CPU's;
7. the verdict: speed-up, and I/O-bound when the CPU waits over half the
   hard disk run;
8. the runs revealed on one clock, the slowest about 8 s at Normal;
9. two colour roles, `--c-io` and `--c-compute`;
10. the title above.

There is no step button: the runs are one continuous clock. `shown=N` is a
percentage of the way through the runs.

**Teach it like this.** Work 0.1 s, Run: the RAM run ends long before the
hard disk one, whose CPU row is mostly empty: I/O-bound. Work 2 s: the runs
nearly tie, each CPU row nearly solid: compute-bound, and a faster drive
would not help. Read ahead on: at 2 s even the hard disk keeps up, the
reading hidden behind the computing.

## Slot 9 · `storage` · Storage Performance: Bandwidth, Latency and IOPS

**Notebook.** 04 Storage · Data Movement: read and write speed, IOPS and
latency, its table of hard disks, SSDs and RAM, and its `dd` benchmarks
with `bs=1G`.

**Misconception.** A drive's MB/s tells you how fast your data will load.
Every read first waits for the drive's latency, so a task made of many
small reads is limited by IOPS: a hard disk reading 1 GB in random 4 KB
blocks manages 0.49 MB/s (125 reads a second, 35 minutes, 99.7% of it
waiting), against 139 MB/s sequentially. For precision medicine this is the
cost of a cohort kept as millions of small files, or of random lookups.

**What the student does.** Chooses a block size (4 KB to 1 GB) and sequential or
random access for reading 1 GB. Each drive shows a bar split into
waiting and moving, the sum written under it, the speed achieved and its
reads a second. A chart below plots speed achieved against block size for
every drive and both kinds of access, log–log, with the chosen block size and each
drive's bend (latency × speed) marked. No animation.

**Source.** The arithmetic in `model.js`, asserted in
`widgets/_lab/storage-verify.mjs`: for every drive, block and order and a
fine sweep of block sizes, the parts adding up, random never faster than
sequential, larger blocks never slower, no drive past its rated speed, waiting
equal to moving at each bend, and the numbers the teaching note quotes
(the notebook table's 100 to 200 IOPS for a hard disk, about 10,000 for an
SSD one read at a time).

**Design**, from `_lab/storage-mock.html`, every call the recommendation
(2026-12-22, "Build both"):
1. time = reads × (latency + 2 µs) + size ÷ speed at random; sequentially the
   latency is paid once;
2. the drives of `bound`, imported from its model;
3. 1 GB read;
4. block sizes 4 KB, 64 KB, 1 MB, 16 MB, 256 MB, 1 GB, default 4 KB;
5. sequential or random access, default random (the control was "In order"
   in the mock, renamed to the standard "Sequential");
6. each drive's bar its own 100%, the times written;
7. the chart of speed against block size;
8. reads a second for each drive;
9. reads in flight left out, said on the figure;
10. the `dd` command for a sequential read;
11. two colour roles, `--c-wait` and `--c-transfer`; drives in
    `--c-group-a/b/c` on the chart;
12. the title above.

**Teach it like this.** Random, 4 KB: the hard disk spends 99.7% of 35
minutes waiting, about 125 reads a second; the SSD reaches 38 MB/s of its
2 GB/s. Sequential: the hard disk is back near 150 MB/s. Random again, and
raise the block size: each curve bends up to its rated speed where waiting
and moving take equal time (1.2 MB for the hard disk, about 200 KB for the
SSD). That is why `dd` is run with `bs=1G`.

From notebook 04, not given a widget: the write benchmarks (the same model
as reading), and `/dev/shm` itself, which `bound` uses as its RAM drive.

**Notes on the notebook**, for its author:
- the compute-bound run "from HDD" follows `cp` to `/dev/shm`, which has
  just read the whole file, so it is likely served from the page cache in
  RAM; that run would show no difference whatever the program does;
- the HDD write reads from `/dev/random` and the RAM write from
  `/dev/zero`: generating random numbers costs CPU time, so the two are not
  like for like;
- RAM latency is given as "< 0.1 ms"; it is about 100 ns, a thousand times
  lower;
- the last cell names `process_file_io.py` where it means
  `process_file_compute.py`.
