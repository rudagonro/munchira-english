#!/bin/bash
# next.sh N statusfile [extra statusfile] → ingest batch N, print batch N+1 node_ids and updates
TOOLS="$(cd "$(dirname "$0")" && pwd)"
: "${A2_STATE_DIR:=$TOOLS/state}"; export A2_STATE_DIR
N=$1; F=$2; E=$3
EXTRA=$E "$TOOLS/step.sh" $N $F > "$A2_STATE_DIR/b.out"; RC=$?
head -4 "$A2_STATE_DIR/b.out" | cut -c1-220
[ $RC -ne 0 ] && { echo "RC=$RC"; exit $RC; }
M=$((N+1))
python3 -c "import json,os;print(json.dumps(json.load(open(os.environ['A2_STATE_DIR']+'/batch$M-pending.json'))['node_ids']))"
sed -n '/^UPD$/,$p' "$A2_STATE_DIR/b.out" | tail -1
