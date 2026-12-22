#!/usr/bin/env python3
"""ingest.py N → download batchN-urls.json, convert to MP3 44.1 kHz mono 128 kbps in public/audio/a2, update manifest."""
import os
import json, subprocess, sys
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
ST = Path(os.environ.get('A2_STATE_DIR', Path(__file__).resolve().parent / 'state'))
ROOT = Path(__file__).resolve().parents[2]; TOOLS = Path(__file__).resolve().parent
AUDIO = ROOT / 'public/audio/a2'; RAW = Path('/tmp/a2-raw'); MAN = ROOT / 'src/data/modelLessons/a2-units.audio.json'
AUDIO.mkdir(parents=True, exist_ok=True); RAW.mkdir(parents=True, exist_ok=True)
n = sys.argv[1]
urls = json.loads((ST / f'batch{n}-urls.json').read_text())
jobs = {f"{j['key']}-{j['accent']}": j for j in json.loads((ST / 'jobs.json').read_text())['jobs']}
man = json.loads(MAN.read_text())
inv = ST / 'inventory.json'; inventory = json.loads(inv.read_text()) if inv.exists() else {}
ok = 0
for label, url in urls.items():
    j = jobs[label]; raw = RAW / f'{label}.src.mp3'; dest = AUDIO / j['filename']
    subprocess.run(['curl', '-fsSL', '-o', str(raw), url], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(raw), '-ac', '1', '-ar', '44100', '-b:a', '128k', '-vn', str(dest)], check=True)
    pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-show_entries', 'stream=sample_rate,channels,bit_rate', '-of', 'json', str(dest)], capture_output=True, text=True, check=True).stdout)
    s = pr['streams'][0]; dur = float(pr['format']['duration'])
    assert int(s['sample_rate']) == 44100 and int(s['channels']) == 1 and dur > 0.2, (label, s, dur)
    man['sprites'][j['sprite']] = j['url']
    man['clips'].setdefault(j['key'], {}).setdefault(j['voice_slot'], {})[j['accent']] = [j['sprite'], 0, round(dur, 6)]
    inventory[label] = {'text': j['text'], 'spoken': j['spoken'], 'voice': j['eleven_name'], 'voiceId': j['voice_id'], 'speed': j['speed'], 'duration': round(dur, 3), 'units': j['units']}
    ok += 1
man['sprites'] = dict(sorted(man['sprites'].items())); man['clips'] = dict(sorted(man['clips'].items()))
man['generatedAt'] = datetime.now(ZoneInfo('America/Bogota')).isoformat(timespec='seconds')
MAN.write_text(json.dumps(man, ensure_ascii=False, indent=1) + '\n')
inv.write_text(json.dumps(inventory, ensure_ascii=False, indent=1) + '\n')
p = TOOLS / 'progress.json'; prog = json.loads(p.read_text())
prog['audio']['batches_done'] = sorted(set(prog['audio']['batches_done']) | {int(n)})
prog['audio']['generated_clips'] = len(list(AUDIO.glob('*.mp3')))
prog['phase'] = 'audio-generation'; prog['updated'] = man['generatedAt']
p.write_text(json.dumps(prog, ensure_ascii=False, indent=1) + '\n')
print('ingested', ok, 'total files', prog['audio']['generated_clips'])
