# Lee textos (JSON por stdin) y escribe <salida>/0.wav, 1.wav... y tiempos.json con [palabra, inicio, fin] de cada uno.
# Uso: voz.py <carpeta_voz> <salida> <velocidad> [voz]. Cada texto se dice de corrido, con pronunciación latina (seseo).
# voz: una de Google («Sulafat» por defecto, español latino) o «kokoro». La clave de Google no va aquí: la agrega el entorno
# (secreto de red de texttospeech.googleapis.com). Google no dice cuándo suena cada palabra: Kokoro lee lo mismo, sus tiempos
# se conocen, y se pasan a la voz de Google comparando los dos audios (DTW). Si Google no responde, todo sale con Kokoro.
import base64, hashlib, io, json, os, re, sys, time, urllib.error, urllib.request, wave
import numpy as np, onnxruntime as ort, espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer.backend import EspeakBackend
d, out, vel = sys.argv[1] + '/kokoro-multi-lang-v1_0/', sys.argv[2], float(sys.argv[3])
S = ort.InferenceSession(d + 'model.onnx'); SR = 24000
tok = {}
for l in open(d + 'tokens.txt', encoding='utf-8'):
    a, b = l.rstrip('\n').rsplit(' ', 1); tok[a or ' '] = int(b)
V = np.fromfile(d + 'voices.bin', dtype=np.float32).reshape(-1, 510, 256)
E = .8 * V[28] + .2 * V[3]            # ef_dora (español) con un poco de af_heart, más cálida
B = EspeakBackend('es-419', preserve_punctuation=True, with_stress=True)
def fon(t):
    p = B.phonemize([t.replace('¡', '').replace('¿', '')], strip=True)[0]
    for a, b in (('tʃ', 'ʧ'), ('dʒ', 'ʤ'), ('jj', 'ʝ'), ('eɪ', 'ei'), ('aɪ', 'ai'), ('oɪ', 'oi')): p = p.replace(a, b)
    return ''.join(c for c in p if c in tok)
def google(t, nombre):                   # audio de Google a 24 kHz; cada texto se pide una sola vez
    q = json.dumps({'input': {'text': t}, 'voice': {'languageCode': 'es-US', 'name': 'es-US-Chirp3-HD-' + nombre},
                    'audioConfig': {'audioEncoding': 'LINEAR16', 'sampleRateHertz': SR, 'speakingRate': vel}}).encode()
    f = f'{sys.argv[1]}/google-{hashlib.sha1(q).hexdigest()}.wav'
    if not os.path.exists(f):
        for i in range(4):
            try:
                x = urllib.request.urlopen(urllib.request.Request('https://texttospeech.googleapis.com/v1/text:synthesize', q,
                    {'Content-Type': 'application/json', 'X-Goog-Api-Key': 'la-pone-el-entorno'}), timeout=40).read(); break
            except urllib.error.HTTPError as e:
                if e.code != 429 or i == 3: raise
                time.sleep(12)
        x = base64.b64decode(json.loads(x)['audioContent']); wave.open(io.BytesIO(x)).close(); open(f, 'wb').write(x)
    h = wave.open(f); return np.frombuffer(h.readframes(h.getnframes()), np.int16).astype(np.float32) / 32768
PASO = 240                               # 10 ms
def rasgos(a):                           # energía por bandas (mel), sin el nivel ni el color propio de cada voz
    a = np.append(a[0], a[1:] - .97 * a[:-1]); a = np.pad(a, 300); m = (len(a) - 600) // PASO + 1
    X = np.abs(np.fft.rfft(np.stack([a[i * PASO:i * PASO + 600] for i in range(m)]) * np.hanning(600), 1024)) ** 2
    pt = 700 * (10 ** (np.linspace(2595 * np.log10(1 + 80 / 700), 2595 * np.log10(1 + 7600 / 700), 28) / 2595) - 1) * 1024 / SR
    F = np.stack([np.interp(np.arange(513), pt[i:i + 3], [0, 1, 0], 0, 0) for i in range(26)])
    L = np.log(X @ F.T + 1e-5); C = L @ np.cos(np.pi * np.outer(np.arange(26) + .5, np.arange(1, 14)) / 26)
    e = L.mean(1, keepdims=True); C = np.hstack([C, 2 * e]); C = (C - C.mean(0)) / (C.std(0) + 1e-6)
    return np.hstack([C, 2 * np.gradient(C, axis=0)])
