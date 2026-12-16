// Servidor de la IA de Una (Netlify Edge Function, ruta /api/ia).
// Recibe la pregunta y los datos del pasaje, les pone las reglas de la app y responde en texto que va llegando.
// Proveedores gratis, en orden: Gemini Flash-Lite (empieza a responder en ~3 s) y, si se agotó su cupo, falla
// o no empieza a responder en ESPERA ms, Groq. La cabecera x-fallos dice qué le pasó a cada uno (sin datos de la persona).
// Las llaves viven en las variables de entorno del sitio de Netlify (GEMINI_API_KEY, GROQ_API_KEY), nunca en el código.
import { REGLAS, MAX_PREGUNTA, MAX_CONTEXTO, armarEntrada } from '../../app/js/reglas-ia.js';

export const ORIGENES = ['https://jeronimoouribe.github.io', 'http://localhost:4610', 'http://127.0.0.1:4610'];
export const MODELO_GEMINI = 'gemini-flash-lite-latest', MODELO_GROQ = 'openai/gpt-oss-120b', ESPERA = 20000;

const llave = (n) => globalThis.Netlify?.env?.get(n) || globalThis.process?.env?.[n] || '';
const cabeceras = (origen) => ({
  'Access-Control-Allow-Origin': ORIGENES.includes(origen) ? origen : ORIGENES[0],
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Max-Age': '86400',
  'Access-Control-Expose-Headers': 'x-proveedor, x-fallos',
  Vary: 'Origin',
});
const error = (status, codigo, origen, fallos = '') => new Response(JSON.stringify({ error: codigo }), { status, headers: { ...cabeceras(origen), 'content-type': 'application/json', ...(fallos && { 'x-fallos': fallos }) } });

// Convierte un flujo SSE del proveedor en texto plano, sacando el pedazo nuevo de cada evento con «pedazo».
function aTexto(cuerpo, pedazo) {
  const lector = cuerpo.getReader(), dec = new TextDecoder(), enc = new TextEncoder();
  let resto = '';
  return new ReadableStream({
    async pull(ctl) {
      for (;;) {
        const { value, done } = await lector.read();
        if (done) { ctl.close(); return; }
        resto += dec.decode(value, { stream: true });
        const lineas = resto.split('\n'); resto = lineas.pop();
        let salio = '';
        for (const l of lineas) {
          if (!l.startsWith('data:')) continue;
          const dato = l.slice(5).trim();
          if (!dato || dato === '[DONE]') continue;
          try { salio += pedazo(JSON.parse(dato)) || ''; } catch { /* evento que no es texto */ }
        }
        if (salio) { ctl.enqueue(enc.encode(salio)); return; }
      }
    },
    cancel() { lector.cancel(); },
  });
}

async function gemini(entrada, signal) {
  const k = llave('GEMINI_API_KEY'); if (!k) return null;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO_GEMINI}:streamGenerateContent?alt=sse`, {
    method: 'POST', signal, headers: { 'x-goog-api-key': k, 'content-type': 'application/json' },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: REGLAS }] }, contents: [{ role: 'user', parts: [{ text: entrada }] }], generationConfig: { maxOutputTokens: 2048, temperature: 0.4 } }),
  });
  if (!r.ok) return { fallo: r.status };
  return { flujo: aTexto(r.body, (j) => (j.candidates?.[0]?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join('')) };
}

async function groq(entrada, signal) {
  const k = llave('GROQ_API_KEY'); if (!k) return null;
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', signal, headers: { authorization: `Bearer ${k}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODELO_GROQ, stream: true, temperature: 0.4, max_tokens: 2048, messages: [{ role: 'system', content: REGLAS }, { role: 'user', content: entrada }] }),
  });
  if (!r.ok) return { fallo: r.status };
  return { flujo: aTexto(r.body, (j) => j.choices?.[0]?.delta?.content || '') };
}

export default async function ia(req) {
  const origen = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras(origen) });
  if (req.method !== 'POST') return error(405, 'metodo', origen);
  if (!ORIGENES.includes(origen)) return error(403, 'origen', origen);
  let datos;
  try { datos = await req.json(); } catch { return error(400, 'formato', origen); }
  const pregunta = typeof datos?.pregunta === 'string' ? datos.pregunta.trim() : '', contexto = typeof datos?.contexto === 'string' ? datos.contexto : '';
  if (!pregunta || pregunta.length > MAX_PREGUNTA || contexto.length > MAX_CONTEXTO) return error(400, 'largo', origen);
  const entrada = armarEntrada(pregunta, contexto);
  const fallos = [];
  for (const proveedor of [gemini, groq]) {
    // Corta si el proveedor no empieza a responder a tiempo o si la persona se va.
    const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), Number(llave('IA_ESPERA_MS')) || ESPERA);
    req.signal?.addEventListener('abort', () => corte.abort());
    try {
      const r = await proveedor(entrada, corte.signal);
      if (r?.flujo) return new Response(r.flujo, { headers: { ...cabeceras(origen), 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-proveedor': proveedor.name, ...(fallos.length && { 'x-fallos': fallos.join(',') }) } });
      if (r) fallos.push(`${proveedor.name}:${r.fallo}`);
    } catch { fallos.push(`${proveedor.name}:${corte.signal.aborted ? 'espera' : 'red'}`); } finally { clearTimeout(reloj); }
  }
  const f = fallos.join(',');
  return fallos.length && fallos.every((x) => x.endsWith(':429')) ? error(429, 'rate_limited', origen, f) : error(503, 'sin_ia', origen, f);
}

export const config = { path: '/api/ia' };
