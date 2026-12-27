/* The cases strings-reference.json holds what bash printed for: every example,
   then the edges of each operation. Edit this list, then run
   `node widgets/_lab/strings-bash.mjs` to ask bash again. */
import { PRESETS } from "../strings/model.js";

const FULL = 'FULL_NAME="SAMPLE_TUMOR_001.fastq.gz"';
const FILE = 'FILE="SAMPLE001.fastq.gz"';
const READS = 'READS="/data/cohort/tumor/SAMPLE_TUMOR_001.fastq.gz"';
const SEQ = 'NAME="Sequence 1.fq"';

export const EXTRA = [
  [FULL, "${FULL_NAME}"],
  /* * can match nothing: the shortest prefix or suffix is empty */
  [FULL, "${FULL_NAME#*}"], [FULL, "${FULL_NAME##*}"], [FULL, "${FULL_NAME%*}"], [FULL, "${FULL_NAME%%*}"],
  [FULL, "${FULL_NAME%%_*}"], [FULL, "${FULL_NAME%_*}"],
  [FULL, "${FULL_NAME#[A-Z]*_}"], [FULL, "${FULL_NAME##[A-Z]*_}"],
  [FULL, "${FULL_NAME##*[[:digit:]]}"], [FULL, "${FULL_NAME%%[[:digit:]]*}"],
  /* quoted or escaped wildcards are themselves */
  [FULL, '${FULL_NAME%"*"}'], [FULL, "${FULL_NAME#\\*}"], [FULL, '${FULL_NAME%".gz"}'], [FULL, "${FULL_NAME%'.fastq.gz'}"],
  /* replacing */
  [FULL, "${FULL_NAME/*/X}"], [FULL, "${FULL_NAME//?/x}"], [FULL, "${FULL_NAME//[A-Z]/}"], [FULL, "${FULL_NAME//[!A-Z]/}"],
  [FULL, "${FULL_NAME/T*R/x}"], [FULL, "${FULL_NAME//_?/:}"], [FULL, "${FULL_NAME/./_}"], [FULL, "${FULL_NAME//./_}"],
  [FULL, "${FULL_NAME//}"], [FULL, "${FULL_NAME/[/x}"], [FULL, "${FULL_NAME//[0-9]/#}"], [FULL, "${FULL_NAME/gz/bz2}"],
  [READS, "${READS//\\//_}"], [READS, "${READS%%/*}"], [READS, "${READS##*.}"],
  /* positions */
  [FILE, "${FILE:30}"], [FILE, "${FILE:0:0}"], [FILE, "${FILE:3:100}"], [FILE, "${FILE:17}"], [FILE, "${FILE:18}"],
  /* a value with a space */
  [SEQ, "${NAME% *}"], [SEQ, "${NAME// /_}"], [SEQ, "${NAME#* }"], [SEQ, "${NAME/ /}"],
];

export const CASES = [...PRESETS.map((p) => [p.assign, p.exp]), ...EXTRA];
