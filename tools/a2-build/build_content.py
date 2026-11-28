import json, sys
sys.path.insert(0, '/workspace/munchira-notes/a2-build')
from unit0 import UNIT0
from unit1 import UNIT1
from unit2 import UNIT2
out = {
  "level": "A2", "title": "Elemental · Unidades 0–8 (piloto: 0, 1 y 2)", "delivery": "repository-only",
  "status": "reviewer-preview",
  "note": "Curso A2 por unidades sobre la plantilla de A1. Mientras A2 no esté en OPEN_LEVELS solo lo ve el personal en /revisor/A2/unidad/:n; los alumnos A2 siguen en lista de espera. content/cycles/A2.json (módulos antiguos) no cambia.",
  "modules": [UNIT0, UNIT1, UNIT2],
}
p = '/workspace/mo-a2-piloto/content/a2/units.json'
import os; os.makedirs(os.path.dirname(p), exist_ok=True)
open(p, 'w').write(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
print('written', p)
