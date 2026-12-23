# Nerí · Biblia de estudio

PWA para leer la Biblia en una sola hoja y estudiar cada versículo sin salir de ella:
original hebreo o griego palabra por palabra (con audio, piezas, raíces y dónde más aparece),
otras traducciones, referencias cruzadas, estudios guiados, herramientas para razonar con botones, preguntas a la IA con varios puntos de vista y notas propias. Gratis, sin cuenta, sin publicidad.

> **Nerí** es «mi lámpara» en hebreo (Salmo 18:28, Strong H5216). Lo escogió Jerónimo el 22-dic-2026; antes se llamó «Una». El nombre sale de `app/js/nombre.js`, `app/index.html` (títulos y vista previa), `app/manifest.webmanifest` y `herramientas/vista-previa.html`. La carpeta, el enlace, las llaves `una:*` del aparato y las cachés `una-*` NO se renombran: ahí viven las notas de la gente.

## Dónde está cada cosa

| Carpeta / archivo | Qué es |
|---|---|
| `app/` | La app completa (HTML, CSS y JS sin compilar). Es lo que se publica. |
| `app/js/app.js` | Toda la pantalla: hoja, panel de estudio, notas, ajustes. |
| `app/js/plan.js` | Pantalla «Hoy»: plan guiado, cada día en 4 pasos (Lee, Mira, Piensa, Llévate un versículo). |
| `app/js/compartir.js` | Compartir un versículo como imagen o como texto con enlace. |
| `app/js/aparato.js` | Instalar en el celular y guardar los 66 libros para leer sin internet. |
| `app/js/nombre.js` | Nombre y enlace público de la app. |
| `app/fuentes/`, `app/css/letras.css` | Letras e íconos propios. Los arma `herramientas/armar-letras.py` (correrlo al usar un ícono nuevo). |
| `app/vista-previa.jpg` | Foto del enlace en WhatsApp. La arma `herramientas/armar-vista-previa.py` desde `vista-previa.html`. |
| `planes/planes.json` | Los 6 planes (56 días). Se editan aquí y se pasan a la app con `node herramientas/armar-planes.mjs`, que comprueba cada cita. |
| `app/js/marcador.js` | Marcador fijo, capítulos leídos y la pantalla «Dónde voy». Se guarda solo en el aparato. |
| `app/js/devocional.js` | Devocional de hoy en 3 pasos (Lee, Mira, Ora). El video es de YouTube y solo carga al tocarlo. |
| `devocionales/devocionales.json` | Los 31 devocionales. Se editan aquí y se pasan a la app con `node herramientas/armar-devocionales.mjs`; con `--videos` revisa además que cada video siga en YouTube. |
| `app/js/animo.js`, `devocionales/animo.json` | «¿Cómo estás hoy?»: 10 estados, 3 pasajes cada uno y una oración. No guarda lo que la persona escoge. |
| `app/js/recordatorio.js` | Recordatorio diario en el calendario de la persona (Google Calendar o archivo .ics). |
| `app/js/buscador.js` | Entiende lo que se escribe: cita, historia, tema, palabra mal escrita. Sin pantalla. Prueba: `herramientas/buscador.test.mjs`. |
| `app/js/buscar.js` | La pantalla de Buscar. Lo buscado no se guarda. |
| `buscar/lugares.txt` | Historias y temas del buscador. Se revisan y pasan a `app/data/lugares.json` con `herramientas/armar-lugares.mjs`. |
| `app/js/respaldo.js` | Copia en un archivo y recuperarla sumando. Al crear una clave nueva de datos de la persona, agregarla a `CLAVES` y a `juntar`. Prueba: `herramientas/respaldo.test.mjs`. |
| `app/js/razonar.js` | Sección Razonar: preguntas con botones, choques entre textos, un hecho en varios evangelios, hilo del argumento. |
| `app/js/pasaje.js` | «Estudia un pasaje tú»: 7 pasos sobre los versículos que uno escoja. |
| `app/js/hilo.js` | Encuentra en el original las palabras que unen ideas (porque, por tanto, para que, si, pero). |
| `app/js/comparar.js` | Marca en qué palabras cambia una traducción frente a otra. No toca el texto. |
| `app/js/voz.js` | Audio: lee con las voces que trae el aparato (hebrea, griega o en español). |
| `app/js/ia.js` | Proveedor de la IA: dentro de Claude usa la página; en el enlace propio, el servidor de `api/`. |
| `app/js/reglas-ia.js` | Reglas de la IA (siempre varias lecturas, nunca una sola). Las usan la app y el servidor. |
| `api/edge-functions/ia.js` | Servidor de la IA (Netlify, ruta /api/ia): Gemini Flash-Lite gratis y, si se agota, tarda más de 20 s o falla, Groq gratis. La cabecera x-fallos dice por qué falló cada uno. Llaves en las variables del sitio, nunca en el código. |
| `.github/workflows/publicar.yml` | Corre las pruebas y, si pasan, publica `app/` en GitHub Pages. |
| `app/data/` | Los textos, generados por el script. No se editan a mano. |
| `herramientas/armar-datos.mjs` | Descarga las fuentes abiertas y arma `app/data/`. |
| `herramientas/numeracion.mjs` | Lleva la RV1909 y el Códice de Leningrado a la numeración común. |
| `herramientas/tabla-versiculos.mjs` | Casa el latín y el griego con la numeración de la app (tabla de Copenhagen Alliance, CC BY-SA 4.0, más los capítulos que traen otro orden). |
| `herramientas/revisar-libro.mjs` | Revisa la traducción al español de un libro fuera del canon contra su inglés. |
| `herramientas/traer-antiguas.mjs`, `traer-libros.mjs`, `armar-partes.mjs` | Traen las versiones antiguas, los libros fuera del canon y las piezas y raíces a `fuentes/extra/`. |
| `herramientas/revisar-estudio.mjs` | Valida un estudio contra los textos. `--ver JHN.3.3` y `--strong G0509` sirven para consultar. |
| `estudios/` | Estudios guiados (un JSON por estudio) y `_hitos.json` (marcas dentro de la hoja). `borrador/` no se publica. |
| `razonar/` | Contenido de Razonar: `caminos/`, `choques.json`, `paralelos.json`. Formato en `razonar/LEEME.md`. |
| `herramientas/revisar-razonar.mjs` | Valida ese contenido contra los textos. |
| `fuentes/` | Descargas crudas (no va a git). |
| `CUENTAS.md` | Servicios y cuentas que usa el proyecto (sin claves). |
| `REGISTRO.md` | Lo hecho, por fecha, y lo que sigue. |

