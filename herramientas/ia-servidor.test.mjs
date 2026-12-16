// Prueba el servidor de la IA (api/edge-functions/ia.js) sin red: los proveedores se simulan.
// Uso: node herramientas/ia-servidor.test.mjs
import ia, { ORIGENES, MODELO_GEMINI } from '../api/edge-functions/ia.js';

let bien = 0, mal = 0;
const ok = (c, m) => { if (c) bien++; else { mal++; console.log('  mal', m); } };
globalThis.Netlify = { env: { get: (n) => ({ GEMINI_API_KEY: 'g-prueba', GROQ_API_KEY: 'q-prueba', IA_ESPERA_MS: '80' })[n] } };
const ORIGEN = ORIGENES[0];
const pedir = (cuerpo, { origen = ORIGEN, metodo = 'POST' } = {}) => ia(new Request('https://x/api/ia', { method: metodo, headers: { origin: origen, 'content-type': 'application/json' }, body: metodo === 'POST' ? (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)) : undefined }));
const sse = (eventos) => new Response(new ReadableStream({ start(c) { const e = new TextEncoder(); for (const x of eventos) c.enqueue(e.encode(x)); c.close(); } }), { headers: { 'content-type': 'text/event-stream' } });
const gem = (t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`;
const grq = (t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`;
let llamadas = [];
const simular = (fn) => { llamadas = []; globalThis.fetch = async (url, op) => { llamadas.push({ url: String(url), cuerpo: JSON.parse(op.body), cab: op.headers }); return fn(String(url)); }; };
const BUENO = { pregunta: '¿Qué significa shalom?', contexto: 'Jueces 6:24 …' };

// 1. Gemini responde: el texto llega entero, sin los pensamientos, y con las reglas puestas.
simular(() => sse([gem('Lo que '), gem('dice '), `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'pensando', thought: true }] } }] })}\n\n`, gem('el texto.')]));
let r = await pedir(BUENO);
ok(r.status === 200, 'gemini da 200');
ok(await r.text() === 'Lo que dice el texto.', 'texto de gemini sin pensamientos');
ok(r.headers.get('access-control-allow-origin') === ORIGEN, 'cors para el origen');
ok(r.headers.get('x-proveedor') === 'gemini', 'proveedor gemini');
ok(llamadas.length === 1 && llamadas[0].url.includes(`${MODELO_GEMINI}:streamGenerateContent`), 'llama a gemini');
ok(llamadas[0].cuerpo.systemInstruction.parts[0].text.includes('Nunca das una sola interpretación'), 'las reglas van como instrucción de sistema');
ok(llamadas[0].cuerpo.contents[0].parts[0].text.includes('¿Qué significa shalom?'), 'la pregunta va al modelo');
ok(llamadas[0].cab['x-goog-api-key'] === 'g-prueba', 'la llave sale de la variable de entorno');

// 2. Eventos partidos a mitad de línea se juntan bien.
simular(() => { const a = gem('Hola mundo'); return sse([a.slice(0, 20), a.slice(20)]); });
ok(await (await pedir(BUENO)).text() === 'Hola mundo', 'evento partido en dos pedazos');

// 3. Gemini sin cupo (429): pasa a Groq.
simular((u) => (u.includes('googleapis') ? new Response('{}', { status: 429 }) : sse([grq('Desde '), grq('Groq'), 'data: [DONE]\n\n'])));
r = await pedir(BUENO);
ok(r.status === 200 && (await r.text()) === 'Desde Groq', 'respaldo con groq');
ok(r.headers.get('x-proveedor') === 'groq' && llamadas.length === 2, 'probó los dos');
ok(r.headers.get('x-fallos') === 'gemini:429', 'dice por qué falló gemini');

// 3b. Gemini no empieza a responder a tiempo: se corta y pasa a Groq.
globalThis.fetch = async (url, op) => (String(url).includes('googleapis')
  ? new Promise((_, no) => op.signal.addEventListener('abort', () => no(new DOMException('corte', 'AbortError'))))
  : sse([grq('Rápido')]));
r = await pedir(BUENO);
ok(r.status === 200 && (await r.text()) === 'Rápido' && r.headers.get('x-fallos') === 'gemini:espera', 'gemini lento pasa a groq');
ok(llamadas[1].cuerpo.messages[0].role === 'system' && llamadas[1].cab.authorization === 'Bearer q-prueba', 'groq con reglas y llave');

// 4. Los dos sin cupo: 429 para que la app diga «espera un minuto». Uno caído: 503.
simular(() => new Response('{}', { status: 429 }));
r = await pedir(BUENO); ok(r.status === 429 && (await r.json()).error === 'rate_limited' && r.headers.get('x-fallos') === 'gemini:429,groq:429', 'los dos sin cupo');
simular((u) => (u.includes('googleapis') ? new Response('{}', { status: 500 }) : new Response('{}', { status: 429 })));
ok((await pedir(BUENO)).status === 503, 'uno caído y otro sin cupo');
simular(() => { throw new Error('sin red'); });
r = await pedir(BUENO); ok(r.status === 503 && r.headers.get('x-fallos') === 'gemini:red,groq:red', 'sin red');

// 5. Lo que no se atiende, sin gastar ninguna llamada.
simular(() => { throw new Error('no debía llamar'); });
ok((await pedir(BUENO, { origen: 'https://otro.sitio' })).status === 403 && llamadas.length === 0, 'otro origen');
ok((await pedir(BUENO, { origen: '' })).status === 403, 'sin origen');
ok((await pedir({ pregunta: '' })).status === 400, 'pregunta vacía');
ok((await pedir({ pregunta: 'x'.repeat(601) })).status === 400, 'pregunta larga');
ok((await pedir({ pregunta: 'hola', contexto: 'x'.repeat(24001) })).status === 400, 'contexto largo');
ok((await pedir('{no es json')).status === 400, 'cuerpo roto');
ok((await pedir(null, { metodo: 'GET' })).status === 405, 'GET');
r = await pedir(null, { metodo: 'OPTIONS' });
ok(r.status === 204 && r.headers.get('access-control-allow-methods').includes('POST'), 'preflight');
ok(llamadas.length === 0, 'nada de eso llamó a un proveedor');

// 6. Sin llaves configuradas: 503, nunca un error sin manejar.
globalThis.Netlify = { env: { get: () => '' } };
ok((await pedir(BUENO)).status === 503, 'sin llaves');

console.log(`${bien} bien, ${mal} mal`);
if (mal) process.exit(1);
