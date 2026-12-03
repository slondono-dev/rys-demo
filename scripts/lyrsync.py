"""Valida la letra contra el audio de cada canción y genera src/lyr.json.

El audio del catálogo es un fragmento de 30 s y Apple no dice desde qué segundo de la canción es.
Para resaltar la línea que suena hay que saberlo con certeza: transcribimos el fragmento (Whisper, local)
y lo comparamos con la letra de LRCLIB de dos formas:
  1. desfase: si la letra trae tiempos, buscamos el segundo de la canción donde lo oído cae en sus líneas;
  2. alineación: palabra por palabra contra el texto, sacando en qué segundo del fragmento empieza cada línea
     (sirve aunque la letra no traiga tiempos o sean de otra versión de la canción).
Solo se guarda si lo oído coincide con claridad en varias líneas; si no, la canción queda sin seguimiento.

Uso:  npm run lyrics   (python scripts/lyrsync.py [--retry] [--force] [--model medium])
      --retry vuelve a intentar las que quedaron sin seguimiento; --force rehace todo.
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
    """Letras candidatas para la canción: la exacta y, si no, las de la búsqueda (con y sin tiempos)."""
    out, ft, fa = [], ' '.join(fold(title)), fold(artist)[:1]
    q = urllib.parse.urlencode({'artist_name': artist, 'track_name': title})
    for url in (f'https://lrclib.net/api/get?{q}', f'https://lrclib.net/api/search?{q}',
                'https://lrclib.net/api/search?' + urllib.parse.urlencode({'q': f'{artist} {title}'})):
        try:
            d = json.loads(get(url))
        except Exception:
            continue
        for x in (d if isinstance(d, list) else [d]):
            t = ' '.join(fold(x.get('trackName') or ''))
            same = t and (ft in t or t in ft) and (not fa or fa[0] in fold(x.get('artistName') or ''))
            if same and (x.get('syncedLyrics') or x.get('plainLyrics')) and all(x['id'] != y['id'] for y in out):
                out.append(x)
    return sorted(out, key=lambda x: not x.get('syncedLyrics'))[:4]


def text_lines(d):
    """Las líneas de texto tal como las arma la app (src/main.js hace lo mismo)."""
    plain = d.get('plainLyrics') or '\n'.join(t for _, t in lrc(d.get('syncedLyrics')))
    return [l.strip() for l in plain.split('\n') if l.strip()]


def lrc(text):
    out = []
    for l in (text or '').splitlines():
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


def align(lines, words):
    """Alineación local (Smith-Waterman) de lo oído contra el texto. Devuelve [[segundo del fragmento, línea]] o None."""
    lw = [(w, i) for i, l in enumerate(lines) for w in fold(l)]
    T = words
    if len(T) < 8 or not lw:
        return None
    memo = {}
    def sc(a, b):
        if (a, b) not in memo:
            memo[a, b] = (2 if a == b or (len(a) >= 3 and alike(a, b)) else -1)
        return memo[a, b]
    H = [[0] * (len(lw) + 1) for _ in range(len(T) + 1)]
    best = (0, 0, 0)
    for i in range(1, len(T) + 1):
        for j in range(1, len(lw) + 1):
            v = max(0, H[i - 1][j - 1] + sc(T[i - 1][1], lw[j - 1][0]), H[i - 1][j] - 1, H[i][j - 1] - 1)
            H[i][j] = v
            if v > best[0]:
                best = (v, i, j)
    _, i, j = best
    pairs = []
    while i > 0 and j > 0 and H[i][j] > 0:
        if H[i][j] == H[i - 1][j - 1] + sc(T[i - 1][1], lw[j - 1][0]) and sc(T[i - 1][1], lw[j - 1][0]) > 0:
            pairs.append((i - 1, j - 1)); i -= 1; j -= 1
        elif H[i][j] == H[i - 1][j] - 1:
            i -= 1
        else:
            j -= 1
    pairs.reverse()
    if not pairs:
        return None
    lo, hi = T[pairs[0][0]][0], T[pairs[-1][0]][0]
    span = [w for t, w in T if lo <= t <= hi and len(w) >= 3]
    long_hits = [p for p in pairs if len(T[p[0]][1]) >= 3]
    first = {}
    for k, m in pairs:
        first.setdefault(lw[m][1], T[k][0])
    marks, last = [], -1.0
    for line in sorted(first):
        t = max(0.0, first[line] - 0.2)
        if t > last:
            marks.append([round(t, 1), line]); last = t
    # pasa solo si casi todo lo cantado en ese tramo está en la letra y cubre varias líneas
    if len(long_hits) < 8 or len(long_hits) / max(1, len(span)) < 0.6 or len(marks) < 3:
        return None
    return marks


def main():
    root = os.path.join(os.path.dirname(__file__), '..')
    jobs = json.loads(subprocess.check_output(['node', 'scripts/lyrjobs.mjs'], cwd=root, shell=os.name == 'nt'))
    res = json.load(open(OUT, encoding='utf8')) if os.path.exists(OUT) else {}
    size = sys.argv[sys.argv.index('--model') + 1] if '--model' in sys.argv else 'small'
    model = WhisperModel(size, device='cpu', compute_type='int8')
    ok = 0
    for n, j in enumerate(jobs, 1):
        done = j['key'] in res and (res[j['key']] is not None or '--retry' not in sys.argv)
        if done and '--force' not in sys.argv:
            ok += res[j['key']] is not None
            continue
        recs = lrclib(j['artist'], j['title'])
        r = None
        if recs:
            with tempfile.NamedTemporaryFile(suffix='.m4a', delete=False) as f:
                f.write(get(j['url']))
            try:
                segs, _ = model.transcribe(pcm(f.name), language='es', word_timestamps=True, condition_on_previous_text=False, no_speech_threshold=None, log_prob_threshold=None, compression_ratio_threshold=None, temperature=0)
                words = [(w.start, x) for s in segs for w in s.words for x in fold(w.word)]
            finally:
                os.unlink(f.name)
            for d in recs:
                o = offset(lrc(d['syncedLyrics']), words) if d.get('syncedLyrics') else None
                if o is not None:
                    r = [d['id'], o]; break
                m = align(text_lines(d), words)
                if m:
                    r = [d['id'], None, m]; break
        res[j['key']] = r  # None = sin seguimiento (no se pudo confirmar contra el audio)
        ok += r is not None
        print(f"{n}/{len(jobs)} {j['key']}: {'desfase' if r and r[1] is not None else 'alineada' if r else 'sin seguimiento'}", flush=True)
        json.dump(res, open(OUT, 'w', encoding='utf8'), separators=(',', ':'))
    print('listo:', ok, 'con seguimiento de', len(jobs))


if __name__ == '__main__':
    main()
