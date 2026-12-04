#!/bin/bash
# next.sh N statusfile [extra statusfile] → ingest batch N, print batch N+1 node_ids and updates
N=$1; F=$2; E=$3
EXTRA=$E ./step.sh $N $F > b.out; RC=$?
head -4 b.out | cut -c1-220
[ $RC -ne 0 ] && { echo "RC=$RC"; exit $RC; }
M=$((N+1))
python3 -c "import json;print(json.dumps(json.load(open('batch$M-pending.json'))['node_ids']))"
sed -n '/^UPD$/,$p' b.out | tail -1
