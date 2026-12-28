# Videos para redes

`node tools/redes/video.js guion.json salida.mp4` crea un video vertical 1080x1920 con texto animado y
música original, y su portada `salida-portada.jpg`. Con un tercer argumento (`1`) solo saca una vista por escena.

- `temas.json`: tema de cada día. `ejemplo.json`: guion completo de muestra.
- Escenas: `gancho`, `si` (con `paso` numerado o `lista`), `no` (lista de errores), `alerta` (lista + `pie`), `cierre`.
  Cada una lleva `seg`, `titulo` y, si hace falta, `texto`, `icono`; `*negrita*` resalta.
- Si algo no cabe en pantalla el programa avisa con `NO CABE` y termina con error: acorta el texto.
- Los datos médicos o legales se comprueban antes con fuentes oficiales y se citan en `fuentes_cortas`.
