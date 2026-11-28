import json, sys
p = '/workspace/munchira-notes/a2-build/sessions.json'
d = json.load(open(p)); d[sys.argv[1]] = sys.argv[2].split(','); json.dump(d, open(p, 'w'), indent=1)
