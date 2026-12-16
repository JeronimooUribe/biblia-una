// Preguntas a la IA. La regla de la app: nunca una sola lectura; siempre varias, con su respaldo,
// para que la persona compare y concluya. Ninguna clave vive en este código.
// Dos proveedores: dentro de Claude, el de la página (window.claude); en el enlace propio, el servidor
// de la app (api/edge-functions/ia.js en Netlify), que usa Gemini y Groq en su plan gratis.
import { REGLAS, MAX_PREGUNTA, MAX_CONTEXTO, armarEntrada } from './reglas-ia.js';

export const SERVIDOR = 'https://una-biblia-ia.netlify.app/api/ia';

// Lee la respuesta del servidor a medida que llega y la va entregando entera hasta ese punto.
async function servidor({ pregunta, contexto, signal, alEscribir }) {
  const r = await fetch(SERVIDOR, { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pregunta, contexto }) });
  if (!r.ok) { const e = new Error('sin IA'); if (r.status === 429) e.code = 'rate_limited'; throw e; }
  const lector = r.body.getReader(), dec = new TextDecoder();
  let texto = '';
  for (;;) {
    const { value, done } = await lector.read();
    if (done) break;
    texto += dec.decode(value, { stream: true });
    alEscribir(texto);
  }
  texto += dec.decode();
  if (!texto.trim()) throw new Error('sin IA');
  alEscribir(texto);
  return texto;
}

let proveedor; // undefined = sin probar, null = no hay
async function obtener() {
  if (proveedor !== undefined) return proveedor;
  proveedor = null;
  try {
    if (window.claude?.use) {
      const espera = new Promise((r) => setTimeout(() => r(null), 8000));
      const sample = await Promise.race([window.claude.use('sample'), espera]);
      if (!sample) { proveedor = undefined; return null; } // puede tardar: se vuelve a probar en la siguiente apertura
      proveedor = async ({ pregunta, contexto, signal, alEscribir }) => {
        const r = await sample(`${REGLAS}\n\n${armarEntrada(pregunta, contexto)}`, { signal, modelTier: 'complex', cache: false, onText: ({ text }) => alEscribir(text) });
        alEscribir(r.text);
        return r.text;
      };
    } else if (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname)) {
      proveedor = servidor;
    }
  } catch { proveedor = null; }
  return proveedor || null;
}

export async function iaDisponible() { return !!(await obtener()); }

export async function preguntar({ pregunta, contexto, signal, alEscribir }) {
  const p = await obtener();
  if (!p) throw new Error('sin IA');
  return p({ pregunta: pregunta.slice(0, MAX_PREGUNTA), contexto: contexto.slice(0, MAX_CONTEXTO), signal, alEscribir });
}
