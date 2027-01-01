# Videos para redes

**El estilo que se usa siempre es la historia dibujada** (`historia.js`), pedida por la usuaria con un video de muestra. `video.js`, la
presentadora con listas, queda solo de respaldo.

## Historia dibujada

`node tools/redes/historia.js guion.js salida.mp4` crea el video y `salida-portada.jpg`. Con un tercer argumento (`1`) saca solo
`salida-hoja.jpg`, con todos los planos, y `salida.wav`: mírala siempre antes de generar. `ejemplo-historia.js` es un guion completo.

- **Ritmo:** de 16 a 24 planos de 1 a 4 segundos, 45 a 60 segundos en total. Cada plano dibuja justo lo que se dice en ese momento.
- **Cómo se cuenta:** gancho con algo que le pasa a la gente, una comparación de la vida diaria (un nervio en una combi llena), las
  partes del cuerpo y los objetos como personajes con cara y opinión, un giro ("la compu sola no es la culpable"), qué hacer, cuándo ir
  al médico y un cierre que remata el chiste. Nada de listas ni de presentadora: la doctora sale a lo más en un plano.
- **Guion:** `bloques` (cada uno se dice de corrido) con `planos`: `dice`, `dibujo(u, d, w)` y, si hace falta, `nota` (aclaración
  chica y honesta: "esquema simplificado"), `sonidos` (`pop`, `ding`, `caida`, `golpe`, `zumbido`, con su segundo) y `firma: 1` en el
  último. `u` son los segundos del plano, `d` su duración y `w[i]` cuándo suena su palabra i. El dibujo corre en el navegador: usa
  solo `L` y sus parámetros.
- **Texto:** `*palabra*` va en negrita; `{106|ciento seis}` muestra lo primero y dice lo segundo.
- **`dibujos.js` (`L`):** `fondo` (cuarto, oficina, taller, teatro, consultorio, playa, tunel, calle), `persona` (pelo, ropa, casco, gorra,
  chaleco, mandil, delantal, brazos por ángulos), `mano`, `cara`, `vivo` (cualquier silueta con cara, brazos y piernas), `nervio`,
  `tendon`, `reloj`, `laptop`, `taza`, `almohada`, `corazon`, `celular`, `puma`, `lechuza`, `recibo`, `sirena`, `globo`, `ficha` (dato con su fuente) y formas sueltas con volumen (`forma`, `caja`,
  `elipse`, `tubo`). Cada tema pide objetos y escenarios nuevos: dibújalos en el guion y, si sirven para otros, agrégalos aquí.
- Subtítulos arriba; lo importante entre y=480 y y=1550, porque abajo tapan los botones de la red. Personajes propios: no copiar los de
  otros videos. Cuida que ninguna silueta se preste a doble sentido.

## Presentadora (respaldo)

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
