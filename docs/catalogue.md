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
| 3 | `cpu` | The CPU: Fetch, Decode and Execute | 02-1 CPU · Overview or Architecture | **shipped** 2026-12-24 |
| 4 | `pipelining` | Instruction Pipelining: Overlap and Hazards | 02-2 CPU · Instruction Parallelism | **shipped** 2026-12-22 |
| 5 | `simd` | SIMD: One Instruction, Many Values | 02-3 CPU · Data Parallelism | **shipped** 2026-12-24 |
| 6 | `hierarchy` | The Memory Hierarchy: Levels, Hits and Misses | 03 Memory · Hierarchy and Caching | **shipped** 2026-12-24 |
| 7 | `cache` | CPU Caches: Hits, Misses and Access Order | 03 Memory · Hierarchy and Caching | **shipped** 2026-12-24 |
| 8 | `bound` | Compute-Bound and I/O-Bound Tasks | 04 Storage · Data Movement | **shipped** 2026-12-24 |
| 9 | `storage` | Storage Performance: Bandwidth, Latency and IOPS | 04 Storage · Data Movement | **shipped** 2026-12-24 |
| 10 | `scheduling` | Processes, Threads and Scheduling | 05-2 OS · Process Management | **shipped** 2026-12-23 |
| 11 | `paging` | Virtual Memory: Pages, Frames and Swapping | 05-3 OS · Memory Management | **shipped** 2026-12-24 |
| 12 | `placement` | Thread Placement: CPU Affinity and NUMA | 05-1, 05-2 OS | **shipped** 2026-12-24 |
| 13 | `expansion` | Shell Expansion and Quoting | Linux 03 · Shell Expansion | **shipped** 2026-12-25 |
| 14 | `redirection` | Redirection and Pipes | Linux 03 · Redirection and Pipes | **shipped** 2026-12-25 |
| 15 | `texttools` | Text Pipelines: Sort, Uniq and Cut | Linux 05 · Text Manipulation | **shipped** 2026-12-25 |
| 16 | `permissions` | File Permissions: Owner, Group and Others | Linux 02 · Permissions | **shipped** 2026-12-26 |
| 17 | `branches` | Branch Prediction: Guesses, Patterns and Wrong Turns | 02-2 CPU · Instruction Parallelism | **shipped** 2026-12-26 |
| 18 | `strings` | String Operations: Prefixes, Suffixes and Patterns | Linux 08-2 · Scripting: Variables, Parameters and Operators | **shipped** 2026-12-27 |
| 19 | `exitstatus` | Exit Status: Success, Failure, && and \|\| | Linux 08-3 and 08-5 · Scripting: Conditionals, Functions | **shipped** 2026-12-27 |
| 20 | `ssh` | SSH Login: Encryption, Key Exchange and Signatures | Linux 09 · Tools: Connecting to Servers | **shipped** 2026-12-28 |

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

From notebook 02-2, branch prediction is slot 17 (shipped 2026-12-26). Its timed loops: example 1 never uses `sum`, so a compiler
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

---

## Slot 10 · `scheduling` · Processes, Threads and Scheduling

**Notebook.** 05-2 OS · Process Management: processes and threads, the
process control block, context switches, and its round-robin example of
three threads needing 10, 5 and 8 s with a time slice.

**Misconception.** More threads make a program faster, and threads and
processes are interchangeable. With more threads than cores, threads that
only compute take turns: 12 threads on 4 cores finish at 24 s against 10 s
for 4, because they need 2.8 times the CPU time and each waits for its turn.
Threads that wait for data overlap instead (4 threads 37 s, 12 threads
39 s). A switch between processes costs more than one between threads of a
process (switching 1.7% of the time against 0.2% in the example), and every
process holds its own memory (12 processes, 48 GB).

**What the student does.** Chooses threads (1 to 12), cores (1, 2, 4, 8),
the time slice, the CPU time each thread needs (the example's 10, 5, 8 s, or
all 8 s), how they run (threads of one process, a process each, or Python
threads under the interpreter lock), and whether each thread only computes
or also waits for data. Run reveals core rows and thread rows on one clock:
switch marks thin within a process and thick between processes, each
thread's CPU time beside it and a mark where it would finish alone, and one
switch magnified into saving registers, changing the memory mapping and
refilling caches.

**Source.** The simulator in `model.js`, asserted in
`widgets/_lab/scheduling-verify.mjs`: every schedule against the round-robin
rules (each thread gets its work, one thread a core, no core idle while a
thread is ready, the interpreter lock), the switch kinds and memory, and the
numbers above. Switch costs are typical, not measured, and said so on the
figure.

**Design**, from `_lab/scheduling-mock.html`, every call the recommendation
(2026-12-23, "Build all three"):
1. processes and threads shown where they change a number: the cost of a
   switch and the memory used;
2. three ways to run, default threads of one process; the Python setting
   needs the notebook author's agreement (below);
3. core rows and thread rows;
4. both work sets, default the example's; CPU time written beside each
   thread and its finish-alone time marked (review round 1);