def alinea(a, b):                        # instantes de a → instantes de b
    X, Y = rasgos(a), rasgos(b); n, m = len(X), len(Y)
    D = np.sqrt(np.maximum(0, (X ** 2).sum(1)[:, None] + (Y ** 2).sum(1)[None] - 2 * X @ Y.T)); D[np.abs(np.arange(n)[:, None] / n - np.arange(m)[None] / m) > .22] = 1e6
    G = np.full((n + 1, m + 1), np.inf); G[0, 0] = 0; P = np.zeros((n, m), np.int8); D = D.tolist(); G = G.tolist()
    for i in range(n):
        g0, g1, d = G[i], G[i + 1], D[i]
        for j in range(m):
            x, y, z = g0[j], g0[j + 1] + .4, g1[j] + .4
            if x <= y and x <= z: g1[j + 1] = x + d[j]
            elif y <= z: g1[j + 1] = y + d[j]; P[i, j] = 1
            else: g1[j + 1] = z + d[j]; P[i, j] = 2
    i, j, s = n - 1, m - 1, {}
    while i >= 0 and j >= 0:
        s.setdefault(i, []).append(j); k = P[i, j]; i -= k != 2; j -= k != 1
    k = sorted(s); v = [np.mean(s[x]) for x in k]
    return lambda t: float(np.interp(t * SR / PASO, k, v)) * PASO / SR
voz = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] else 'Sulafat'
textos = json.load(sys.stdin)
if voz != 'kokoro':
    try:
        audios = [google(t, voz) for t in textos]
    except Exception as e:
        print(f'AVISO: Google no respondió ({e}); el video sale con la voz anterior (Kokoro).', file=sys.stderr); voz = 'kokoro'
tiempos = []
for n, t in enumerate(textos):
    p = fon(t); ids = [0] + [tok[c] for c in p] + [0]
    r = S.run(None, {'tokens': np.array([ids], np.int64), 'style': E[len(p)][None], 'speed': np.array([vel], np.float32)})
    a, dur = r[0].squeeze(), np.asarray(r[1]).squeeze().astype(float)
    assert len(dur) == len(ids), ('sin duraciones', dur.shape, len(ids))
    k = len(a) / SR / dur.sum(); c = np.concatenate([[0], np.cumsum(dur)]) * k     # inicio de cada fonema, en segundos
    g = [(m.start(), m.end()) for m in re.finditer(r'\S+', p)]
    w = [x for x in t.split() if re.search(r'\w', x)]
    u = np.where(np.abs(a) > .012)[0]; ini, fin = max(0, u[0] / SR - .03), min(len(a) / SR, u[-1] / SR + .06)
    T = [[float(c[i + 1]), float(c[j + 1])] for i, j in g]
    if len(T) != len(w):                 # espeak juntó o separó palabras: reparte por longitud
        L = np.cumsum([0] + [len(x) + 2 for x in w]) / sum(len(x) + 2 for x in w); T = [[ini + L[i] * (fin - ini), ini + L[i + 1] * (fin - ini)] for i in range(len(w))]
        print('aviso: tiempos aproximados en', t[:50], file=sys.stderr)
    if voz != 'kokoro':
        g = audios[n]; u = np.where(np.abs(g) > .012 * np.abs(g).max() * 2)[0]; g = g[max(0, u[0] - 700):u[-1] + 1500]
        f = alinea(a[int(ini * SR):int(fin * SR)], g); T = [[f(max(0, i - ini)), f(j - ini)] for i, j in T]
        T = [[i, max(j, i + .05)] for i, j in T]; a, ini, fin = g.copy(), 0, len(g) / SR
    tiempos.append([[x, round(max(0, i - ini), 3), round(j - ini, 3)] for x, (i, j) in zip(w, T)])
    a = a[int(ini * SR):int(fin * SR)]; f = min(200, len(a)); a[:f] *= np.linspace(0, 1, f)
    h = wave.open(f'{out}/{n}.wav', 'wb'); h.setnchannels(1); h.setsampwidth(2); h.setframerate(SR)
    h.writeframes((a / np.abs(a).max() * 30000).astype(np.int16).tobytes()); h.close()
json.dump(tiempos, open(out + '/tiempos.json', 'w'), ensure_ascii=False)