## Rutina

1. Probar en el PC: servidor `biblia-una` (puerto 4610) → http://localhost:4610
2. Si cambian las fuentes o las traducciones: `node herramientas/armar-datos.mjs`
3. Pruebas: `node herramientas/numeracion.test.mjs`, `pronunciacion-hebreo.test.mjs`, `pronunciacion-griego.test.mjs`, `armar-partes.test.mjs`, `stendal.test.mjs`, `razonar.test.mjs`, `respaldo.test.mjs`, `buscador.test.mjs`, `node herramientas/armar-lugares.mjs --probar`, `node herramientas/armar-planes.mjs --probar` y `node herramientas/armar-devocionales.mjs --probar`.
4. Al publicar cambios: subir `VERSION` en `app/sw.js` para que los teléfonos reciban lo nuevo.
5. Publicar: correr en el PC las pruebas que usan `fuentes/` (`armar-partes.test.mjs`, `stendal.test.mjs`), hacer commit y `git push`. GitHub corre las demás pruebas y, si pasan, publica en https://jeronimoouribe.github.io/biblia-una/ (1 a 3 minutos).
6. Si cambia el servidor de la IA (`api/` o `app/js/reglas-ia.js`): `node herramientas/ia-servidor.test.mjs` y luego `netlify deploy --prod --site una-biblia-ia --dir api/public`. Cada publicación ahí gasta 15 de los 300 créditos gratis del mes.
5. Anotar en `REGISTRO.md`.

## Cómo se agrega una capa nueva (la app se construye «cosa sobre cosa»)

Cada cosa nueva es un archivo por libro en `app/data/<capa>/<LIBRO>.json` más una pestaña en el
panel de estudio (`tab...` en `app.js`) y, si aplica, un interruptor en «Capas». Nada más cambia.

## Formato de los datos

