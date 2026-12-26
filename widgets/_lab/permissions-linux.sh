#!/bin/bash
# users and groups, as in the notebook's `id` output, plus a labmate and an outsider
groupadd -g 1001 mscphm; groupadd -g 994 pbsgroup; groupadd -g 1003 biostat
useradd -u 1001 -g mscphm -G sudo,pbsgroup -M -d /home/user -s /bin/bash user
useradd -u 1002 -g mscphm -M -d /home/amy -s /bin/bash amy
useradd -u 1003 -g biostat -M -d /home/bob -s /bin/bash bob
reset_fs() {
  rm -rf /home/user /home/amy /home/bob /project /home/ubuntu
  mkdir -p /home/user /home/amy /home/bob /project/cohort
  printf 'Hello from the cluster. This file belongs to user.\n' > /home/user/hello.txt
  printf '#!/bin/bash\necho "aligning sample001"\n' > /home/user/align.sh
  printf 'PatientID\tTissue\tCondition\nP001\tLung\tControl\nP002\tLung\tDisease\n' > /project/cohort/samples.tsv
  printf 'Re-run P002 with the new reference.\n' > /project/cohort/notes.txt
  chown user:mscphm /home/user /home/user/hello.txt /home/user/align.sh /project/cohort /project/cohort/samples.tsv
  chown amy:mscphm /home/amy /project/cohort/notes.txt
  chown bob:biostat /home/bob
  chmod 755 / /home /project
  chmod 700 /home/user /home/amy /home/bob
  chmod 644 /home/user/hello.txt /home/user/align.sh
  chmod 770 /project/cohort
  chmod 640 /project/cohort/samples.tsv
  chmod 664 /project/cohort/notes.txt
  touch -h -d "2026-12-25 09:00" /home/user /home/user/* /home/amy /home/bob /project /project/cohort /project/cohort/*
}
run_as() { # who cmd: each person keeps a working directory across commands
  local who=$1; shift
  local cmd="$*"
  case "$cmd" in ls|"ls "*) cmd="ls -C${cmd#ls}";; esac
  su "$who" -s /bin/bash -c "cd \"\$(cat /tmp/cwd_$who)\"; $cmd; pwd > /tmp/cwd_$who"
}
while IFS=$'\t' read -r who cmd hist; do
  reset_fs
  for p in user amy bob; do rm -f /tmp/cwd_$p; echo /home/$p > /tmp/cwd_$p; chown $p /tmp/cwd_$p; done
  if [ -n "$hist" ]; then
    IFS='|' read -ra H <<< "$hist"
    for h in "${H[@]}"; do run_as "${h%%:*}" "${h#*:}" >/dev/null 2>&1; done
  fi
  out=$(run_as "$who" "$cmd" 2>/tmp/err); code=$?
  err=$(cat /tmp/err)
  printf '@@CASE\t%s\t%s\t%s\n@@OUT\n%s\n@@ERR\n%s\n@@CODE %s\n' "$who" "$cmd" "$hist" "$out" "$err" "$code"
done < /work/cases.tsv
