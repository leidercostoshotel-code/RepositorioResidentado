#!/usr/bin/env python3
"""
Pone en index.html la version (huella del contenido) de cada archivo que carga:
css/estilos.css, js/ui.js, js/banco.js y js/app.js. Correr despues de cualquier cambio:

    python3 tools/version.py

Asi el navegador y el service worker guardan cada archivo en cache para siempre y solo
descargan de nuevo el que cambio (cambia su ?v=).
"""
import hashlib, io, re, pathlib
RAIZ = pathlib.Path(__file__).resolve().parent.parent
INDEX = RAIZ / "index.html"
html = io.open(INDEX, encoding="utf-8").read()
def con_version(m):
    ruta = m.group(1)
    h = hashlib.sha1((RAIZ / ruta).read_bytes()).hexdigest()[:10]
    return f'{ruta}?v={h}'
nuevo = re.sub(r'((?:css|js)/[\w.-]+\.(?:css|js))\?v=\w+', con_version, html)
io.open(INDEX, "w", encoding="utf-8").write(nuevo)
for r in re.findall(r'(?:css|js)/[\w.-]+\?v=\w+', nuevo): print(r)
