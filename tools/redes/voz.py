# Lee frases (JSON por stdin: ["...", ...]) y escribe <salida>/0.wav, 1.wav... Uso: voz.py <carpeta_voz> <salida> <velocidad>
import json, sys, os, wave, array, glob
from piper import PiperVoice, SynthesisConfig
d, out, vel = sys.argv[1], sys.argv[2], float(sys.argv[3])
v = PiperVoice.load(glob.glob(d + '/vits-piper-*/*.onnx')[0])
c = SynthesisConfig(length_scale=1 / vel, noise_scale=.75, noise_w_scale=.9)   # algo más de variación: suena más viva
for i, f in enumerate(json.load(sys.stdin)):
    s = array.array('h'); sr = 22050
    for t in v.synthesize(f, c): s.frombytes(t.audio_int16_bytes); sr = t.sample_rate
    u = 400; ini = next((k for k, x in enumerate(s) if abs(x) > u), 0); fin = len(s) - next((k for k, x in enumerate(reversed(s)) if abs(x) > u), 0)
    s = s[max(0, ini - 400):fin + 900]; p = max(1, max(abs(x) for x in s))
    w = wave.open(f'{out}/{i}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes(array.array('h', [int(x / p * 30000) for x in s]).tobytes()); w.close()