5. only computes, or waits for data (1 s of every 4 on the CPU);
6. switch marks, the readout, and the magnified switch (review round 1:
   on one core threads and processes had looked identical);
7. memory in the process labels and a tile;
8. seconds as in the example, a real slice being milliseconds, said on the
   figure;
9. one shared queue, so a thread can resume on another core;
10. tiles for total time, average finish, memory and time spent switching;
11. the runs revealed on a clock;
12. no new colour roles: running `--c-compute`, waiting for data `--c-io`;
13. the title above.

The rail labels are shorter than the mock's ("Run as: Threads / Processes /
Python"), the full meaning in each control's detail line.

**Teach it like this.** The defaults: the example's printout, threads
finishing at 23, 15 and 21 s. 4 threads on 4 cores: done at 10 s. 12 threads:
24 s, every thread later than alone. Waits for data: 12 threads take 39 s
against 37 s for 4, the cores filled by threads that would otherwise sit
idle. One core, threads against processes: the thick marks and the magnified
switch show what a process switch costs; memory goes from 4 GB shared to 4 GB
for each process. Python: four cores, 25% busy.

**Notes on the notebook**, for its author:
- "multi-threading is preferred" does not hold for pure-Python CPU work,
  because of the global interpreter lock; the widget's Python setting shows
  it and needs your agreement;
- a switch between processes does not flush the caches; the new process
  finds them full of the old one's data and refills them as it runs;
- the example's slices are seconds; real ones are a few milliseconds;
- the text has mis-encoded characters (`�`).

---

## Slot 11 · `paging` · Virtual Memory: Pages, Frames and Swapping

**Notebook.** 05-3 OS · Memory Management: virtual and physical addresses,
pages and frames, its two processes' page tables, swapping and thrashing.

**Misconception.** Two: that the address a program uses is where its data
sits in RAM, so two programs using one address would collide; and that a
program needing more memory than the machine has just runs a little slower.
Each process's page table sends the same address to a different frame. Pages
that do not fit wait on the drive: with random access, 17 GB on a 16 GB
machine makes an average memory access 61 times RAM's, 24 GB 341 times
(34.1 µs) on an SSD, 2.7 ms on a hard disk.

**What the student does.** Two pages. *Translation*: chooses a virtual
address (0x0000 to 0x3FFF); Translate pops the address in beside each
process's entry for its page, sends it along that entry's line to its frame,
where its page digit becomes the frame number, and the two physical
addresses appear. *Swapping*: chooses copies of a program (1, 2, 4, 8),
memory each (1 to 6 GB), the swap drive and a seed; Run plays 40 random
accesses over 1 GB blocks, a fault bringing a block in from the drive while
a random one goes out, with a tally at real times and a chart of average
access time against memory needed.

**Source.** `model.js`, asserted in `widgets/_lab/paging-verify.mjs`: every
address of both processes against its table (offset kept, frames never
shared), fault share and access time against the formula and the numbers
above, and the access stream's bookkeeping for every setting and seed (RAM
never over 16 blocks, each block in one place, a fault moving exactly two).
The drives are `bound`'s.

**Design**, from `_lab/paging-mock.html`, every call the recommendation
(2026-12-23, "Build all three"):
1. one widget, two pages, Translation then Swapping;
2. the example's processes, tables and eight frames, addresses
   0x0000–0x3FFF;
3. the address in hex and binary, page number and offset apart, both
   processes translating it at once;
4. isolation said in a sentence;
5. random accesses; fault share 1 − RAM ÷ memory needed; a fault one 4 KB
   read from the drive;
6. 16 GB of RAM, copies × memory each;
7. swap on SSD or hard disk, default SSD;
8. the chart, log scale, RAM marked;
9. motion on both pages (review round 1); the translation moves only along
   lines already drawn (review round 2, version A of four in
   `_lab/translation-mock.html`); a fault drawn six times as long as a hit,
   said on the figure;
10. the time is that of a memory access past the caches, said on the figure;
11. no new colour roles: processes `--c-group-a/b`, pages in RAM `--c-hit`,
    swapped out `--c-miss`;
12. the title above.

Added in the build: a seed (1 to 10, default 3, the seed whose fault counts
sit closest to the expected share); below 680 px the translation figure
stacks A's table, the frames and B's table vertically, as the address needs
room to travel.

**Teach it like this.** Translation, 0x2A3C: page 2 becomes frame 1 in A and
frame 0 in B, the offset A3C kept: 0x1A3C and 0x0A3C. Frames 5, 3, 1 and 7
appear nowhere in B's table. Swapping, 2 × 6 GB: every access in RAM.
4 × 6 GB: 13 of 40 accesses fault, the tally climbing to hundreds of times
RAM's; the average is 34 µs, 341 times 100 ns. Hard disk: 2.7 ms. Fewer
copies, or threads sharing one (slot 10), is the remedy.

**Notes on the notebook**, for its author:
- the address range is given as "0x0000–0xFFFF (16 KB, 4 pages)"; the
  tables mean 0x0000–0x3FFF, as 0xFFFF would be 64 KB, 16 pages.

---

## Slot 12 · `placement` · Thread Placement: CPU Affinity and NUMA