- `indice.json`: libros, versiones y fuentes.
- `v/<versión>/<LIBRO>.json`: capítulos → versículos (texto). Solo rv1909, blm y bes.
- `v/otros/<LIBRO>.json`: las demás traducciones juntas, `{versión: capítulos}` (se juntaron cuando la app vivía en Claude, que admite 512 archivos; el enlace público no tiene ese tope).
- `v/antiguas/<LIBRO>.json`: igual, con las traducciones antiguas (`fuentes/extra/versiones.json`).
- `conc/<H0…G5>.json`: concordancia. Strong → `{r: posiciones (diferencias), k: índice de traducción, t: [traducción, veces]}`.
- `estudios.json`: estudios y marcas. Una marca lleva a un estudio (`pactos`), a una pregunta (`camino:obras`) o a un choque (`choque:judas`).
- `razonar.json`: caminos, choques y paralelos.
- `orig/<LIBRO>.json`: capítulos → versículos → palabras `[original, pronunciación en español, Strong, glosa en español, gramática, glosa en inglés, piezas?]`.
- `ref/<n>.json`: por grupos de libros, `{LIBRO: {"capítulo:versículo": hasta 8 referencias, ordenadas por votos}}`. `indice.json` → `refs` dice en qué archivo va cada libro.
- `lex/H.json`, `lex/G.json`: Strong → `[lema, pronunciación en español, definición en español, {de, tipo, hijos, duda}?]`.

## Fuentes y licencias

- Textos (RV 1909, Biblia Libre para el Mundo, Biblia en Español Sencillo, KJV, BSB, Códice de Leningrado, Textus Receptus): dominio público, vía bible.helloao.org / eBible.org.
- Libros fuera del canon de 66: Biblia Libre para el Mundo, World English Bible, Septuaginta de Brenton y Vulgata Clementina, dominio público, vía bible.helloao.org.
- Sagradas Escrituras, ed. Stendal (1996): © Russell Martin Stendal, uso libre si no se altera. Prueba: `herramientas/stendal.test.mjs`. No tocar su texto.
- Libros fuera de toda Biblia usual: fichas, fuentes y notas en `fuentes/extra/libros.json`. Inglés de dominio público (Charles, Gray, Lightfoot); griego de Open Apostolic Fathers, CC BY-SA 4.0 (pide crédito y compartir igual). Español: traducción propia con IA, sin revisión experta.
- Pronunciación en español: reglas propias (`herramientas/pronunciacion-*.mjs`), con pruebas `node herramientas/pronunciacion-hebreo.test.mjs` y `...griego.test.mjs`.
- Interlineal: Berean Standard Bible Interlinear, dominio público.
- Versiones antiguas (Scío 1797, RV 1858, RV 1865, Torres Amat 1884, Young 1898, Peshitta, Etheridge, Murdock): dominio público o CC0; fuente de cada una en `fuentes/extra/versiones.json`.
- Piezas hebreas: Open Scriptures Hebrew Bible, CC BY 4.0. Raíces: Strong (1890), dominio público.
- Referencias cruzadas: OpenBible.info, CC BY 4.0 (atribución obligatoria; está en Letra → Fuentes).
- Significados en español: Lexicon Omnium Gentium (Zenodo), CC BY 4.0. Traducción automática: la app lo avisa.

No se usan RV1960, NVI, NTV ni LBLA: tienen derechos de autor y no se pueden redistribuir sin licencia.

Biblia del Oso (1569): no hay transcripción del texto exacto con licencia abierta; la digital de Sociedades Bíblicas Unidas tiene
derechos. En su lugar va la edición de Stendal, basada en ella, que se puede usar sin alterarla.

## Límites conocidos (v1)

- Los significados por palabra en español son traducción automática; un diccionario revisado está pendiente.
- Torres Amat en Tobías, Judit y Eclesiástico sigue la numeración latina.
- El siríaco (Peshitta) viene sin vocales: no se puede escribir como suena y solo sale con las letras originales.
- El audio depende de las voces de cada aparato; sin voz hebrea o griega lo lee la voz en español.
- El hilo del argumento se deduce de la palabra del original y de cómo la tradujo el interlineal inglés. Solo marca las palabras que unen ideas; donde el texto une sin palabra, no dice nada. No sale en los libros que no traen original.
- Las notas, los estudios propios y las conclusiones se guardan solo en el aparato (sin cuentas). Para pasarlas a otro: «Mis notas» → «Guardar o recuperar una copia».
- La IA del enlace propio usa los planes gratis de Gemini y Groq: si los dos agotan su cupo del día, avisa que esperes.
