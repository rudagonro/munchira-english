#!/usr/bin/env python3
"""After a successful update call, record each node's voice/speed."""
import os
import json, sys
from pathlib import Path
ST = Path(os.environ.get('A2_STATE_DIR', Path(__file__).resolve().parent / 'state'))
ROOT = Path(__file__).resolve().parents[2]; TOOLS = Path(__file__).resolve().parent
p = ST / 'nodes-state.json'
state = json.loads(p.read_text()) if p.exists() else {}
for it in json.loads((ST / f'batch{sys.argv[1]}-pending.json').read_text())['items']:
    state[it['node_id']] = f"{it['voice_id']}|{it['speed']}"
p.write_text(json.dumps(state, indent=1) + '\n')
print('state saved', len(state))
