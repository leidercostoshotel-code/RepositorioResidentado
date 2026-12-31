# Videos para redes

`node tools/redes/video.js guion.json salida.mp4` crea un video vertical 1080x1920 con una doctora animada que
habla (boca, gestos y caras siguen la voz), subtítulos palabra por palabra, efectos y música original. También saca
`salida-portada.jpg`. Con un tercer argumento (`1`) solo hace una vista por escena y el audio `salida.wav`.
La primera vez `prepara.sh` descarga la voz (Kokoro, licencia Apache 2.0, unos 350 MB).

Voz: Sulafat, de Google (Chirp 3 HD, español latino). `locutora` del guion la cambia: otra voz de mujer de Google (`Aoede`, `Kore`,
`Leda`…) o `kokoro`, la anterior; la que habla en pantalla es una doctora, así que no va una voz de hombre. La clave no está en el
repositorio: la agrega el entorno a los pedidos a `texttospeech.googleapis.com`. Si Google no responde, todo el video sale con
Kokoro y `voz.py` escribe `AVISO`. Kokoro se usa siempre para saber cuándo suena cada palabra (subtítulos y boca).

- `temas.json`: tema de cada día. Todos son de salud ocupacional: pensados para trabajadores, con ejemplos de su jornada. `ejemplo.json`: guion completo de muestra.
- Escenas: `quiz` (`opciones`, `correcta` desde 0; `voz` pregunta y `voz2` responde), `gancho`, `no` (lista de errores),
  `numero` (`numero`, `unidad`), `si`, `alerta` (lista + `pie`), `cierre`.
- Cada escena: `titulo`, `voz` (lo que dice; manda la duración) y, si hace falta, `texto`, `lista`, `vuelan` (hasta 4 emojis),
  `cara` (feliz, sorpresa, seria, preocupa), `pose` (senala, alto, duda, feliz, ambos, reposo), `zoom` (1 a 1.15).
- La voz debe sonar a conversación y salir de corrido: una o dos oraciones por escena, pocas comas (cada una es una pausa),
  preguntas, exclamaciones y expresiones peruanas que use una doctora (al toque, nomás, pues, un ratito), sin jerga pesada. Los números y siglas van
  `{106|ciento seis}`: se ve lo primero y se dice lo segundo.
- Para que enganche: pregunta, mito o error común en el primer segundo, una idea por escena, 25 a 40 segundos en total y un
  cierre que invite a etiquetar, comentar o guardar.
- Si algo no cabe en pantalla avisa con `NO CABE`: acorta el texto.
- Los datos médicos o legales se comprueban antes con fuentes oficiales y se citan en `fuentes_cortas`.
- El texto para publicar se entrega siempre en un bloque de código, completo y con sus hashtags, para copiarlo con un toque.
