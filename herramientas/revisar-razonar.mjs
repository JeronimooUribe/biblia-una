// Revisa los caminos, los choques y los hechos contados por varios evangelios contra los datos de la app.
//   node herramientas/revisar-razonar.mjs                 revisa todo lo que hay en razonar/
//   node herramientas/revisar-razonar.mjs razonar/caminos/x.json   revisa un solo archivo
// Para consultar textos: node herramientas/revisar-estudio.mjs --ver JHN.3.3   y   --strong G0509
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const D = new URL('../app/data/', import.meta.url), R = new URL('../razonar/', import.meta.url);
const memo = new Map();
const lee = (r) => { if (!memo.has(r)) { const u = new URL(r, D); memo.set(r, existsSync(u) ? JSON.parse(readFileSync(u, 'utf8')) : null); } return memo.get(r); };
const V = lee('indice.json').versiones;
const partir = (r) => { const m = /^([A-Z0-9]{3})\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(r || ''); return m && { l: m[1], c: +m[2], v: +m[3], h: +(m[4] || m[3]) }; };
const texto = (ver, l, c, v) => { const y = V.find((x) => x.id === ver); if (!y) return ''; const T = y.grupo ? lee(`v/${y.grupo}/${l}.json`)?.[ver] : lee(`v/${ver}/${l}.json`); return T?.[c - 1]?.[v - 1] || ''; };
const cuerpo = (ver, x) => { const o = []; for (let v = x.v; v <= x.h; v++) o.push(texto(ver, x.l, x.c, v)); return o.join(' '); };
const LIMPIO = /—|[Ͱ-Ͽ֐-׿ἀ-῿]/;

function pasaje(c, m, donde) {
  const x = partir(c?.r); if (!x) { m.push(`${donde}: cita mal escrita ${c?.r}`); return; }
  if (x.h < x.v || x.h - x.v > 7) m.push(`${donde} ${c.r}: máximo 8 versículos seguidos`);
  if (!c.v?.length || c.v.length > 3) m.push(`${donde} ${c.r}: de 1 a 3 versiones en v`);
  for (const v of c.v || []) {
    for (let n = x.v; n <= x.h; n++) if (!texto(v, x.l, x.c, n)) m.push(`${donde} ${c.r}: ${v} no tiene el versículo ${n}`);
    const t = cuerpo(v, x);
    if (c.f ? !(c.v.some((w) => cuerpo(w, x).includes(c.f))) : t.length > 600) m.push(`${donde} ${c.r}: ${c.f ? 'la frase f no está tal cual' : `${v} tiene ${t.length} letras; acortar el rango o elegir la frase f`}`);
  }
  for (const s of c.w || []) { let hay = false; for (let n = x.v; n <= x.h; n++) hay ||= (lee(`orig/${x.l}.json`)?.[x.c - 1]?.[n - 1] || []).some((w) => w[2] === s); if (!hay) m.push(`${donde} ${c.r}: no tiene la palabra ${s}`); }
}
const largo = (m, donde, t, max, min = 1) => { if (typeof t !== 'string' || t.trim().length < min) m.push(`${donde}: falta texto`); else if (t.length > max) m.push(`${donde}: ${t.length} letras, máximo ${max}`); };