**Notebook.** 05-1 OS · Overview of Architecture (the NUMA figure) and 05-2
(CPU affinity, `taskset`, `numactl`).

**Misconception.** Where a thread runs does not matter. On a two-socket
machine each socket has its own memory, and a thread's data sits where it
was loaded; moved to the other socket, every access crosses the link and is
slower. Pinning helps, but pinning to one core makes the thread wait whenever
other work holds that core, and pinning a worker to the socket that did not
load the data makes every access remote.

**What the student does.** Chooses the placement (free, a socket or a core,
from the rail or by clicking the machine), who loaded the data (this thread,
or another thread on socket 0), other work (none, some, heavy), whether
pages follow the thread, and a seed. Run shows the thread's memory accesses
as dots running from its data to its core, along the link and slower when
remote, the data sliding across when the pages follow, and a strip of
slices, local or remote, against an ideal strip.

**Source.** `model.js`, asserted in `widgets/_lab/placement-verify.mjs`:
every slice's time (compute + memory × 1.6 if remote + refill + page move),
the pinning rules, the data moving only after four slices away, for every
setting and seeds 1 to 40, and the numbers below at seed 3. Costs are
typical, not measured (remote memory 1.6 times local, about 90 ns against
145 ns), and said so on the figure.

**Design**, from `_lab/placement-mock.html`, every call the recommendation
(2026-12-23, "Build all three"):
1. affinity and NUMA in one widget;
2. two sockets of four cores, each with its memory;
3. half of each slice computing, half on memory; refill 3% within a socket,
   8% across;
4. placement by clicking a core or a socket (review round 1), one parameter
   `pin`; in the rail a grouped dropdown (Free, Socket 0–1, Core 0–7), as
   core has no control that keeps the place when switching kind;
4a. "Data loaded by": this thread, or another thread on socket 0;
5. other work none, some, heavy;
6. pages follow the thread, default off;
7. the seed a parameter;
8. the run against an ideal strip (never moved, never waiting, data local);
9. access dots and the data sliding (review round 1);
10. two new colour roles, `--c-local` and `--c-remote`;
11. the title above.

**Teach it like this.** Seed 3, Heavy, Free: 22% late, the thread moved
across sockets and its accesses crossing the link. Pinned to socket 1: 2%.
Data loaded by another thread: the same pinning 32% late, every slice
remote; pages follow on: 8%. Pinned to core 5: 60% late, 12 slices waiting
for the core. Free with pages following: 12%.

**Notes on the notebook**, for its author:
- the advice to pin to a core leaves out its cost, waiting whenever other
  work holds that core; pinning to a socket (`numactl --cpunodebind`) is
  usually the better advice;
- Linux's automatic NUMA balancing moves pages after a thread migrates,
  which hides much of the cost on many systems; worth a sentence;
- 05-1 lists network interfaces among the things Unix treats as files; they
  are not (they have no entry in `/dev`);
- 05-1 has mis-encoded characters (`�`).

## Slot 13 · `expansion` · Shell Expansion and Quoting

**Notebook.** Linux 03 · Shell Expansion, Redirection and Pipes: the
expansions (wildcards, braces, `~`, variables, `$( )`, `$(( ))`) and
quoting. Redirection and pipes are left for a widget of their own.

**Misconception.** In `ls *.bam`, ls finds the .bam files; in `echo
$MY_COURSE`, echo looks the variable up; quotes are decoration. The shell
rewrites the line first and the program receives only the result, a list of
words. So a wildcard that matches nothing reaches the program unchanged, and
a space inside an unquoted value splits it into several arguments.

**What the student does.** Picks one of 28 examples, in seven groups in
teaching order, or edits it or types their own command, then steps through
bash's five steps (braces; `~`, variables, `$( )` and `$(( ))`; word
splitting; wildcards; quote removal). The figure asks "? arguments" before
anything moves; each step moves the characters from where they were, values
flying in from the Variables card and file names from the Files card; at the
end the program's numbered arguments, what it prints (echo, ls, mkdir, cd,
pwd, whoami are simulated), and what to notice. An assignment typed as the
command stores its value in the card and is kept, in the `vars` parameter,
for later commands.

**Source.** `model.js`, asserted in `widgets/_lab/expansion-verify.mjs`:
the arguments real bash passed (Git Bash, 2026-12-25, the same twenty files
and variables) for every example and twenty typed lines (backslashes, nested
`$( )`, `{5..1}`, two brace groups, unset names, `{001-100}`); every
character of every step traced to the step before or to where it came from;
refusals named (pipes, redirection, `;`, `&`, backquotes, comments, other
programs inside `$( )`); assignments neither split, globbed nor
brace-expanded; kept variables composing.

**Design**, from `_lab/expansion-mock.html` over three rounds, every call
the recommendation (2026-12-25, "approve the calls and build it"):
1. an example list that fills an editable Command box, one parameter (core
   gained `examples` on a text field);
2. bash's five steps in its order;
3. a step that changes nothing is one line, "nothing to do";
4. stacked rows: you type, the steps, the program receives, it prints;
5. numbered argument boxes, 0 the program's name, "? arguments" before the
   end;
