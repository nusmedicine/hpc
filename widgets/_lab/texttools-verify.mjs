#!/usr/bin/env node
/* What widget 15's pipelines print, asserted with no browser and no shell.

   COREUTILS IS THE REFERENCE. Every example and 59 more commands were run in
   Git Bash 2026-12-25 (GNU coreutils 8.32, grep 3.x, LC_ALL=C) on the three
   files model.js defines, written to a fresh folder. For each command the
   table holds what reached the screen on stdout and on stderr. The extra
   commands exercise what the examples do not: other sort keys and options
   (-t, -u, -s, -b, two keys, a global -n after -k), uniq -u and -i, cut
   ranges and -c and -s, grep -v -c -n -w -e and its . ^ $ [ ], head and tail
   with every form of count, wc on a file, and nine errors. The examples that
   sort were also run in en_US.UTF-8 and gave the same order.

   Then the model's own record of where each line came from, which the figure
   draws as ribbons: every source is a real input line, sort permutes, uniq
   joins only neighbours, head, tail, grep and cut keep order, wc gathers
   all; every highlight lies inside its line; the header is tagged through
   every program; refusals are named; and every example runs and has
   something to notice. Run by `npm test` (scripts/verify.mjs). */
import { FILES, PRESETS, MAX_STAGES, runLine } from "../texttools/model.js";
import { stateOf, durOf, drawFigure } from "../texttools/figure.js";