export function revisarCamino(e) {
  const m = [], N = e.nodos || {}, L = e.llegadas || {};
  largo(m, 't', e.t, 90); largo(m, 'd', e.d, 170);
  if (!N[e.inicio]) m.push('inicio no apunta a un nodo');
  const nn = Object.keys(N).length, nl = Object.keys(L).length;
  if (nn < 4 || nn > 11) m.push(`${nn} nodos; deben ser de 4 a 11`);
  if (nl < 3 || nl > 7) m.push(`${nl} llegadas; deben ser de 3 a 7`);
  for (const k of Object.keys(N)) if (L[k]) m.push(`${k} es nodo y llegada a la vez`);
  for (const [k, n] of Object.entries(N)) {
    largo(m, `${k}.x`, n.x, 340); largo(m, `${k}.q`, n.q, 140);
    if (!(n.p?.length >= 1 && n.p.length <= 3)) m.push(`${k}: de 1 a 3 pasajes`);
    (n.p || []).forEach((c) => pasaje(c, m, k));
    if (!(n.op?.length >= 2 && n.op.length <= 5)) m.push(`${k}: de 2 a 5 opciones`);
    for (const [i, o] of (n.op || []).entries()) {
      largo(m, `${k}.op${i + 1}.b`, o.b, 90); largo(m, `${k}.op${i + 1}.s`, o.s, 260, 30);
      if (!N[o.va] && !L[o.va]) m.push(`${k}.op${i + 1}: va a «${o.va}», que no existe`);
    }
  }
  for (const [k, l] of Object.entries(L)) {
    largo(m, `${k}.t`, l.t, 70); largo(m, `${k}.a`, l.a, 200); largo(m, `${k}.x`, l.x, 420, 80); largo(m, `${k}.f`, l.f, 300); largo(m, `${k}.c`, l.c, 300);
    if (!(l.pend?.length >= 2 && l.pend.length <= 3)) m.push(`${k}: de 2 a 3 textos que le aprietan (pend)`);
    for (const p of l.pend || []) { pasaje(p, m, `${k}.pend`); largo(m, `${k}.pend ${p.r}.x`, p.x, 240, 20); largo(m, `${k}.pend ${p.r}.c`, p.c, 260, 20); }
  }
  // Recorrido: todo alcanzable, sin vueltas, de 2 a 5 preguntas hasta llegar.
  const vistos = new Set(), largos = [];
  const andar = (k, ruta) => { vistos.add(k); if (L[k]) { largos.push(ruta.length); return; } if (!N[k]) return; if (ruta.includes(k)) { m.push(`da vueltas en ${k}`); return; } for (const o of N[k].op || []) andar(o.va, [...ruta, k]); };
  andar(e.inicio, []);
  for (const k of [...Object.keys(N), ...Object.keys(L)]) if (!vistos.has(k)) m.push(`no se llega nunca a ${k}`);
  if (Math.min(...largos) < 2 || Math.max(...largos) > 5) m.push(`rutas de ${Math.min(...largos)} a ${Math.max(...largos)} preguntas; deben ser de 2 a 5`);
  const tam = Object.values(L).map((l) => (l.x + l.f).length); if (tam.length && Math.max(...tam) > 2 * Math.min(...tam)) m.push('una llegada tiene más del doble de texto que otra: emparejar');
  if (LIMPIO.test(JSON.stringify(e))) m.push('lleva raya larga o letras hebreas/griegas: escribir como suena en español');
  return m;
}
export function revisarChoques(lista) {
  const m = [], ids = new Set();
  for (const e of lista) {
    const k = e.id; if (!k || ids.has(k)) m.push(`id repetido o vacío: ${k}`); ids.add(k);
    largo(m, `${k}.t`, e.t, 80); largo(m, `${k}.d`, e.d, 150); largo(m, `${k}.choca`, e.choca, 300, 30); largo(m, `${k}.pregunta`, e.pregunta, 140);
    if (!(e.p?.length >= 2 && e.p.length <= 4)) m.push(`${k}: de 2 a 4 pasajes`);
    (e.p || []).forEach((c) => pasaje(c, m, k));
    if (e.prueba?.length !== 3) m.push(`${k}: la prueba lleva 3 preguntas`);
    for (const [i, q] of (e.prueba || []).entries()) { largo(m, `${k}.prueba${i + 1}.q`, q.q, 120); largo(m, `${k}.prueba${i + 1}.x`, q.x, 280, 20); if (!['si', 'no', 'nose'].includes(q.r)) m.push(`${k}.prueba${i + 1}.r debe ser si, no o nose`); }
    if (!(e.salidas?.length >= 2 && e.salidas.length <= 4)) m.push(`${k}: de 2 a 4 salidas`);
    for (const s of e.salidas || []) for (const [c, max] of [['q', 80], ['a', 160], ['x', 320], ['c', 260]]) largo(m, `${k} «${s.q}».${c}`, s[c], max);
  }
  if (LIMPIO.test(JSON.stringify(lista))) m.push('lleva raya larga o letras hebreas/griegas');
  return m;
}
// Preguntas que salen al leer: nacen de un versículo; pistas de otros textos; respuestas con su punto débil.
export const GRUPOS = ['Génesis a Deuteronomio', 'Historia de Israel', 'Poesía y profetas', 'Evangelios', 'Juicio y cruz', 'Hechos y cartas'];
export function revisarPreguntas(lista) {
  const m = [], ids = new Set();
  if (!Array.isArray(lista)) return ['el archivo debe ser una lista'];
  for (const e of lista) {
    const k = e.id; if (!k || !/^[a-z0-9-]+$/.test(k) || ids.has(k)) m.push(`id repetido, vacío o con letras raras: ${k}`); ids.add(k);
    largo(m, `${k}.t`, e.t, 110); largo(m, `${k}.d`, e.d, 220, 30); largo(m, `${k}.pregunta`, e.pregunta, 140);
    if (!e.t?.trim().endsWith('?')) m.push(`${k}.t: debe ser una pregunta`);
    if (!GRUPOS.includes(e.e)) m.push(`${k}.e debe ser uno de: ${GRUPOS.join(' | ')}`);
    const x = partir(e.r); if (!x || x.h !== x.v) m.push(`${k}.r: un solo versículo, como MAT.26.65`); else if (!texto('rv1909', x.l, x.c, x.v)) m.push(`${k}.r: no existe ${e.r}`);
    if (!(e.p?.length >= 1 && e.p.length <= 3)) m.push(`${k}: de 1 a 3 pasajes`);
    (e.p || []).forEach((c) => pasaje(c, m, k));
    if (x && !(e.p || []).some((c) => { const y = partir(c.r); return y && y.l === x.l && y.c === x.c && y.v <= x.v && y.h >= x.v; })) m.push(`${k}: el versículo r tiene que estar en los pasajes p`);
    if (!(e.pistas?.length >= 2 && e.pistas.length <= 4)) m.push(`${k}: de 2 a 4 pistas`);
    for (const [i, s] of (e.pistas || []).entries()) { largo(m, `${k}.pista${i + 1}.x`, s.x, 300, 30); if (!(s.p?.length >= 1 && s.p.length <= 2)) m.push(`${k}.pista${i + 1}: de 1 a 2 pasajes`); (s.p || []).forEach((c) => pasaje(c, m, `${k}.pista${i + 1}`)); }
    if (e.no != null) largo(m, `${k}.no`, e.no, 260, 20);
    if (!(e.salidas?.length >= 2 && e.salidas.length <= 4)) m.push(`${k}: de 2 a 4 respuestas en salidas`);
    for (const s of e.salidas || []) for (const [c, max] of [['q', 80], ['a', 160], ['x', 320], ['c', 260]]) largo(m, `${k} «${s.q}».${c}`, s[c], max);
    const tam = (e.salidas || []).map((s) => (s.x || '').length); if (tam.length && Math.max(...tam) > 2.2 * Math.min(...tam)) m.push(`${k}: una respuesta tiene más del doble de texto que otra: emparejar`);
  }
  if (LIMPIO.test(JSON.stringify(lista))) m.push('lleva raya larga o letras hebreas/griegas: escribir como suena en español');
  return m;
}
const EV = ['MAT', 'MRK', 'LUK', 'JHN'];
export function revisarParalelos(lista) {
  const m = [], ids = new Set();
  for (const e of lista) {
    if (!e.id || ids.has(e.id)) m.push(`id repetido o vacío: ${e.id}`); ids.add(e.id);
    largo(m, `${e.id}.t`, e.t, 70); if (!e.e) m.push(`${e.id}: falta la etapa e`);
    if (!(e.p?.length >= 1)) m.push(`${e.id}: sin pasajes`);
    for (const r of e.p || []) { const x = partir(r); if (!x || !EV.includes(x.l)) { m.push(`${e.id}: cita mala ${r}`); continue; } if (x.h < x.v || x.h - x.v > 60) m.push(`${e.id} ${r}: rango raro`); if (!texto('rv1909', x.l, x.c, x.v) || !texto('rv1909', x.l, x.c, x.h)) m.push(`${e.id} ${r}: no existe`); }
    if (new Set((e.p || []).map((r) => r.slice(0, 3))).size < 2 && !e.solo) m.push(`${e.id}: solo lo cuenta uno; poner "solo": true o quitarlo`);
    if (e.n) largo(m, `${e.id}.n`, e.n, 220);
    if (e.ojo) largo(m, `${e.id}.ojo`, e.ojo, 160); // aviso de manuscritos; enlaza el estudio «anadidos»
  }
  if (LIMPIO.test(JSON.stringify(lista))) m.push('lleva raya larga o letras griegas');
  return m;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const carpeta = fileURLToPath(R), uno = process.argv[2];
  const dentro = (d) => (existsSync(`${carpeta}${d}`) ? readdirSync(`${carpeta}${d}`).filter((f) => f.endsWith('.json')).map((f) => `${carpeta}${d}/${f}`) : []);
  const archivos = uno ? [uno] : [...dentro('caminos'), `${carpeta}choques.json`, `${carpeta}paralelos.json`, ...dentro('preguntas')].filter(existsSync);
  let mal = 0;
  for (const a of archivos) {
    const o = JSON.parse(readFileSync(a, 'utf8')), f = /choques[^/\\]*\.json$/.test(a) ? revisarChoques : /paralelos[^/\\]*\.json$/.test(a) ? revisarParalelos : /preguntas[/\\]/.test(a) ? revisarPreguntas : revisarCamino;
    const m = f(o); mal += m.length; console.log(a.split(/[\\/]/).pop(), m.length ? '\n  ' + m.join('\n  ') : 'bien');
  }
  process.exitCode = mal ? 1 : 0;
}
