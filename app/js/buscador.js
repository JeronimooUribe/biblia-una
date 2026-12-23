// Entiende lo que la persona escribe: una cita («juan 3 16»), una historia («hijo prodigo») o un tema («no puedo dormir»). Sin pantalla: se prueba con node.
export const plano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[«»"“”¿?¡!()]/g, ' ').replace(/\s+/g, ' ').trim();
// Cuántas letras hay que cambiar, poner, quitar o voltear para pasar de una palabra a otra.
export function distancia(a, b, tope = 2) {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const f = [i]; let menor = i;
    for (let j = 1; j <= b.length; j++) {
      f[j] = Math.min(p[j] + 1, f[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) f[j] = Math.min(f[j], p2[j - 2] + 1);
      if (f[j] < menor) menor = f[j];
    }
    if (menor > tope) return tope + 1; p2 = p; p = f;
  }
  return p[b.length];
}
const OTROS = { GEN: 'gen,ge', EXO: 'ex,exo', LEV: 'lev', NUM: 'num', DEU: 'deut,deu', JOS: 'jos', PSA: 'salmo,sal,salm,slm,ps', PRO: 'prov,proverbio,pro', ECC: 'ecl,qohelet', SNG: 'cantar,cantar de los cantares,cant', ISA: 'isa', JER: 'jer', LAM: 'lam', EZK: 'eze,ezeq', DAN: 'dan', HAG: 'ageo', MAT: 'mat,mateo', MRK: 'mc,mar,marc', LUK: 'luc,lucas', JHN: 'jn,jua', ACT: 'hechos de los apostoles,hech', ROM: 'rom,rm', GAL: 'gal', EPH: 'efe,ef', PHP: 'flp,filip', HEB: 'heb', JAS: 'sant,st,jacobo', JUD: 'jds', REV: 'apoc,apo,revelacion', SIR: 'eclesiastico,siracida,sirac', WIS: 'sabiduria,sab',
  '1CO': '1 cor', '2CO': '2 cor', '1TH': '1 tes,1 tesa', '2TH': '2 tes,2 tesa', '1TI': '1 tim', '2TI': '2 tim', '1PE': '1 pe,1 ped', '2PE': '2 pe,2 ped', '1JN': '1 jn,1 jua', '2JN': '2 jn', '3JN': '3 jn', '1SA': '1 sam,1 sm', '2SA': '2 sam,2 sm', '1KI': '1 re,1 rey', '2KI': '2 re,2 rey', '1CH': '1 cro,1 cron', '2CH': '2 cro,2 cron', '1MA': '1 mac', '2MA': '2 mac' };
const ORDINAL = { primera: 1, primer: 1, primero: 1, segunda: 2, segundo: 2, tercera: 3, tercer: 3, tercero: 3, i: 1, ii: 2, iii: 3 };
let mapaDe = null, mapa = null;
function nombres(libros) {
  if (mapaDe === libros) return mapa; mapa = new Map(); mapaDe = libros;
  for (const l of libros) for (const a of [plano(l.n.replace(/\(.*?\)/g, '')), plano(l.ab || '').replace(/\./g, ''), ...(OTROS[l.id] || '').split(',')]) if (a && !mapa.has(a)) mapa.set(a, l);
  return mapa;
}
export function buscarLibro(nombre, libros, { suelto = false } = {}) { // suelto: acepta un pedazo del nombre o un error de tecla
  const M = nombres(libros), k = nombre.replace(/^(\d) ?/, '$1 ').replace(/\b(san|santo|s) (?=(mateo|marcos|lucas|juan|pablo)\b)/, '').trim(), solo = k.replace(/^\d /, '');
  if (M.has(k)) return M.get(k); if (!suelto || solo.length < 3) return M.get(`1 ${k}`) || null;
  const canon = libros.filter((l) => l.t !== 'DC'), n = (l) => plano(l.n), con = /^\d/.test(k), van = (x) => (con ? x[0] === k[0] : !/^\d/.test(x));
  const p = [...canon, ...libros].find((l) => n(l).startsWith(k)); if (p) return p;
  if (solo.length >= 4) { let mejor = null, d0 = solo.length >= 7 ? 3 : 2; for (const l of canon) if (van(n(l))) { const d = distancia(k, n(l)); if (d < d0) { d0 = d; mejor = l; } } if (mejor) return mejor; }
  return con ? null : M.get(`1 ${k}`) || canon.find((l) => n(l).startsWith(`1 ${k}`)) || null;
}
// «juan 3 16», «Jn 3:16-18», «1co 13», «primera de juan 4», «salmo 23», «juan capitulo 3 versiculo 16». Devuelve null si no parece una cita.
export function entenderCita(texto, libros) {
  let q = plano(texto).replace(/[–—]/g, '-').replace(/\b(\d)\s?(ra|da|a|o|er|ro|do)\b\.?/g, '$1').replace(/^(?:(?:el|la|las|los) )?(?:(?:santo )?evangelio|libro|carta|epistola)s? (?:de |del |a |segun )?/, '');
  q = q.replace(/^(primera?|primero|segund[ao]|tercera?|tercero|i{1,3}) (?=[a-z])/, (_, o) => `${ORDINAL[o]} `).replace(/^(\d) (?:(?:carta|epistola|libro) )?(?:de |del |a )(?:los |las )?/, '$1 ').replace(/^(?:los|las) (?=[a-z])/, '');
  const m = /^((?:[1-4] ?)?[a-z][a-z. ]*?)\.? ?(?:(?:cap(?:itulo)?s?\.? ?)?(\d{1,3})(?: ?(?:[:.,;]| |v(?:ers(?:iculos?)?)?\.? ?| versiculos? | v\.? )+ ?(\d{1,3})(?: ?(?:-| a | al | y ) ?(\d{1,3}))?)?)?$/.exec(q); if (!m) return null;
  const l = buscarLibro(m[1].replace(/\./g, '').trim(), libros, { suelto: !!m[2] }); if (!l) return null;
  let c = m[2] ? +m[2] : null, v = m[3] ? +m[3] : null, hasta = m[4] ? +m[4] : null;
  if (l.c === 1 && c > 1 && !v) { v = c; c = 1; } // Judas 5 = Judas 1:5
  if (c === 0 || v === 0) return null; if (hasta && hasta <= v) hasta = null;
  return { lib: l.id, c, v, hasta, sobra: c > l.c };
}
const VACIAS = new Set('que dice decir la el los las lo un una unos unas biblia palabra dios de del sobre en a al y o con para por como cuando donde esta es ser versiculo versiculos texto textos pasaje pasajes historia parabola cual quien se me mi tu su habla hablar acerca'.split(' '));
export const utiles = (q) => { const p = plano(q).split(/[^a-zñ0-9]+/).filter(Boolean), u = p.filter((x) => !VACIAS.has(x)); return u.length ? u : p; };
const EXACTAS = new Set(['solo', 'sola', 'paz', 'noche', 'caer', 'guia', 'papa', 'mama', 'hijos', 'padres', 'plata', 'gracia', 'gracias', 'valor', 'animo', 'salud', 'creer', 'tomas', 'burro', 'boda', 'daniel', 'pastor', 'futuro', 'jacob', 'moises', 'maria', 'amigo', 'amigos', 'padre', 'fuerzas', 'muerte', 'piedra', 'viento', 'marta', 'ramos']);
function puntos(q, u, o) {
  const f = [plano(o.t), ...o.k]; let n = 0;
  for (const a of f) {
    if (a === q) return 5;
    if (q.length >= 4 && a.startsWith(q)) n = Math.max(n, 4);
    if (a.length >= 4 && !EXACTAS.has(a) && ` ${q} `.includes(` ${a} `)) n = Math.max(n, 3 + a.length / 100);
    if (q.length >= 5 && distancia(q, a, a.length > 8 ? 2 : 1) <= (a.length > 8 ? 2 : 1)) n = Math.max(n, 3);
  }
  if (!n && u.length > 1) { const w = new Set(f.flatMap((a) => a.split(/[^a-zñ0-9]+/))); if (u.every((x) => w.has(x) || (x.length >= 5 && [...w].some((y) => distancia(x, y, 1) <= 1)))) n = 2; }
  return n;
}
export function proponer(texto, L) { // { historias, tema }
  const q = plano(texto), u = utiles(q); if (q.length < 3) return { historias: [], tema: null };
  const orden = (l) => l.map((o) => [puntos(q, u, o), o]).filter(([n]) => n).sort((a, b) => b[0] - a[0]), h = orden(L.historias);
  return { historias: h.filter(([n]) => n >= h[0][0] - 1).slice(0, 4).map(([, o]) => o), tema: orden(L.temas)[0]?.[1] || null };
}
// Si alguien escribe esto, lo primero es que vea dónde lo atienden.
export const enCrisis = (texto) => /\b(suicid\w*|quitarme la vida|matarme|me quiero (morir|matar)|quiero (morir|morirme|matarme)|no quiero (vivir|seguir viviendo)|hacerme dano|cortarme|autolesion\w*)\b/.test(plano(texto));
// Los versículos donde está: primero las palabras enteras, luego las que la contienen. indice: [{ n, ... }] con el texto ya sin tildes.
export function hallar(texto, indice) {
  const q = plano(texto); if (q.length < 2) return []; const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), entera = (s) => new RegExp(`(?<![a-zñ])${esc(s)}(?![a-zñ])`), r = entera(q);
  const a = [], b = []; for (const f of indice) if (f.n.includes(q)) (r.test(f.n) ? a : b).push(f);
  if (a.length || b.length) return q.length < 3 ? a : [...a, ...b];
  const u = utiles(q); if (u.join(' ') === q) return []; const rr = u.map(entera);
  const t = indice.filter((f) => rr.every((x) => x.test(f.n))); return t.length ? t : indice.filter((f) => u.every((x) => x.length > 2 && f.n.includes(x)));
}
let vocab = null, vocabDe = null;
export function quisoDecir(texto, indice) { // la palabra más parecida que sí está
  const w = utiles(texto); if (w.length !== 1 || w[0].length < 4) return null;
  if (vocabDe !== indice) { vocab = new Map(); vocabDe = indice; for (const f of indice) for (const x of f.n.split(/[^a-zñ]+/)) if (x.length > 3) vocab.set(x, (vocab.get(x) || 0) + 1); }
  let mejor = null, d0 = w[0].length >= 7 ? 2 : 1, n0 = 0; for (const [x, n] of vocab) { const d = distancia(w[0], x, d0); if (d < d0 || (d === d0 && n > n0)) { mejor = x; d0 = d; n0 = n; } }
  return mejor;
}
