#!/usr/bin/env python3
"""Next ≤20 pending A2 jobs → batchN-pending.json + batchN-updates.json (compact: only prompt/label when the node
already has that voice and speed). Node state in nodes-state.json."""
import os
import json, sys
from pathlib import Path
ST = Path(os.environ.get('A2_STATE_DIR', Path(__file__).resolve().parent / 'state'))
ROOT = Path(__file__).resolve().parents[2]; TOOLS = Path(__file__).resolve().parent
FLOW = 'CEk2HspE6i5z2IB2ytaT'
NODES = json.loads((TOOLS / 'batch39-node-ids.json').read_text())['node_ids']
jobs = json.loads((ST / 'jobs.json').read_text())['jobs']
state_p = ST / 'nodes-state.json'
state = json.loads(state_p.read_text()) if state_p.exists() else {}
skip = set(json.loads((ST / 'skip.json').read_text())) if (ST / 'skip.json').exists() else set()
pending = [j for j in jobs if not (ROOT / 'public/audio/a2' / j['filename']).exists() and f"{j['key']}-{j['accent']}" not in skip]
# sort by combo so nodes keep the same voice/speed between batches
pending.sort(key=lambda j: (j['voice_id'], j['speed']))
batch = sys.argv[1]
take = pending[:20]
# assign nodes: prefer a node whose state already matches the combo
free = list(NODES); items = []; updates = []
for j in take:
    combo = f"{j['voice_id']}|{j['speed']}"
    node = next((n for n in free if state.get(n) == combo), None) or free[0]
    free.remove(node)
    it = dict(j, node_id=node, label=f"a2-{j['key']}-{j['accent']}")
    items.append(it)
    u = {'node_id': node, 'label': it['label'], 'prompt': j['spoken']}
    if state.get(node) != combo:
        u['voice_id'] = j['voice_id']
        u['model_parameters'] = {'voice_id': j['voice_id'], 'output_format': 'mp3_44100_128', 'voice_settings': {'stability': 0.6, 'similarity_boost': 0.75, 'style': 0.15, 'use_speaker_boost': True, 'speed': j['speed']}}
    updates.append(u)
(ST / f'batch{batch}-pending.json').write_text(json.dumps({'flow_id': FLOW, 'items': items, 'node_ids': [i['node_id'] for i in items]}, ensure_ascii=False, indent=1) + '\n')
(ST / f'batch{batch}-updates.json').write_text(json.dumps(updates, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(pending), 'pending;', len(items), 'in batch', batch, '; full-param updates:', sum('model_parameters' in u for u in updates))
print(json.dumps(updates, ensure_ascii=False, separators=(',', ':')))
