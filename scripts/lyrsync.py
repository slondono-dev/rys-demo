"""Valida la letra contra el audio de cada canción y genera src/lyr.json.

El audio del catálogo es un fragmento de 30 s y Apple no dice desde qué segundo de la canción es.
Para resaltar la línea que suena hay que saberlo con certeza: transcribimos el fragmento (Whisper, local)
y buscamos sus frases de 3 palabras en la letra con tiempos de LRCLIB. Solo se guarda el desfase si varias
frases, de líneas distintas, coinciden en el mismo segundo. Si no, la canción queda sin seguimiento.

Uso:  npm run lyrics   (o python scripts/lyrsync.py; --force rehace todo)
Requiere: pip install faster-whisper
"""
import json, re, sys, subprocess, tempfile, unicodedata, urllib.parse, urllib.request, os
from statistics import median
from bisect import bisect_right
from difflib import SequenceMatcher
from faster_whisper import WhisperModel

OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'lyr.json')





def fold(s):
    s = unicodedata.normalize('NFD', s.lower())
    return re.sub(r'[^a-zñ0-9 ]', ' ', ''.join(c for c in s if unicodedata.category(c) != 'Mn')).split()


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'rys-demo lyrics sync'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def pcm(path):
    """Audio a 16 kHz mono float32 (lo que espera Whisper); decodificado aquí para no depender de la versión de PyAV."""
    import av, numpy as np
    with av.open(path) as c:
        rs = av.AudioResampler(format='flt', layout='mono', rate=16000)
        chunks = [f.to_ndarray().reshape(-1) for fr in c.decode(audio=0) for f in rs.resample(fr)]
        chunks += [f.to_ndarray().reshape(-1) for f in rs.resample(None)]
    return np.concatenate(chunks).astype(np.float32)


def lrclib(artist, title):
    q = urllib.parse.urlencode({'artist_name': artist, 'track_name': title})
    try:
        d = json.loads(get(f'https://lrclib.net/api/get?{q}'))
        if d.get('syncedLyrics'):
            return d
    except Exception:
        pass
    try:
        return next((d for d in json.loads(get(f'https://lrclib.net/api/search?{q}')) if d.get('syncedLyrics')), None)
    except Exception:
        return None


def lrc(text):
    out = []
    for l in text.splitlines():
        m = re.match(r'^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$', l.strip())
        if m:
            out.append((int(m[1]) * 60 + float(m[2]), m[3]))
    return out


def alike(a, b):
    # Whisper oye mal en canciones ("cegateo" por "te gateo"): parecido de letras, o una palabra contiene a la otra
    return a == b or (min(len(a), len(b)) >= 4 and (a in b or b in a)) or SequenceMatcher(None, a, b).ratio() >= 0.75


def offset(lines, words, dur=30):
    """lines: [(t, texto)] de LRCLIB; words: [(t, palabra)] oídas en el fragmento.
    Prueba cada desfase posible y cuenta cuántas palabras oídas están en la línea que sonaría en ese momento.
    Devuelve el desfase solo si la coincidencia es clara; si no, None (mejor sin seguimiento que una letra corrida)."""
    lw = [fold(t) for _, t in lines]
    ws = [(t, w) for t, w in words if len(w) >= 3]  # "y", "te", "no" coinciden en cualquier parte
    if len(ws) < 8:
        return None
    hit = [{i for i, l in enumerate(lw) if any(alike(w, x) for x in l)} for _, w in ws]
    starts = [t for t, _ in lines]
    line_at = lambda s: max(0, bisect_right(starts, s) - 1)
    last = starts[-1] + 5
    scores = []
    o = 0.0
    while o + dur <= last + 5:
        got = [k for k, (t, _) in enumerate(ws) if hit[k] & {line_at(t + o) - 1, line_at(t + o), line_at(t + o) + 1}]
        scores.append((len(got), o, got))
        o += 0.25
    best = max(scores)
    n, o, got = best
    lines_hit = {line_at(ws[k][0] + o) for k in got}
    if n / len(ws) < 0.45 or len(lines_hit) < 3:
        return None
    # afina: palabra a palabra dentro de su línea exacta
    fine = []
    for k in got:
        t, w = ws[k]
        i = line_at(t + o)
        for ii in (i - 1, i, i + 1):
            if 0 <= ii < len(lw) and lw[ii]:
                j = next((jj for jj, x in enumerate(lw[ii]) if alike(w, x)), None)
                if j is not None:
                    end = starts[ii + 1] if ii + 1 < len(starts) else starts[ii] + 4
                    fine.append(starts[ii] + (end - starts[ii]) * j / len(lw[ii]) - t)
                    break
    near = [f for f in fine if abs(f - o) <= 3]
    if len(near) < 5:
        return None
    o = float(round(median(near), 1))
    # comprobación final con el desfase afinado: lo oído debe estar en la línea que se resaltaría (o la anterior, que aún suena)
    ok = sum(1 for k, (t, _) in enumerate(ws) if hit[k] & {line_at(t + o), line_at(t + o) - 1})
    return o if ok / len(ws) >= 0.4 else None


def main():
    root = os.path.join(os.path.dirname(__file__), '..')
    jobs = json.loads(subprocess.check_output(['node', 'scripts/lyrjobs.mjs'], cwd=root, shell=os.name == 'nt'))
    res = json.load(open(OUT, encoding='utf8')) if os.path.exists(OUT) else {}
    model = WhisperModel('small', device='cpu', compute_type='int8')
    ok = 0
    for n, j in enumerate(jobs, 1):
        if j['key'] in res and '--force' not in sys.argv:
            continue
        d = lrclib(j['artist'], j['title'])
        r = None
        if d:
            lines = lrc(d['syncedLyrics'])
            with tempfile.NamedTemporaryFile(suffix='.m4a', delete=False) as f:
                f.write(get(j['url']))
            try:
                segs, _ = model.transcribe(pcm(f.name), language='es', word_timestamps=True, condition_on_previous_text=False, no_speech_threshold=None, log_prob_threshold=None, compression_ratio_threshold=None, temperature=0)
                words = [(w.start, x) for s in segs for w in s.words for x in fold(w.word)]
            finally:
                os.unlink(f.name)
            o = offset(lines, words)
            if o is not None:
                r = [d['id'], o]
        res[j['key']] = r  # None = sin seguimiento (validado que no se pudo confirmar)
        ok += r is not None
        print(f"{n}/{len(jobs)} {j['key']}: {r if r else 'sin seguimiento'}", flush=True)
        json.dump(res, open(OUT, 'w', encoding='utf8'), separators=(',', ':'))
    print('listo:', ok, 'con seguimiento')


if __name__ == '__main__':
    main()