let checks = 0, failed = 0;
const check = (name, pass) => { checks += 1; if (!pass) { failed += 1; console.error(`FAIL ${name}`); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* [command, stdout on the screen, stderr on the screen] */
const COREUTILS = [
  ["cat sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["head -n 2 sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000"], []],
  ["tail -n +2 sample_metadata.tsv", ["P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["sort -k1 sample_metadata.tsv", ["P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["sort -k5 sample_metadata.tsv", ["P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["sort -k5n sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000"], []],
  ["sort -k5nr sample_metadata.tsv", ["P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["tail -n +2 sample_metadata.tsv | sort -k5nr", ["P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000"], []],
  ["sort -n -k5r sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000"], []],
  ["cat duplicate_samples.tsv", ["PatientID\tTissue\tCondition\tFastqFile", "P001\tLung\tControl\tP001_Lung_Control.fastq", "P001\tLung\tControl\tP001_Lung_Control.fastq", "P002\tLung\tDisease\tP002_Lung_Disease.fastq", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq"], []],
  ["sort duplicate_samples.tsv | uniq", ["P001\tLung\tControl\tP001_Lung_Control.fastq", "P002\tLung\tDisease\tP002_Lung_Disease.fastq", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq", "PatientID\tTissue\tCondition\tFastqFile"], []],
  ["sort duplicate_samples.tsv | uniq -d", ["P001\tLung\tControl\tP001_Lung_Control.fastq", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq"], []],
  ["sort duplicate_samples.tsv | uniq -c", ["      2 P001\tLung\tControl\tP001_Lung_Control.fastq", "      1 P002\tLung\tDisease\tP002_Lung_Disease.fastq", "      2 P003\tLiver\tDisease\tP003_Liver_Disease.fastq", "      1 PatientID\tTissue\tCondition\tFastqFile"], []],
  ["tail -n +2 duplicate_samples.tsv | sort | uniq -c", ["      2 P001\tLung\tControl\tP001_Lung_Control.fastq", "      1 P002\tLung\tDisease\tP002_Lung_Disease.fastq", "      2 P003\tLiver\tDisease\tP003_Liver_Disease.fastq"], []],
  ["cut -f1,3 sample_metadata.tsv", ["PatientID\tCondition", "P001\tControl", "P003\tDisease", "P002\tDisease", "P004\tControl", "P005\tDisease", "P007\tDisease", "P006\tControl", "P008\tDisease"], []],
  ["cut -f1,3 -d ',' sample_metadata.csv", ["PatientID,Condition", "P001,Control", "P003,Disease", "P002,Disease", "P004,Control", "P005,Disease", "P007,Disease", "P006,Control", "P008,Disease"], []],
  ["cut -f1,3 sample_metadata.csv", ["PatientID,Tissue,Condition,FastqFile,ReadCount", "P001,Lung,Control,P001_Lung_Control.fastq,2000000", "P003,Liver,Disease,P003_Liver_Disease.fastq,3500000", "P002,Lung,Disease,P002_Lung_Disease.fastq,1500000", "P004,Liver,Control,P004_Liver_Control.fastq,4000000", "P005,Blood,Disease,P005_Blood_Disease.fastq,950000", "P007,Lung,Disease,P007_Lung_Disease.fastq,12500000", "P006,Blood,Control,P006_Blood_Control.fastq,800000", "P008,Liver,Disease,P008_Liver_Disease.fastq,2750000"], []],
  ["cut -f3,1 sample_metadata.tsv", ["PatientID\tCondition", "P001\tControl", "P003\tDisease", "P002\tDisease", "P004\tControl", "P005\tDisease", "P007\tDisease", "P006\tControl", "P008\tDisease"], []],
  ["tail -n +2 sample_metadata.tsv | cut -f3 | uniq -c", ["      1 Control", "      2 Disease", "      1 Control", "      2 Disease", "      1 Control", "      1 Disease"], []],
  ["tail -n +2 sample_metadata.tsv | cut -f3 | sort | uniq -c", ["      3 Control", "      5 Disease"], []],
  ["cut -f3 sample_metadata.tsv | sort | uniq -c", ["      1 Condition", "      3 Control", "      5 Disease"], []],
  ["tail -n +2 sample_metadata.tsv | cut -f2 | sort | uniq -c | sort -nr", ["      3 Lung", "      3 Liver", "      2 Blood"], []],
  ["grep Disease sample_metadata.tsv | wc -l", ["5"], []],
  ["tail -n +2 sample_metadata.tsv | sort -k5nr | head -n 3 | cut -f1,5", ["P007\t12500000", "P004\t4000000", "P003\t3500000"], []],
  ["sort -k3 sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["sort -k2,2 sample_metadata.tsv", ["P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["sort -t '\t' -k5n sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000"], []],
  ["sort -r sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000"], []],
  ["sort -u -k2,2 sample_metadata.tsv", ["P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["sort -k2,2 -k5n sample_metadata.tsv", ["P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["sort -nr -k5 sample_metadata.tsv", ["P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["sort -k5 -n sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000"], []],
  ["sort -t, -k5n sample_metadata.csv", ["PatientID,Tissue,Condition,FastqFile,ReadCount", "P006,Blood,Control,P006_Blood_Control.fastq,800000", "P005,Blood,Disease,P005_Blood_Disease.fastq,950000", "P002,Lung,Disease,P002_Lung_Disease.fastq,1500000", "P001,Lung,Control,P001_Lung_Control.fastq,2000000", "P008,Liver,Disease,P008_Liver_Disease.fastq,2750000", "P003,Liver,Disease,P003_Liver_Disease.fastq,3500000", "P004,Liver,Control,P004_Liver_Control.fastq,4000000", "P007,Lung,Disease,P007_Lung_Disease.fastq,12500000"], []],
  ["sort -s -k2,2 sample_metadata.tsv", ["P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["sort -k3,3 -u sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000"], []],
  ["sort -bk2,2 sample_metadata.tsv", ["P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["sort -n sample_metadata.tsv", ["P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000", "PatientID\tTissue\tCondition\tFastqFile\tReadCount"], []],
  ["sort duplicate_samples.tsv | uniq -u", ["P002\tLung\tDisease\tP002_Lung_Disease.fastq", "PatientID\tTissue\tCondition\tFastqFile"], []],
  ["uniq duplicate_samples.tsv", ["PatientID\tTissue\tCondition\tFastqFile", "P001\tLung\tControl\tP001_Lung_Control.fastq", "P002\tLung\tDisease\tP002_Lung_Disease.fastq", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq"], []],
  ["uniq -u duplicate_samples.tsv", ["PatientID\tTissue\tCondition\tFastqFile", "P002\tLung\tDisease\tP002_Lung_Disease.fastq"], []],
  ["cut -f3 sample_metadata.tsv | uniq -ci", ["      1 Condition", "      1 Control", "      2 Disease", "      1 Control", "      2 Disease", "      1 Control", "      1 Disease"], []],
  ["cut -f2- sample_metadata.tsv", ["Tissue\tCondition\tFastqFile\tReadCount", "Lung\tControl\tP001_Lung_Control.fastq\t2000000", "Liver\tDisease\tP003_Liver_Disease.fastq\t3500000", "Lung\tDisease\tP002_Lung_Disease.fastq\t1500000", "Liver\tControl\tP004_Liver_Control.fastq\t4000000", "Blood\tDisease\tP005_Blood_Disease.fastq\t950000", "Lung\tDisease\tP007_Lung_Disease.fastq\t12500000", "Blood\tControl\tP006_Blood_Control.fastq\t800000", "Liver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["cut -f-2 sample_metadata.tsv", ["PatientID\tTissue", "P001\tLung", "P003\tLiver", "P002\tLung", "P004\tLiver", "P005\tBlood", "P007\tLung", "P006\tBlood", "P008\tLiver"], []],
  ["cut -c1-4 sample_metadata.tsv", ["Pati", "P001", "P003", "P002", "P004", "P005", "P007", "P006", "P008"], []],
  ["cut -s -f1 sample_metadata.csv", [], []],
  ["cut -d , -f5 sample_metadata.csv | sort -n", ["ReadCount", "800000", "950000", "1500000", "2000000", "2750000", "3500000", "4000000", "12500000"], []],
  ["cut -f1,3 -d ';' sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["cut -f 2,4-5 sample_metadata.tsv", ["Tissue\tFastqFile\tReadCount", "Lung\tP001_Lung_Control.fastq\t2000000", "Liver\tP003_Liver_Disease.fastq\t3500000", "Lung\tP002_Lung_Disease.fastq\t1500000", "Liver\tP004_Liver_Control.fastq\t4000000", "Blood\tP005_Blood_Disease.fastq\t950000", "Lung\tP007_Lung_Disease.fastq\t12500000", "Blood\tP006_Blood_Control.fastq\t800000", "Liver\tP008_Liver_Disease.fastq\t2750000"], []],
  ["grep -v Lung sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["grep -c Liver sample_metadata.tsv", ["3"], []],
  ["grep -i disease sample_metadata.tsv", ["P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["grep -n '^P00[1-4]' sample_metadata.tsv", ["2:P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "3:P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "4:P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "5:P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000"], []],
  ["grep -w Lung sample_metadata.tsv", ["P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000"], []],
  ["grep 'L.ng' sample_metadata.tsv", ["P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000"], []],
  ["grep 'fastq$' duplicate_samples.tsv", ["P001\tLung\tControl\tP001_Lung_Control.fastq", "P001\tLung\tControl\tP001_Lung_Control.fastq", "P002\tLung\tDisease\tP002_Lung_Disease.fastq", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq"], []],
  ["grep -e Blood sample_metadata.tsv", ["P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000"], []],
  ["grep -vc Control sample_metadata.tsv", ["6"], []],
  ["grep 'P00[5-8]' sample_metadata.csv | cut -d, -f1,5", ["P005,950000", "P007,12500000", "P006,800000", "P008,2750000"], []],
  ["grep 'a.e' sample_metadata.tsv", ["P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["head -3 sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000"], []],
  ["head -n 0 sample_metadata.tsv", [], []],
  ["tail -2 sample_metadata.tsv", ["P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["tail -n 3 sample_metadata.tsv", ["P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["tail -n +20 sample_metadata.tsv", [], []],
  ["head sample_metadata.tsv", ["PatientID\tTissue\tCondition\tFastqFile\tReadCount", "P001\tLung\tControl\tP001_Lung_Control.fastq\t2000000", "P003\tLiver\tDisease\tP003_Liver_Disease.fastq\t3500000", "P002\tLung\tDisease\tP002_Lung_Disease.fastq\t1500000", "P004\tLiver\tControl\tP004_Liver_Control.fastq\t4000000", "P005\tBlood\tDisease\tP005_Blood_Disease.fastq\t950000", "P007\tLung\tDisease\tP007_Lung_Disease.fastq\t12500000", "P006\tBlood\tControl\tP006_Blood_Control.fastq\t800000", "P008\tLiver\tDisease\tP008_Liver_Disease.fastq\t2750000"], []],
  ["wc -l sample_metadata.tsv", ["9 sample_metadata.tsv"], []],
  ["wc -w sample_metadata.tsv", ["45 sample_metadata.tsv"], []],
  ["cat sample_metadata.tsv | wc -c", ["456"], []],
  ["cat duplicate_samples.tsv | wc -l", ["6"], []],
  ["cut -f3 sample_metadata.tsv | uniq -c", ["      1 Condition", "      1 Control", "      2 Disease", "      1 Control", "      2 Disease", "      1 Control", "      1 Disease"], []],
  ["tail -n +2 sample_metadata.tsv | cut -f3,2 | sort | uniq -c | sort -k1nr -k2", ["      2 Liver\tDisease", "      2 Lung\tDisease", "      1 Blood\tControl", "      1 Blood\tDisease", "      1 Liver\tControl", "      1 Lung\tControl"], []],
  ["tail -n +2 sample_metadata.tsv | cut -f2 | sort | uniq -c | sort -nr | head -n 1", ["      3 Lung"], []],
  ["cat sample_metadata.csv | cut -d , -f2 | sort -u", ["Blood", "Liver", "Lung", "Tissue"], []],
  ["sort -k5n sample_metadata.tsv | tail -n 1 | cut -f1", ["P007"], []],
  ["cat nothing.tsv", [], ["cat: nothing.tsv: No such file or directory"]],
  ["sort missing.tsv", [], ["sort: cannot read: missing.tsv: No such file or directory"]],
  ["cut -d '\t' -f1 sample_metadata.tsv", ["PatientID", "P001", "P003", "P002", "P004", "P005", "P007", "P006", "P008"], []],
  ["cut sample_metadata.tsv", [], ["cut: you must specify a list of bytes, characters, or fields", "Try 'cut --help' for more information."]],
  ["cut -f0 sample_metadata.tsv", [], ["cut: fields are numbered from 1", "Try 'cut --help' for more information."]],
  ["head -n x sample_metadata.tsv", [], ["head: invalid number of lines: 'x'"]],
  ["sort -k0 sample_metadata.tsv", [], ["sort: field number is zero: invalid field specification '0'"]],
  ["cut -c1 -f2 sample_metadata.tsv", [], ["cut: only one type of list may be specified", "Try 'cut --help' for more information."]],
  ["cat sample_metadata.tsv | cut -d ab -f1 | wc -l", ["0"], ["cut: the delimiter must be a single character", "Try 'cut --help' for more information."]]
];

/* ---- 1. the screen, against coreutils ---- */
for (const [line, out, err] of COREUTILS) {
  const R = runLine(line);
  if (R.kind !== "run") { check(`${line}: runs (${R.reason})`, false); continue; }
  check(`${line}: stdout`, same(R.screen.filter((x) => !x.err).map((x) => x.text), out));
  check(`${line}: stderr`, same(R.screen.filter((x) => x.err).map((x) => x.text), err));
}

/* ---- 2. where each line came from, and what was highlighted ---- */
const increasing = (a) => a.every((x, i) => i === 0 || x > a[i - 1]);
for (const [line] of COREUTILS) {
  const R = runLine(line);
  if (R.kind !== "run") continue;
  R.stages.forEach((s, k) => {
    const tag = `${line} [${k + 1} ${s.prog}]`;
    if (k > 0 && !s.file) check(`${tag}: reads what the program before wrote`, s.input === R.stages[k - 1].out);
    check(`${tag}: every source is an input line`, s.out.every((l) => (l.src.length > 0 || s.input.length === 0) && l.src.every((i) => Number.isInteger(i) && i >= 0 && i < s.input.length)));
    const flat = s.out.flatMap((l) => l.src);
    const plain = s.prog === "sort" || s.prog === "cat" || s.prog === "head" || s.prog === "tail" || (s.prog === "grep" && !s.argv.some((a) => /^-\w*[cn]/.test(a)));
    if (plain) check(`${tag}: each line written is a line read, unchanged`, s.out.every((l) => l.src.length === 1 && l.text === s.input[l.src[0]].text));
    if (s.prog === "sort") {
      check(`${tag}: no line used twice`, new Set(flat).size === flat.length);
      if (!s.argv.some((a) => /^-\w*u/.test(a))) check(`${tag}: a permutation`, same([...flat].sort((a, b) => a - b), s.input.map((_, i) => i)));
    }
    if (["cat", "head", "tail", "cut"].includes(s.prog) || (s.prog === "grep" && !s.argv.some((a) => /^-\w*c/.test(a)))) check(`${tag}: keeps order`, increasing(flat));
    if (s.prog === "head" || s.prog === "tail") check(`${tag}: a run of neighbours`, flat.every((x, i) => i === 0 || x === flat[i - 1] + 1));
    if (s.prog === "uniq") {
      check(`${tag}: groups are runs of neighbours`, s.groups.flat().every((x, i) => x === i) && s.groups.every((g) => g.every((x, j) => j === 0 || x === g[j - 1] + 1)));
      const fold = s.argv.some((a) => /^-\w*i/.test(a));
      check(`${tag}: a group's lines are the same`, s.groups.every((g) => g.every((i) => (fold ? s.input[i].text.toLowerCase() === s.input[g[0]].text.toLowerCase() : s.input[i].text === s.input[g[0]].text))));
      check(`${tag}: two neighbours never in two groups when equal`, s.groups.every((g, j) => j === 0 || s.input[g[0]].text !== s.input[s.groups[j - 1][0]].text || fold));
      check(`${tag}: each line written ends with its group's line`, s.out.every((l) => l.text.endsWith(s.input[l.src[0]].text)));
    }
    if (s.prog === "wc" || (s.prog === "grep" && s.argv.some((a) => /^-\w*c/.test(a)))) check(`${tag}: one line, gathered`, s.out.length === 1 || s.err.length > 0);
    if (s.prog === "wc") check(`${tag}: from every line`, s.out.length === 0 || same(s.out[0].src, s.input.map((_, i) => i)) || s.input.length === 0);
    if (s.marks) check(`${tag}: highlights inside their lines`, s.marks.length === s.input.length && s.marks.every((m, i) => m.every(([a, b]) => a >= 0 && b >= a && b <= s.input[i].text.length)));
    check(`${tag}: a line is a header only if it came from one`, s.out.every((l) => l.hdr === l.src.some((i) => s.input[i].hdr) || s.prog === "wc" || (s.prog === "grep" && !l.hdr)));
  });
}

/* ---- 3. the facts the examples teach ---- */
const outOf = (line) => runLine(line).stages.at(-1).out;
const texts = (line) => outOf(line).map((l) => l.text);
check("sort -k1: the header is sorted last", outOf("sort -k1 sample_metadata.tsv").at(-1).hdr === true);
check("sort -k5: compared as text, 12500000 first", texts("sort -k5 sample_metadata.tsv")[0].endsWith("12500000"));
check("sort -k5: 800000 and 950000 just before the header", same(texts("sort -k5 sample_metadata.tsv").slice(-3).map((t) => t.split("\t")[4]), ["800000", "950000", "ReadCount"]));
check("sort -k5n: the header counts as 0 and comes first", outOf("sort -k5n sample_metadata.tsv")[0].hdr === true);
check("sort -k5n: in number order", same(texts("sort -k5n sample_metadata.tsv").slice(1).map((t) => Number(t.split("\t")[4])), [800000, 950000, 1500000, 2000000, 2750000, 3500000, 4000000, 12500000]));
check("sort -n -k5r: text order reversed, 950000 first after the header", texts("sort -n -k5r sample_metadata.tsv")[1].endsWith("950000"));
check("sort -k5: the key is field 5 with the tab before it", same(runLine("sort -k5 sample_metadata.tsv").stages[0].marks[1], [[41, 49]]));
check("tail | cut -f3 | uniq -c: Control counted in three pieces", texts("tail -n +2 sample_metadata.tsv | cut -f3 | uniq -c").filter((t) => t.endsWith("Control")).length === 3);
check("tail | cut -f3 | sort | uniq -c: 3 Control, 5 Disease", same(texts("tail -n +2 sample_metadata.tsv | cut -f3 | sort | uniq -c"), ["      3 Control", "      5 Disease"]));
check("cut -f3 | sort | uniq -c: the header is counted", outOf("cut -f3 sample_metadata.tsv | sort | uniq -c").some((l) => l.hdr && l.text.endsWith("Condition")));
check("cut on a CSV without -d: every line whole", same(texts("cut -f1,3 sample_metadata.csv"), FILES["sample_metadata.csv"]));
check("cut -f3,1 is cut -f1,3", same(texts("cut -f3,1 sample_metadata.tsv"), texts("cut -f1,3 sample_metadata.tsv")));
check("the notebook's four rows come first, in its order", same(FILES["sample_metadata.tsv"].slice(1, 5).map((t) => t.split("\t")[0]), ["P001", "P003", "P002", "P004"]));
check("a missing file: the program writes nothing and the next reads nothing", (() => { const R = runLine("cat nothing.tsv | wc -l"); return R.stages[0].out.length === 0 && R.stages[1].input.length === 0 && same(R.stages[1].out.map((l) => l.text), ["0"]); })());

/* ---- 4. refusals are named ---- */
const REFUSE = [
  ["ls | wc -l", /ls is not one/], ["sort < sample_metadata.tsv", /Redirection/], ["sort sample_metadata.tsv > out.tsv", /Redirection/],
  ["cat *.tsv", /expanded/], ["sort $FILE", /expanded/], ["cat sample_metadata.tsv; cat duplicate_samples.tsv", /;/],
  ["cat a || cat b", /\|\|/], ["sort", /no file/], ["cat sample_metadata.tsv | sort duplicate_samples.tsv", /after a \|/],
  ["cat sample_metadata.tsv duplicate_samples.tsv", /One file/], ["sort -k2.3 sample_metadata.tsv", /Character positions/],
  ["sort -h sample_metadata.tsv", /sort knows/], ["uniq -f 1 duplicate_samples.tsv", /uniq knows/], ["tr a b sample_metadata.tsv", /tr is not one/],
  ["head -n -2 sample_metadata.tsv", /all but the last/], ["grep 'a\\+' sample_metadata.tsv", /not shown/], ["wc sample_metadata.tsv", /one thing/],
  ["cat sample_metadata.tsv |", /each side/], ["| sort", /each side/], ["cut -f1 'sample_metadata.tsv", /quote/], ["", /Type a command/],
  [Array(MAX_STAGES + 1).fill("cat sample_metadata.tsv").join(" | "), /At most/],
];
for (const [line, why] of REFUSE) {
  const R = runLine(line);
  check(`refused: ${line}`, R.kind === "refuse" && why.test(R.reason));
}

/* ---- 5. the examples ---- */
check("24 examples", PRESETS.length === 24);
check("five groups, in order", same([...new Set(PRESETS.map((p) => p.group))].map((g) => g[0]), ["1", "2", "3", "4", "5"]));
check("the examples are distinct", new Set(PRESETS.map((p) => p.line)).size === PRESETS.length);
for (const p of PRESETS) {
  const R = runLine(p.line);
  check(`${p.line}: runs, with no error`, R.kind === "run" && R.screen.every((x) => !x.err));
  check(`${p.line}: has something to notice`, typeof p.point === "string" && p.point.length > 20);
  check(`${p.line}: is in the reference table`, COREUTILS.some(([l]) => l === p.line));
}

/* ---- 6. the clock the figure runs on ---- */
for (const p of PRESETS) {
  const st = stateOf({ cmd: p.line });
  check(`${p.line}: one stage per program`, st.n === p.line.split("|").length);
  check(`${p.line}: rows hold every panel`, st.R.stages.every((s) => s.input.length <= st.rows && s.out.length + s.err.length <= st.rows));
  check(`${p.line}: the first step has no slide`, durOf(st, 1) > 0 && (st.n < 2 || durOf(st, 2) > durOf(st, 1)));
}
check("a refusal has no stages", stateOf({ cmd: "ls" }).n === 0);

/* ---- 7. the figure draws every state without throwing ----
   Added at shipping (2026-12-25): a first program stopping on a bad option
   (`cut -d ab -f1 file`) has no file, and the panel label reached for the
   program before it, which does not exist. The figure threw mid-draw, and the
   fingerprint hashed a half-drawn canvas without complaint. So every reference
   command is drawn here at every step, at four moments of each, against a
   canvas that only records the text written on it. */
const drawn = [];
const ctx = new Proxy({}, {
  get(o, key) {
    if (key === "measureText") return (str) => ({ width: String(str).length * 7 });
    if (key === "fillText") return (str) => drawn.push(String(str));
    if (key in o) return o[key];
    return () => {};
  },
  set(o, key, v) { o[key] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const TOK = new Proxy({}, {
  get: (o, key) => (typeof key !== "string" ? undefined : key.startsWith("fs") ? "12px" : key === "font" || key === "mono" ? "monospace" : "#000"),
});
for (const line of [...COREUTILS.map(([l]) => l), "sort < sample_metadata.tsv", "ls", ""]) {
  const st = stateOf({ cmd: line });
  for (let k = 0; k <= st.n; k++) {
    const dur = k ? durOf(st, k) : 0;
    for (const t of [0, dur / 3, (2 * dur) / 3, dur]) {
      drawn.length = 0;
      let threw = null;
      try { drawFigure({ ctx, colors: TOK, w: 688, state: st, anim: k ? { k, t } : null }); } catch (e) { threw = e.message; }
      check(`${line || "(empty)"} at program ${k}, t ${Math.round(t)}: draws${threw ? ` (threw: ${threw})` : ""}`, !threw);
      check(`${line || "(empty)"} at program ${k}, t ${Math.round(t)}: no null or undefined in the text`,
        !drawn.some((x) => /\b(null|undefined|NaN)\b/.test(x)));
    }
  }
}

console.log(`texttools: ${checks} checks, ${failed} failed`);
if (failed) process.exit(1);
