#!/usr/bin/env python3
"""map_batch.py N status_file... → batchN-urls.json. Item i ↔ session i of the run (sessions.json[N])."""
import os
import json, sys
from pathlib import Path
ST = Path(os.environ.get('A2_STATE_DIR', Path(__file__).resolve().parent / 'state'))
ROOT = Path(__file__).resolve().parents[2]; TOOLS = Path(__file__).resolve().parent
n = sys.argv[1]
sessions = json.loads((ST / 'sessions.json').read_text())[n]
pend = json.loads((ST / f'batch{n}-pending.json').read_text())['items']
gens = {}; fallback = {}
for f in sys.argv[2:]:
    raw = Path(f).read_text()
    import re
    m = re.search(r'Full text: (\S+?\.txt)', raw)
    if m: raw = Path(m.group(1)).read_text()
    st = json.loads(raw[raw.index('{'):raw.rindex('}') + 1])
    # elevenlabsusercontent.com may be blocked; the signed fallback on storage.googleapis.com serves the same file
    fallback.update({l['generation_id']: l.get('fallback_download_url') for l in st.get('generation_links', [])})
    for g in st.get('generations', []):
        url = g.get('content_url') or ''
        for s in sessions:
            if f'/{s}/' in url: gens[s] = g
urls, credits, missing = {}, 0.0, []
for it, s in zip(pend, sessions):
    g = gens.get(s)
    if not g or g.get('status') != 'completed' or not (g.get('prompt') == it['spoken'] or (len(g.get('prompt') or '') >= 200 and it['spoken'].startswith(g['prompt']))): missing.append(it['label']); continue
    urls[f"{it['key']}-{it['accent']}"] = fallback.get(g['id']) or g['content_url']; credits += g['price']['credits']
(ST / f'batch{n}-urls.json').write_text(json.dumps(urls, indent=1) + '\n')
print('ready', len(urls), 'of', len(pend), 'credits', round(credits, 1), 'missing', missing)