6. output simulated for six programs;
7. the notebook's `exercise/03` files and variables as a column on the
   right, "The shell looks in";
8. motion per step, about a second: whole words move as boxes, from the
   word they came from or from the card (motion round, D of four in
   `_lab/expansion-motion-mock.html`, 2026-12-25; characters flying one by
   one looked jarring). Spacing loosened in the same review;
9. `--c-highlight` for what changed and what was used; no new roles;
10. expansion and quoting only;
11. the title above;
12. a Variables card; an assignment is kept for later commands (core gained
    `alsoSets`);
13. 28 examples in seven groups, each ending with what to notice.

**Teach it like this.** `echo $MY_COURSE - HPC for Precision Medicine`
bare, in double quotes and in single quotes: the first two print the same
line, with 6 arguments and 1; the count is the evidence. `ls *.txt`: no
match, so ls is handed `*.txt` itself. `cd ~/jupyterlab/notebooks/$DIR`:
word splitting cuts the folder name into five words and cd says too many
arguments; `"$DIR"` keeps it one.

**Notes on the notebook**, for its author:
- `mv sample{001-100}.fastq.gz seq/` uses a dash; bash expands only a comma
  list or `..`, so mv is handed the literal name and fails. It should read
  `sample{001..100}`.

## Slot 14 · `redirection` · Redirection and Pipes

**Notebook.** Linux 03 · Shell Expansion, Redirection and Pipes, sections 2
and 3: the three standard streams, `>`, `>>`, `<`, `2>`, `&>` and `|`. Then
one group beyond the notebook: `2>&1`, `/dev/null`, `tee`.

**Misconception.** `>` saves "the output". A program has two output streams
and does not choose where either goes: the shell connects stdin, stdout and
stderr before the program starts, left to right as typed. So an error still
reaches the screen past a `>`, a pipe carries no errors, `2>&1` depends on
where it is written, and `>` empties its file before anything runs.

**What the student does.** Picks one of 25 examples, in seven groups in
teaching order, or edits it or types their own command. The figure asks
"Where does each stream go? Predict, then connect them." The first step is
the shell connecting the streams: wires with arrowheads from each
program's ports (0 left, 1 right, 2 below) to the keyboard, the screen, a
file or the next program; a file is created or emptied now. The second step
runs the programs: each line travels its wire as a block in its stream's
colour and its text appears where it lands, on the one Screen (a 1 or 2 in
its margin) or in the file in the Files card. Commands that write files are
kept, in `history`, so the next command finds them; Enter on the same
command runs it again.

**Source.** `model.js`, asserted in `widgets/_lab/redirection-verify.mjs`:
what real bash printed on each stream and wrote to each file (Git Bash,
2026-12-25, four sequences in a fresh folder of the twenty sample files)
for every example and 51 typed lines; refusals named; a missing input file
stopping the program, with redirections before it done and after it not;
the timing the figure draws (grep passes lines on as they arrive, sort and
wc after the last).

**Design**, from `_lab/redirection-mock.html` over two rounds, every call
the recommendation (2026-12-25, "Approve, build it"):
1. the notebook's operators, then one group beyond it (`2>&1`,
   `/dev/null`, `tee`); `2>>` and `&>>` work if typed. A gotchas group was
   mocked and dropped, as expansion has none;
2. program boxes with three numbered ports; every wire ends in an arrowhead
   and the Screen has a border (round 2: the wires looked as if they
   stopped in mid-air);
