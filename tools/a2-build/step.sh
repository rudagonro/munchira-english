#!/bin/bash
# step.sh N statusfile [extra statusfile] → map+ingest batch N, log credits, prepare N+1 and print its updates + node ids
# State (jobs, batches, sessions) lives in $A2_STATE_DIR (default tools/a2-build/state, not committed).
set -e
TOOLS="$(cd "$(dirname "$0")" && pwd)"; cd "$TOOLS"
: "${A2_STATE_DIR:=$TOOLS/state}"; export A2_STATE_DIR
N=$1; F=$2; [ -n "$3" ] && python3 save.py $N $3; python3 commit_state.py $N
OUT=$(python3 map_batch.py $N $F $EXTRA); echo "$OUT"
echo "$OUT" | grep -q "missing \[\]" || { echo "BATCH $N INCOMPLETE"; exit 3; }
python3 ingest.py $N || exit 1
echo "$N $(echo "$OUT" | sed -E 's/.*credits ([0-9.]+).*/\1/')" >> credits-log.txt
python3 -c "
import json;p='progress.json';d=json.load(open(p));d['audio']['credits']=round(sum(float(l.split()[1]) for l in open('credits-log.txt') if l.strip()),1);json.dump(d,open(p,'w'),ensure_ascii=False,indent=1)"
M=$((N+1)); python3 prepare_batch.py $M
python3 -c "import json,os;print(json.dumps(json.load(open(os.environ['A2_STATE_DIR']+'/batch$M-pending.json'))['node_ids']))"
python3 -c "import json,os;print('UPD');print(json.dumps(json.load(open(os.environ['A2_STATE_DIR']+'/batch$M-updates.json')),ensure_ascii=False,separators=(',',':')))"
