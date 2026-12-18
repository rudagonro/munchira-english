#!/usr/bin/env python3
"""A2 jobs from audio:check JSON (only A2 areas). Voices: nova → Sarah/Lily (1 word, 0.75) or Jessica/Alice
(0.8 ≤5 words, 0.9 longer); onyx → Brian/Daniel. Never VALF or Teddy; no child voices needed in A2 pilot."""
import os
import json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from tts_text import tts_text
ST = Path(os.environ.get('A2_STATE_DIR', Path(__file__).resolve().parent / 'state'))
ROOT = Path(__file__).resolve().parents[2]; TOOLS = Path(__file__).resolve().parent
VOICES = {'sarah': 'EXAVITQu4vr4xnSDxMaL', 'lily': 'pFZP5JQG7iQjIQuC4Bku', 'jessica': 'cgSgspJ2msm6clMCkdW9',
          'alice': 'Xb7hH8MSUJpSbSDYk0k2', 'brian': 'nPczCjzI2devNBz1zQrb', 'daniel': 'onwK4e9ZLuTAKqWW03F9'}
miss = json.loads((ST / 'missing.json').read_text())['missing']
# The same text can be spoken by both voices (e.g. a man in a dialogue and a woman in a quiz). The first voice
# keeps the plain name <key>-<accent>; any other voice gets <key>-<voice>-<accent> so files never collide.
MAN = ROOT / 'src/data/modelLessons/a2-units.audio.json'
clips = json.loads(MAN.read_text()).get('clips', {}) if MAN.exists() else {}
owner = {k: next(iter(v)) for k, v in clips.items() if v}
jobs = []
for m in miss:
    if not all(a.startswith('a2-') for a in m['areas']):
        raise SystemExit(f'non-A2 missing text: {m}')
    text = m['text']; n = len(re.findall(r"[A-Za-z0-9']+", text))
    if m['voice'] == 'onyx':
        pair, speed, role = ('brian', 'daniel'), (0.8 if n <= 5 else 0.9), 'dialogo-hombre'
    elif n <= 1:
        pair, speed, role = ('sarah', 'lily'), 0.75, 'palabra-suelta'
    elif n <= 5:
        pair, speed, role = ('jessica', 'alice'), 0.8, 'frase-corta'
    else:
        pair, speed, role = ('jessica', 'alice'), 0.9, 'frase-larga'
    owner.setdefault(m['key'], m['voice'])
    base = m['key'] if owner[m['key']] == m['voice'] else f"{m['key']}-{m['voice']}"
    for accent, name in zip(('us', 'gb'), pair):
        spoken = tts_text(text)
        assert not re.search(r"[/+=→|&()\[\]{}…]|_{2,}", spoken), (text, spoken)
        jobs.append({'text': text, 'spoken': spoken, 'key': m['key'], 'voice_slot': m['voice'], 'accent': accent,
                     'eleven_name': name, 'voice_id': VOICES[name], 'role': role, 'speed': speed,
                     'areas': m['areas'], 'units': m['units'], 'filename': f"{base}-{accent}.mp3",
                     'sprite': f"a2-{base}-{accent}", 'url': f"/audio/a2/{base}-{accent}.mp3"})
(ST / 'jobs.json').write_text(json.dumps({'jobs': jobs}, ensure_ascii=False, indent=1) + '\n')
print(len(jobs), 'jobs;', sum(len(j['spoken']) for j in jobs), 'chars')
