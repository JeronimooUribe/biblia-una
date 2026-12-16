# Razonar

Contenido de la sección «Razonar» de la app. La app no toma partido: muestra a dónde lleva cada respuesta y qué textos le quedan por explicar.

- `caminos/<id>.json`: preguntas con botones. Cada respuesta tiene una consecuencia («si es así, entonces…») y lleva a otra pregunta o a una llegada.
- `choques.json`: dos textos que parecen decir lo contrario.
- `paralelos.json`: el mismo hecho contado por varios evangelios.

Se revisa con `node herramientas/revisar-razonar.mjs` (con un archivo, revisa solo ese) y se arma con `node herramientas/armar-datos.mjs`.

## Camino

```json
{ "id": "ejemplo", "t": "pregunta", "d": "qué está en juego, una o dos frases", "inicio": "a",
  "nodos": { "a": { "x": "contexto corto", "p": [{ "r": "ROM.3.28", "v": ["rv1909"], "f": "frase exacta, opcional", "w": ["G4102"] }],
    "q": "una sola pregunta", "op": [{ "b": "respuesta en el botón", "s": "Si es así, entonces… (consecuencia lógica)", "va": "b" }] } },
  "llegadas": { "L1": { "t": "nombre corto de la postura", "a": "quién la sostiene", "x": "lo que se acaba de aceptar, paso a paso",
    "f": "en qué textos se apoya", "c": "lo que otros le objetan",
    "pend": [{ "r": "JAS.2.24", "v": ["rv1909"], "x": "por qué este texto le aprieta", "c": "cómo lo explican quienes piensan así" }] } } }
```

## Choque

```json
{ "id": "judas", "t": "¿Cómo murió Judas?", "d": "una frase", "p": [pasajes], "choca": "en qué chocan exactamente",
  "prueba": [{ "q": "¿Hablan del mismo hecho?", "r": "si | no | nose", "x": "lo que el texto deja decir" }],
  "salidas": [{ "q": "nombre de la explicación", "a": "quién la da", "x": "cómo explica", "c": "su punto débil" }], "pregunta": "cierre" }
```

Las tres preguntas de la prueba siempre son: si hablan de lo mismo, si hablan del mismo momento, si usan las palabras en el mismo sentido.

## Pregunta que sale al leer

`preguntas/<tanda>.json` es una lista. Cada pregunta nace de UN versículo (`r`), que queda marcado en la hoja de lectura. El modelo es `preguntas/pasion.json` («¿Por qué Caifás se rasgó las vestiduras…?»).

```json
{ "id": "caifas-vestiduras", "t": "la pregunta, con ?", "e": "grupo", "r": "MAT.26.65",
  "d": "qué se ve en el texto que hace preguntarse esto", "p": [pasajes donde nace, incluye r],
  "pistas": [{ "x": "qué notar en otro texto (dato comprobable)", "p": [1 o 2 pasajes] }],
  "no": "lo que el texto NO dice y se suele dar por hecho (opcional)",
  "salidas": [{ "q": "una respuesta", "a": "quién la da", "x": "cómo razona", "c": "su punto débil" }],
  "pregunta": "pregunta de cierre sobre el método, no sobre la respuesta" }
```

Grupos (`e`): Génesis a Deuteronomio · Historia de Israel · Poesía y profetas · Evangelios · Juicio y cruz · Hechos y cartas.

En la app se recorre en 4 pasos: leer el texto, ver las pistas una por una, ver las respuestas que se dan, y dar la tuya.

## Paralelo

```json
{ "id": "bautismo", "t": "El bautismo de Jesús", "e": "Comienzo", "p": ["MAT.3.13-17", "MRK.1.9-11", "LUK.3.21-22", "JHN.1.29-34"], "n": "dato comprobable, opcional" }
```