3. two steps: connect the streams, then run the programs;
4. every line a block travelling its wire;
5. one Screen for both streams, one ink, a 1 or 2 in the margin;
6. commands that write files kept in `history` (core's `alsoSets`); Enter
   on an unchanged box runs it again (core gained `rerun`);
7. one folder of twenty empty samples, every file listed, no folder name
   (round 2);
8. ls, echo, cat, wc, sort, grep, head and tee simulated;
9. three new roles, `--c-stdin`, `--c-stdout`, `--c-stderr`;
10. 25 examples in seven groups, each ending with what to notice;
11. the title above.

**Teach it like this.** `ls sample011.fastq.gz > command_out.txt`: the
error reaches the screen and the file stays empty. Then
`ls sample001.bam sample011.bam > all.txt 2>&1` against
`... 2>&1 > out.txt`: the same words in another order, and the error moves.
`sort file_list.txt > file_list.txt`: the file is emptied at the first step,
before sort runs.

**Notes on the notebook**, for its author:
- the redirection cells run in `exercise/04` (ten .fastq.gz) and the pipe
  cells in `exercise/05` (twenty files); one folder would let students
  carry `file_list.txt` into the pipes;
- the warning that `>` overwrites could add that the file is emptied before
  the command runs, which is why `sort f > f` loses the data.

## Slot 15 · `texttools` · Text Pipelines: Sort, Uniq and Cut

**Notebook.** Linux 05 · Tools: Text Manipulation, sections 1-3: `cat`,
`head`, `tail`, `sort`, `uniq` and `cut` on sample metadata, with `grep`
(plain words) and `wc -l` to count. Not `tr`, `sed` or regular expressions,
which change characters within a line rather than which lines go where.

**Misconception.** A pipeline does what its words say. Each program only
reads lines and writes lines and knows nothing of the others, so
`cut -f3 | uniq -c` counts a condition in pieces when nothing sorted it,
`sort -k5` puts 12500000 above 800000 because it compares text, and the
header line is sorted and counted with the data unless something removes it.

**What the student does.** Picks one of 24 examples, in five groups in
teaching order, or edits it or types their own pipeline. A strip across the
top shows the file, each program and the screen. Each press of Next program
runs one program: what it reads on the left (the previous output sliding
across), what it writes on the right, and a ribbon from each line written to
the lines it came from. A sort crosses the ribbons, uniq joins only
neighbours (bracketed), head and grep leave the rest faded. The characters
the program looked at are highlighted (the sort key, the fields cut keeps,
grep's match), and every line made from a file's header is outlined.

**Source.** `model.js`, asserted in `widgets/_lab/texttools-verify.mjs`:
what GNU coreutils 8.32 printed on stdout and stderr (Git Bash, 2026-12-25,
`LC_ALL=C`) for every example and 59 more commands, nine of them errors; the
examples that sort give the same order in en_US.UTF-8. Then where every line
came from (sort permutes, uniq joins only neighbours, the others keep
order), highlights inside their lines, the header through every program,
refusals named.

**Design**, from `_lab/texttools-mock.html`, every call the recommendation
(2026-12-25, "Approve, build it"):
1. the notebook's tools on tables; not `tr`, `sed` or regular expressions;
2. one program at a time, input left, output right, ribbons between;
3. the strip, with each arrow's line count filled in once the lines have
   travelled it;
4. one press per program; the output slides left to become the input;
5. what the program looked at, highlighted in `--c-highlight`;
6. lines made from a header outlined, dashed;
7. `sample_metadata.tsv` is the notebook's four rows, in its order, then
   four more with read counts of 6, 7 and 8 digits, so text and number
   order disagree (on the notebook's rows alone `sort -k5` and `sort -k5n`
   agree); `duplicate_samples.tsv` as in the notebook; the CSV is the
   same table;
8. a tab drawn as a faint arrow one character wide;
9. redirection, `;`, wildcards, variables, a second file, a first program
   with no file, all refused by name;
10. no new colour roles;
11. 24 examples in five groups, each ending with what to notice;
12. the title above; slug `texttools`, since `pipelining` is the CPU widget.

**Teach it like this.** `tail -n +2 sample_metadata.tsv | cut -f3 | uniq -c`
first: Control is counted in three pieces, and the brackets show uniq only
joining neighbours. Then add `sort` before `uniq -c`. Then `sort -k5`
against `sort -k5n`, reading the highlighted key down the output.

**Notes on the notebook**, for its author:
- the cell `sort -n -k5r` sorts column 5 as text: a key with an ordering
  letter of its own (`r`) ignores the global `-n`. Its output looks right
  only because every read count has seven digits; `sort -k5nr` is the
  spelling that works;
- `sort -k1` sorts on the whole line, since a key runs to the end of the
  line unless closed (`-k1,1`).

---

## Slot 16 · `permissions` · File Permissions: Owner, Group and Others

**Notebook.** Linux 02 · Files and Permissions, its Permissions section: the
owner, group and others; r, w and x on files and on directories; the ten
characters of `ls -l`; `chmod` symbolic and numeric; that only root may
`chown`. With `id`, from earlier in the notebook.

**Misconception.** A permission is a property of a file. Whether a command
works depends on who is typing, on the one class that person falls in (the
first that matches, never the most generous), and on every directory between
them and the file. Creating or deleting a file changes its directory, so the
file's own letters are not checked at all. Students meet this as "Permission
denied" on a file they have just made readable, or as a labmate deleting a
file they could not change.

**What the student does.** Picks who is typing (user, amy, bob) and a
command, from 31 examples in five groups or their own. The path is a row of
boxes, one per directory and then the file. Each press of Next check makes
one check: the class that applies outlined, the letter needed passed or
refused, the reason under the box. A refused path fades out beyond the
refusal; rm's file is dashed and "not checked"; a new name is dashed until
made. Then the screen shows what Linux printed, chmod's nine bits before and
after, and the file list as the command left it. Commands that changed
something are kept and run again first.

**Source.** `model.js`, asserted in `widgets/_lab/permissions-verify.mjs`
against what an ubuntu:24.04 container printed (coreutils 9.4, bash 5.2,
`LANG=C.UTF-8`, 2026-12-25) for 134 commands, every example among them, with
these three people, their groups and these files
(`_lab/permissions-linux.sh`, `permissions-cases.mjs`,
`permissions-reference.json`). A terminal's `ls` prints in columns, so the
reference runs used `ls -C`; `bash -c` adds `line 1:` to its own messages,
which is removed.

**Design**, from `_lab/permissions-mock.html`, every call the recommendation
(2026-12-26, "Approve, build it"):
1. the notebook's permissions section and `id`, against a shared project
   directory;
2. three people: `user` (the notebook's own `id`: mscphm, sudo, pbsgroup),
   `amy` (a labmate, in mscphm), `bob` (another lab, in biostat);
3. the path as a row of boxes, one press per check;
4. creating and deleting: the directory's w and x checked, the file dashed,
   "not checked";
5. chmod: the nine bits before and after, as r w x worth 4 2 1;
6. the files listed under the figure; changes kept from command to command
   in a field, as in redirection;
7. a private home for each person (drwx------), `hello.txt` and `align.sh`
   in user's; `/project/cohort`, user's, group mscphm, drwxrwx---, with
   `samples.tsv` (rw-r-----) and amy's `notes.txt`;
8. id, whoami, pwd, ls [-l] [-h], cat, cd, echo > and >>, rm [-f], mkdir,
   chmod, chown, chgrp, running a script; sudo, special bits, -R, pipes and
   wildcards refused by name, and plain rm on a write-protected file, which
   would stop to ask;
9. two new roles, `--c-granted` and `--c-denied`;
10. 31 examples, each setting the person, the command and the commands run
    before it. Core addition: an example may carry `sets`, other parameters
    written with it;
11. the title above; slug `permissions`.

**Teach it like this.** amy's `cat /home/user/hello.txt`: a file everyone
may read, never reached. Then the same with user's home at 750. Then amy's
`rm -f` of samples.tsv, a file amy cannot write, beside the refused `>>`.

**Notes on the notebook**, for its author:
- its `ls` output shows `drwxr-sr-x` for new directories: the `s` is the
  setgid bit (new files take the directory's group), which the notebook does
  not explain; the widget refuses special bits by name;
- it says x on a directory lets you "traverse" it; the widget says "pass
  through", and also shows that r without x lists names but nothing about
  them.

---

## Slot 17 · `branches` · Branch Prediction: Guesses, Patterns and Wrong Turns

**Notebook.** 02-2 CPU · Instruction Parallelism, its control hazards and
branch prediction: static and dynamic prediction, and two timed loops,
`if (i < 50000000)` (predictable) and `if (i % 2 == 0)` (said to be hard).

**Misconception.** A branch that changes often is hard to predict, and so
slow. A branch costs time only when it is guessed wrong, and what makes it
hard to guess is having no pattern, not changing often. The notebook's own
alternating branch fools the simplest predictors every time and is learned
by a modern one within a few branches; a branch on data in no order is
wrong about half the time whatever the predictor, and sorting the same data
first makes it nearly free.

**What the student does.** Picks the loop's `if` and runs it one branch at
a time, all five predictors racing on the same outcomes (or one, with what
it remembers drawn, and the instructions a wrong guess throws away), and
watches the cycles lost add up, on 3 stages or 15.

**Source.** The predictors are the textbook ones, in `branches/model.js`,
asserted in `widgets/_lab/branches-verify.mjs` (13,651 checks): every guess
against a second, independently written implementation; the closed forms the
figure's sentences state (Last outcome and the two-bit counter wrong on every
alternating branch, the counter per pattern twice and then never, Always not
taken wrong exactly on the true branches, about half wrong on random data);
costs, data, and every view drawn. Timings of the notebook's programs
measured on this machine for the notes below.

**Design**, from `_lab/branches-mock.html`, round 1, every call the
recommendation (2026-12-26, "Approve, build it"):
1. scope: control hazards and prediction, the cost as instructions thrown
   away; data hazards stay in pipelining;
2. a strip, one cell per time round the loop: the condition, then each
   predictor's guess, right or wrong; the code above with the current `i`;
3. Show: All five (the race, default) or One (its memory, and what a wrong
   guess throws away);
4. five predictors, all starting from not taken: None (wait), Always not
   taken, Last outcome, Two-bit counter, Counter per pattern (two outcomes
   of history, four counters);
5. five branches: `i < n / 2`, `i % 2 == 0`, `i % 3 == 0`, and
   `data[i] >= 128` on random and on sorted data;
6. the notebook's words: taken means the condition was true; T and N;
7. a wrong guess costs one cycle per stage behind the branch, 2 on 3
   stages, 14 on 15; 4 cycles of work per time round; a bar per predictor;
8. 8 to 64 times round, default 32; data seeded (default 17: 16 of 32 true);
9. counters start weakly not taken;
10. two new roles, `--c-guess-right` and `--c-guess-wrong`; the fetch colour
    for the instructions in flight;
11. the title above; slug `branches`.

**Notes on the notebook**, for its author (g++ 13.3, Ryzen 9 9950X3D, WSL):
- example 2 loops 1,000,000,000 times, example 1 100,000,000; that is all of
  the difference in their timings (0.37 s against 0.04 s at -O0). At the
  same length the alternating branch costs nothing extra (0.04 s);
- example 1 never uses `sum`, so at -O2 the loop is deleted;
- the explanation under example 1 says `500000000` where the code has
  `50000000`;
- random against sorted data (`data[i] >= 128`, 32,768 values, 20,000
  passes) shows the effect at -O0, 0.68 s against 0.36 s; at -O2 both take
  0.12 s, the branch replaced by a conditional move.

## Slot 18 · `strings` · String Operations: Prefixes, Suffixes and Patterns

**Notebook.** Linux 08-2 · Scripting: Variables, Parameters and Operators,
its string operations: `${V:START:LENGTH}`, removing a prefix (`#`, `##`)
or a suffix (`%`, `%%`), and replacing (`/`, `//`).

**Misconception.** `#` removes the text written after it. The text is a
pattern, the same wildcards as on the command line, and `#` and `%` only
ever try the value's prefixes or suffixes, whole. A pattern with `*` can
match several of them, and the operator picks: one sign the shortest, two
the longest. Students meet this as `${FILE%.*}` leaving `.fastq` behind,
`${READS#*/}` removing a single slash, and `${FULL_NAME#TUMOR_}` doing
nothing though `TUMOR_` is plainly in the value.

**What the student does.** Picks one of 22 examples in six groups, or edits
either line (the assignment and the expansion, as a script writes them),
then steps through what bash does: the pattern read as named pieces; every
prefix, suffix or place it matches, a bracket each, with a count of those
tried; the one used (shortest, longest, first, every); the result, the kept
characters closing up and a replacement dropping in. A last line says the
variable still holds its old value.

**Source.** `strings/model.js`, asserted in `widgets/_lab/strings-verify.mjs`
(1,385 checks) against bash 5.2.21 (WSL):
all 22 examples and 39 edge cases (`*` matching nothing, quoted and escaped
wildcards, classes, every-match replacement, an escaped `/`, positions past
the end, a value with a space) give exactly what bash gave
(`_lab/strings-cases.mjs`, `strings-bash.mjs`, `strings-reference.json`).
Refused by name: `${#V}`, case changes, defaults, `/#` and `/%`, negative
offsets, `&` in a replacement (bash 5.2 and older disagree), a variable in
the pattern, and the notebook's `${V:#…}` form, with what bash says. A second implementation,
matching by regular expression, agrees on 4,000 seeded random operations.

**Design**, from `_lab/strings-mock.html`, round 1, every call the
recommendation (approved 2026-12-26):
1. the notebook's seven forms with `*` `?` `[...]` and quoting; what is not
   drawn refused by name;
2. two lines as a script writes them, and 22 examples in six groups that set
   both;
3. the value as numbered characters, the pattern as named pieces, a bracket
   under every match, the result as a row below;
4. four steps (read the pattern, find the matches, use one, the result);
   three for a slice, one with no operation;
5. tries that fail counted, not drawn; more than seven matches shown as the
   first three, a gap and the last three;
6. no match: where the pattern does match inside the value, dashed;
7. the variable still holds its value, said under the result;
8. two new roles, `--c-matched` and `--c-replacement`; the match used in
   `--c-highlight`;
9. the notebook's values and one path; any value up to 48 characters;
10. the title above; slug `strings`.

**Notes on the notebook**, for its author (bash 5.2.21):
- the syntax lines `${VAR:#PATTERN}`, `${VAR:##PATTERN}`, `${VAR:%PATTERN}`
  and `${VAR:%%PATTERN}` carry a colon bash rejects ("operand expected");
  the examples under them are right;
- `${VAR:START:LENGTH}` has a stray backquote after it;
- `NAME=Alice Chan` does not set NAME; it runs `Chan` with NAME=Alice for
  that command only. The "Alice" printed after it was left from the cell
  before; in a fresh shell NAME is empty.

## Slot 19 · `exitstatus` · Exit Status: Success, Failure, && and ||

**Notebooks.** Linux 08-3 · Scripting: Conditionals, its command chaining
with `&&` and `||` and `if` on a command's status; and 08-5 · Scripting:
Functions, `return`, `$?` and saving it.

**Misconception.** `A && B || C` is if … else. Every command ends with an
exit status, 0 for success and anything else for failure, and `$?` holds the
status of the last command that ran. `&&` runs the next command only if
`$?` is 0, `||` only if it is not, `;` whatever it is, and a skipped command
sets nothing, so the `||` reads whichever of A or B ran last and C runs when
B fails too. Students meet this as `[[ -f variants.txt ]] && grep -c BRCA1
variants.txt || echo "No variants file"` printing "No variants file" for a
file that is there (grep's "no match" is a status of 1), as `echo` wiping
out the status they meant to test, and as `cd results; rm …` running in the
wrong directory.

**What the student does.** Picks one of 22 examples in eight groups, or
types a command line, then steps through it one command at a time. Each
command is a box; once it has run its exit status shows under it, and a
skipped one is greyed and marked. `$?` has a box of its own that changes
only when a command runs; the output builds up in a terminal, error messages
in the stderr colour; the working directory at the top shows what the line
changes. The sentence names the rule that decided each step.

**Source.** `exitstatus/model.js`, a small shell over a fixed home
directory (`/home/user/project` with `variants.txt`, `samples/` and a
read-only `reference.fa`; `/` not writable), asserted in
`widgets/_lab/exitstatus-verify.mjs` (4,310 checks) against bash 5.2.21 and
GNU coreutils (WSL, a normal user): all 22 examples, 82 hand-written cases
and 200 seeded random lines give exactly bash's output, in order and by
stream, and its final status (`_lab/exitstatus-cases.mjs`,
`exitstatus-bash.mjs`, `exitstatus-reference.json`). Commands: echo, true,
false, mkdir (-p), rmdir, cd, ls, cat, grep (-q -c -i -v), touch, rm,
is_even, `[[ ]]` and `[ ]` tests, NAME=value. Refused by name: pipes,
redirection, wildcards, loops, case, exit, `$( )`, paths outside the home
directory, and any other command (saying bash would give 127).

**Design**, from `_lab/exitstatus-mock.html`, round 1, every call the
recommendation (approved 2026-12-27):
1. `&&` `||` `;` and `if … elif … else … fi`; `$?` and saving it; tests;
   is_even; the commands above; the rest refused by name;
2. one command line, each part between semicolons on a row of its own, and
   22 examples in eight groups;
3. a fixed working directory drawn at the top, every line starting from it;
4. a box per command with its status under it once run, a skipped one
   greyed and dashed; `$?` in a box of its own; the output as a terminal;
5. one step per command, run or skipped, the sentence naming the rule;
6. the number alone under the box, its meaning in the sentence;
7. `if … else` beside `&& … ||` among the examples;
8. two new roles, `--c-success` and `--c-failure`; output in `--c-stdout`
   and `--c-stderr`; the command now in `--c-highlight`;
9. opens on the failing mkdir with `&&` and `||`, at step 0;
10. the title above; slug `exitstatus`.

**Notes on the notebooks**, for their author (bash 5.2.21):
- 08-3 shows `mkdir … && echo "Directory created." || echo "Directory
  creation failed."` as success-or-failure; the third command also runs
  when the second fails, which echo never does but most commands can;
- 08-3's `||` test example (NUM=15) prints nothing, which may read as a
  broken cell; typos "wiil" and "ndicates";
- 08-5: `return` keeps only the last 8 bits (`return 300` gives 44), and
  count_files prints 1 when nothing matches, since `echo "" | wc -l` is 1.

---

## Slot 20 · `ssh` · SSH Login: Encryption, Key Exchange and Signatures

**Notebook.** Linux 09 · Tools: Connecting to Servers, its key pairs,
`ssh-keygen`, `ssh-copy-id`, `known_hosts` and `authorized_keys`.

**Misconception.** A key login sends the private key, or the password, or
works by the server encrypting a challenge with your public key for you to
decrypt. In current SSH (SSH-2, OpenSSH 9.6) the key pairs only sign. A key
exchange makes a session key that both sides compute and neither sends; the
server signs the exchange with its host key, which the laptop checks
against the key saved in `known_hosts`; you sign the same exchange with your
private key, and the server checks that against the public key listed in
`authorized_keys`. Nothing secret crosses the network, and everything after
the key exchange is encrypted with the session key.

**What the student does.** Picks one of four chapters, each answering the
question the one before leaves open (symmetric encryption, key exchange,
digital signatures, the SSH login), and steps through it one row at a time.
Three lanes: your laptop, the network ("anyone can listen") and the server.
Each machine's actions are cards in its own lane and play as they happen
(copies of the inputs slide into the output's place; a check's ✓ appears
after); a message starts in the sender's lane and lands in the receiver's.
What each side holds at the start is drawn at the top with where it lives.
The sentence for each row sits beside it.

**Source.** `ssh/model.js`: `login()` is one login as OpenSSH 9.6 does it,
and its steps and terminal lines are asserted in `_lab/ssh-verify.mjs`
(808 checks) against a real ssh and sshd in WSL (`_lab/ssh-openssh.mjs`,
`_lab/ssh-reference.json`), for 21 settings. The login chapter's rows name
`login()`'s steps and are checked to follow them in order; no message in
any chapter carries a private key or a secret; in the login, every message
after the switch is encrypted and none before it.

**Design**, from `_lab/ssh-lanes-mock.html` after twelve rounds (approved
2026-12-28; the mock's calls table is the record):
1. four chapters for current SSH; public-key encryption left out, since
   SSH-2 never uses it;
2. swimlanes rather than lifelines;
3. key pairs already exist; no step makes them;
4. the key exchange is conceptual (secret, half, combine), with no
   arithmetic and no paint mixing;
5. a message's glyphs start in the sender's lane and land in the
   receiver's; an encrypted message shows the box crossing in the middle;
6. encrypting, signing and checking are cards, played as they happen; the
   switch row says once that everything after is encrypted;
7. the legend lists only the glyphs the chapter uses;
8. no "anyone listening" rows (Kenneth will explain it separately);
9. keys: colour says whose, a letter (L or S) backs it up, filled is
   private and outlined public (style D of `_lab/ssh-keyglyph-mock.html`);
   secrets and halves follow the same rule;
10. three new roles, `--c-laptop`, `--c-server`, `--c-session`;
11. user authentication signs the two halves, which are new each
    connection and so serve as the challenge.

**Note on the notebook**, for its author: it describes the SSH-1 method,
where the server encrypts a challenge with your public key and you decrypt
it. SSH-2 signs instead, which is what the widget draws.

