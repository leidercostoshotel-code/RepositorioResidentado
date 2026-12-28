#!/bin/bash
# Deja lista la voz (motor piper-tts y voz Piper es_MX "claude", licencia Apache 2.0). Solo descarga lo que falte.
set -e
D="${REDES_VOZ:-$HOME/.cache/redes-voz}"; M=vits-piper-es_MX-claude-high; mkdir -p "$D"; cd "$D"
[ -x venv/bin/python ] || python3 -m venv venv
venv/bin/python -c 'import piper' 2>/dev/null || venv/bin/pip -q install piper-tts
[ -f $M/tokens.txt ] || { curl -fsSL -m 100 -o v.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/$M.tar.bz2; tar xjf v.tar.bz2; rm v.tar.bz2; }
echo "$D"
