#!/bin/bash
# Deja lista la voz (Kokoro 82M multilingüe, licencia Apache 2.0). Solo descarga lo que falte (350 MB la primera vez).
set -e
D="${REDES_VOZ:-$HOME/.cache/redes-voz}"; M=kokoro-multi-lang-v1_0; mkdir -p "$D"; cd "$D"
[ -x venv/bin/python ] || python3 -m venv venv
venv/bin/python -c 'import onnxruntime, espeakng_loader, phonemizer' 2>/dev/null || venv/bin/pip -q install onnxruntime numpy espeakng-loader phonemizer-fork >&2
[ -f $M/voices.bin ] || { curl -fsSL -m 300 --retry 2 -o v.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/$M.tar.bz2; tar xjf v.tar.bz2; rm v.tar.bz2; }
echo "$D"
