import json, sys
raw = open(sys.argv[2]).read(); d = json.loads(raw[raw.index('{'):raw.rindex('}') + 1])
fails = [r for r in d.get('results', []) if not r.get('success')]
ids = d['session_ids']
p = '/workspace/munchira-notes/a2-build/sessions.json'; s = json.load(open(p)); s[sys.argv[1]] = ids; json.dump(s, open(p, 'w'), indent=1)
print('fails', fails, 'credits', sum(sum(r.get('credit_costs', {}).values()) for r in d.get('results', [])))
print(json.dumps(ids))
