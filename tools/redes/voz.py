# Lee textos (JSON por stdin) y escribe <salida>/0.wav, 1.wav... y tiempos.json con [palabra, inicio, fin] de cada uno.
# Uso: voz.py <carpeta_voz> <salida> <velocidad>. Cada texto se dice de corrido, con pronunciación latina (seseo).
import json, sys, wave, re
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
tiempos = []
for n, t in enumerate(json.load(sys.stdin)):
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
    tiempos.append([[x, round(max(0, i - ini), 3), round(j - ini, 3)] for x, (i, j) in zip(w, T)])
    a = a[int(ini * SR):int(fin * SR)]; f = min(200, len(a)); a[:f] *= np.linspace(0, 1, f)
    h = wave.open(f'{out}/{n}.wav', 'wb'); h.setnchannels(1); h.setsampwidth(2); h.setframerate(SR)
    h.writeframes((a / np.abs(a).max() * 30000).astype(np.int16).tobytes()); h.close()
json.dump(tiempos, open(out + '/tiempos.json', 'w'), ensure_ascii=False)
