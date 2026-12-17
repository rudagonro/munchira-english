import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from unit0 import UNIT0
from unit1 import UNIT1
from unit2 import UNIT2
from unit3 import UNIT3
from unit4 import UNIT4
from unit5 import UNIT5
from unit6 import UNIT6
from unit7 import UNIT7
from unit8 import UNIT8
out = {
  "level": "A2", "title": "Elemental · Unidades 0–8", "delivery": "repository-only",
  "status": "reviewer-preview",
  "note": "Curso A2 por unidades sobre la plantilla de A1. Mientras A2 no esté en OPEN_LEVELS solo lo ve el personal en /revisor/A2/unidad/:n; los alumnos A2 siguen en lista de espera. content/cycles/A2.json (módulos antiguos) no cambia.",
  "modules": [UNIT0, UNIT1, UNIT2, UNIT3, UNIT4, UNIT5, UNIT6, UNIT7, UNIT8],
}
p = os.path.join(HERE, '..', '..', 'content', 'a2', 'units.json')
import os; os.makedirs(os.path.dirname(p), exist_ok=True)
open(p, 'w').write(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
print('written', p)
