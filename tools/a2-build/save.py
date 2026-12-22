import json, os, sys
p = os.path.join(os.environ.get('A2_STATE_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'state')), 'sessions.json')
d = json.load(open(p)); d[sys.argv[1]] = sys.argv[2].split(','); json.dump(d, open(p, 'w'), indent=1)
