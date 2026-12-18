import json, os, sys
raw = open(sys.argv[2]).read(); d = json.loads(raw[raw.index('{'):raw.rindex('}') + 1])
fails = [r for r in d.get('results', []) if not r.get('success')]
ids = d['session_ids']
p = os.path.join(os.environ.get('A2_STATE_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'state')), 'sessions.json'); s = json.load(open(p)); s[sys.argv[1]] = ids; json.dump(s, open(p, 'w'), indent=1)
print('fails', fails, 'credits', sum(sum(r.get('credit_costs', {}).values()) for r in d.get('results', [])))
print(json.dumps(ids))
