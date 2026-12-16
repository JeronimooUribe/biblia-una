// Trae los libros antiguos que no están en ninguna Biblia (1 Enoc, Jubileos, padres apostólicos, etc.).
// Uso: node herramientas/traer-libros.mjs            → todos
//      node herramientas/traer-libros.mjs ENO JUB    → solo esos
//      node herramientas/traer-libros.mjs --validar  → solo revisa lo que ya está en disco
// Salida: fuentes/extra/libros/<ID>.en.json y, si hay original abierto, <ID>.orig.json
//         (arreglo de capítulos → arreglo de versículos; índice 0 = versículo 1).
// Las descargas quedan en fuentes/cache/libros y no se repiten. Lo descargado se lee como texto, nunca se ejecuta.
// Fuente, traductor y salvedades de cada libro van en el comentario que precede a su función.
import { mkdir, readFile, writeFile, access, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(RAIZ, 'fuentes', 'cache', 'libros');
const SAL = join(RAIZ, 'fuentes', 'extra', 'libros');
await mkdir(CACHE, { recursive: true });
await mkdir(SAL, { recursive: true });

// ---------- descargas ----------
const pausa = (ms) => new Promise((s) => setTimeout(s, ms));
const existe = (p) => access(p).then(() => true, () => false);
async function bajar(url, archivo, espera = 0) {
  const p = join(CACHE, archivo);
  if (await existe(p)) return readFile(p);
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'lector-textos-antiguos/1.0' }, signal: AbortSignal.timeout(240000) });
      if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); await writeFile(p, b); if (espera) await pausa(espera); return b; }
      if (r.status !== 429 && r.status < 500) throw Object.assign(new Error(`${r.status} ${url}`), { fatal: true });
    } catch (e) { if (e.fatal) throw e; }
    await pausa(5000 * (i + 1));
  }
  throw new Error('no se pudo bajar ' + url);
}
const texto = async (url, archivo, cod = 'utf-8') => new TextDecoder(cod).decode(await bajar(url, archivo));
const ocr = (id, f = id + '_djvu.txt') => texto(`https://archive.org/download/${id}/${encodeURIComponent(f)}`, `ocr-${id}.txt`);
// Página de Wikisource ya armada (con las transclusiones resueltas).
async function wiki(titulo, archivo) {
  const b = await bajar('https://en.wikisource.org/w/api.php?action=parse&prop=text&redirects=1&format=json&formatversion=2&page=' + encodeURIComponent(titulo), archivo, 5000);
  const j = JSON.parse(b.toString('utf8'));
  if (!j.parse) throw new Error('Wikisource sin página: ' + titulo);
  return j.parse.text;
}

// Capítulo de Sefaria en una versión dada (API v3).
async function sefaria(titulo, ref, version, archivo) {
  const b = await bajar('https://www.sefaria.org/api/v3/texts/' + titulo + (/^\d/.test(ref) ? '.' : ',_The_Testament_of_') + ref + '?version=' + encodeURIComponent('english|' + version) + '&return_format=text_only', archivo, 6000);
  const v = JSON.parse(b.toString('utf8')).versions?.[0];
  if (!v || !/public domain|^cc0/i.test(v.license || '')) throw new Error('Sefaria ' + titulo + ' ' + ref + ': sin versión de dominio público');
  return v.text;
}

// ---------- limpieza ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', aelig: 'æ', AElig: 'Æ', eacute: 'é', ecirc: 'ê', acirc: 'â', icirc: 'î', ocirc: 'ô', ucirc: 'û', egrave: 'è', euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü', dagger: '†', oelig: 'œ', emsp: ' ', ensp: ' ', thinsp: ' ' };
const entidades = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);
// HTML → texto con un salto de línea por bloque.
function plano(html) {
  return entidades(html
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/[\r\n]+/g, ' ')
    .replace(/<\/?(br|p|hr|h\d|li|div|tr|td|table|dd|dt|dl|blockquote|center)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ''))
    .replace(/[\u200b\u00ad\ufeff]/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
}
const limpio = (s) => s.replace(/\s+/g, ' ').replace(/\s+([,.;:?!»)\]’”])/g, '$1').replace(/([(\[“])\s+/g, '$1').trim();
const ROM = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
const romano = (r) => [...r.toUpperCase()].reduce((a, c, i, l) => a + (ROM[c] < (ROM[l[i + 1]] || 0) ? -ROM[c] : ROM[c]), 0);
const rango = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// Parte un texto por números de versículo en orden: busca «2», luego «3»… `forma(n)` devuelve la expresión del número.
function partirEnOrden(t, forma = (n) => new RegExp(`(?:^|[\\s\\[(])${n}\\.(?=\\s|[A-Z‘“"†〚⌜])`), avisos, ref = '') {
  const v = []; let resto = t, n = 1, m = forma(1).exec(resto);
  if (m) resto = resto.slice(m.index + m[0].length); // el 1 a veces no viene escrito
  for (;;) {
    let k = null, salto = 0;
    for (; salto < 4; salto++) { k = forma(n + 1 + salto).exec(resto); if (k) break; }
    if (!k) break;
    if (salto) avisos?.push(`${ref}:${n + 1} sin número`);
    v[n - 1] = limpio(resto.slice(0, k.index) + (/[\[(]$/.test(k[0].replace(/\d.*/, '')) ? '' : ''));
    resto = (/^\s*[\[(]/.test(k[0]) ? k[0].trim()[0] : '') + resto.slice(k.index + k[0].length);
    n += 1 + salto;
  }
  v[n - 1] = limpio(resto);
  return Array.from(v, (x) => x ?? '');
}
// Une versículos contiguos según la lista de tamaños (para que inglés y original tengan los mismos cortes).
function agrupar(v, grupos) {
  const total = grupos.reduce((a, b) => a + b, 0);
  if (total !== v.length) throw new Error(`grupos ${total} ≠ versículos ${v.length}`);
  let i = 0; return grupos.map((g) => limpio(v.slice(i, i += g).join(' ')));
}

// ---------- cotejo con el facsímil ----------
// Muchas transcripciones de internet traen retoques modernos. Aquí se alinean palabra por palabra con el texto
// leído (OCR) del libro impreso de dominio público y, donde difieren, manda el impreso, salvo que la palabra del
// OCR no exista (error de lectura). Devuelve los mismos versículos y deja cada cambio en fuentes/cache/libros/cotejo-<ID>.txt.
const norma = (w) => w.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const fichas = (t) => t.split(/\s+/).filter(Boolean).map((c) => ({ c, n: norma(c) })).filter((x) => x.n);
// igual que fichas, pero sin números y marcando la palabra tras la que el OCR dejó algo ilegible (una cursiva leída «2», «|», «τ»)
const fichasImpreso = (t) => { const s = []; for (const c of t.split(/\s+/)) { const n = norma(c); if (n && !/^\d+$/.test(n)) s.push({ c, n }); else if (c && s.length) s.at(-1).sucio = true; } return s; };
let VOC;
async function vocabulario() {
  if (VOC) return VOC;
  const t = [plano(await texto('https://www.gutenberg.org/cache/epub/77576/pg77576-images.html', 'gut77576.html')), plano(await texto('https://www.gutenberg.org/cache/epub/77935/pg77935-images.html', 'gut77935.html'))];
  for (const b of ['eng_kjv', 'eng_webu']) t.push([...(await readFile(join(RAIZ, 'fuentes', 'cache', b + '_complete.json'), 'utf8')).matchAll(/"text":"([^"]+)"|"content":\["([^"]+)"/g)].map((m) => m[1] || m[2]).join(' '));
  VOC = new Set(t.join(' ').split(/[\s—–\-]+/).map(norma).filter((w) => w && !/\d/.test(w)));
  return VOC;
}
// Pares [i,j] de fichas iguales entre A y B: anclas de 5 palabras únicas y programación dinámica entre anclas.
function alinear(A, B) {
  const K = 5, idx = (X) => { const m = new Map(); for (let i = 0; i + K <= X.length; i++) { const k = X.slice(i, i + K).map((x) => x.n).join(' '); m.set(k, m.has(k) ? -1 : i); } return m; };
  const a = idx(A), b = idx(B); const P = [];
  for (const [k, i] of a) { const j = b.get(k); if (i >= 0 && j >= 0) P.push([i, j]); }
  P.sort((x, y) => x[0] - y[0]);
  const colas = [], prev = []; // subsecuencia creciente más larga
  P.forEach(([, j], q) => { let lo = 0, hi = colas.length; while (lo < hi) { const m = (lo + hi) >> 1; if (P[colas[m]][1] < j) lo = m + 1; else hi = m; } prev[q] = lo ? colas[lo - 1] : -1; colas[lo] = q; });
  const anclas = []; for (let q = colas.at(-1) ?? -1; q >= 0; q = prev[q]) anclas.push(P[q]); anclas.reverse();
  const par = new Map(); let i0 = 0, j0 = 0;
  const tramo = (i1, j1) => {
    const n = i1 - i0, m = j1 - j0; if (!n || !m || n * m > 6e6) return;
    const W = m + 1, T = new Uint16Array((n + 1) * W);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * W + j] = A[i0 + i].n === B[j0 + j].n ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]);
    for (let i = 0, j = 0; i < n && j < m;) if (A[i0 + i].n === B[j0 + j].n) { par.set(i0 + i++, j0 + j++); } else if (T[(i + 1) * W + j] >= T[i * W + j + 1]) i++; else j++;
  };
  for (const [i, j] of anclas) { if (i < i0 || j < j0) continue; tramo(i, j); for (let k = 0; k < K; k++) par.set(i + k, j + k); i0 = i + K; j0 = j + K; }
  tramo(A.length, B.length);
  return par;
}
const sinGuion = (t) => t.replace(/¢(?=\p{Ll})/gu, 't').replace(/(\p{L})[-¬]\s*\n\s*(\p{Ll})/gu, '$1$2');
// `estricto`: para páginas impresas a dos columnas, donde el OCR mezcla textos: solo cambia palabra por palabra y quita glosas entre paréntesis.
async function cotejar(id, caps, facsimil, estricto = false) {
  const voc = await vocabulario(); const A = [];
  caps.forEach((c, i) => c.forEach((v, k) => fichas(v).forEach((x) => A.push({ ...x, i, k }))));
  const B = fichas(sinGuion(facsimil)); const par = alinear(A, B); const sal = caps.map((c) => c.map(() => [])); const reg = []; let iguales = 0, cambios = 0;
  const conocida = (x) => voc.has(x.n) && /^[\[("'‘“]*\p{L}[\p{Ll}’'\-]*[\])"'’”.,;:!?]*$/u.test(x.c) && (x.n.length > 1 || /[IaAO]/.test(x.c));
  const ERRATAS_OCR = new Set(['more→sore', 'rightly→tightly', 'all→fall', 'for→or', 'his→hits', 'angel→pai', 'are→fall', 'must→most', 'be→he', 'he→be', 'in→is', 'is→in', 'of→or', 'on→or', 'or→of', 'thou→thon']);
  for (let i = 0; i < A.length;) {
    if (par.has(i)) { iguales++; sal[A[i].i][A[i].k].push(A[i].c); const j = par.get(i); const sig = par.get(i + 1); // ¿falta algo en A entre dos iguales?
      if (sig > j + 1 && sig <= j + 4) { const x = B.slice(j + 1, sig); const ok = !estricto && x.every(conocida) && x.every((y) => !/^\p{Lu}{2,}/u.test(y.c)); reg.push((ok ? '+ ' : '  (no) + ') + (A[i].i + 1) + ':' + (A[i].k + 1) + ' … ' + A[i].c + ' [' + x.map((y) => y.c).join(' ') + '] ' + A[i + 1].c); if (ok) { x.forEach((y) => sal[A[i].i][A[i].k].push(y.c)); cambios++; } }
      i++; continue; }
    let e = i; while (e < A.length && !par.has(e)) e++;
    const ja = i ? (par.get(i - 1) ?? -1) : -1, jb = e < A.length ? par.get(e) : -1; const x = ja >= 0 && jb > ja ? B.slice(ja + 1, jb) : null; const y = A.slice(i, e);
    let usar = false;
    if (x && x.length <= 6 && y.length <= 6 || x && !x.length) {
      const corta = x.length === 1 && y.length === 1 && y[0].n.length <= 3 && x[0].n.length <= 3 && x[0].n.length === y[0].n.length; // «he/be», «in/is»: casi siempre es el OCR
      usar = x.every(conocida) && !corta && !(x.length && x.map((z) => z.n).join('') === y.map((z) => z.n).join(''));
      if (!x.length && (y.length > 25 || y.length === 1 && /^[^\p{L}]*\p{Lu}/u.test(y[0].c))) usar = false; // palabra corta en mayúscula: la perdió el OCR
      if (x.length === 1 && y.length === 1 && (ERRATAS_OCR.has(y[0].n + '→' + x[0].n) || y[0].n.slice(1) === x[0].n)) usar = false;
    }
    if (estricto && usar) usar = x.length ? x.length === y.length && !(x.length === 1 && y[0].n[0] !== x[0].n[0] && !/^(you|your|yourself|has|does)$/.test(y[0].n) && x[0].n !== 'couch') : /^\(.*\)\W*$/.test(y.map((z) => z.c).join(' '));
    reg.push((usar ? '~ ' : '  (no) ~ ') + (y[0].i + 1) + ':' + (y[0].k + 1) + ' «' + y.map((z) => z.c).join(' ').slice(0, 300) + '» → «' + (x ? x.map((z) => z.c).join(' ').slice(0, 200) : '¿?') + '»');
    if (usar) { const fin = /[.,;:!?’”'")\]]+$/.exec(y.at(-1).c)?.[0]; x.forEach((z, q) => sal[y[0].i][y[0].k].push(q === x.length - 1 && fin && !/[.,;:!?]/.test(z.c.slice(-2)) ? z.c + fin : z.c)); cambios++; } else for (const z of y) sal[z.i][z.k].push(z.c);
    i = e;
  }
  await writeFile(join(CACHE, 'cotejo-' + id + '.txt'), reg.join('\n'));
  const pct = 100 * iguales / A.length; cotejos.push(id + ': ' + pct.toFixed(1) + '% de las palabras iguales al impreso; ' + cambios + ' cambios tomados del impreso');
  if (pct < 85) throw new Error(id + ': solo ' + pct.toFixed(1) + '% coincide con el impreso; no es esa traducción o el OCR no sirve');
  return sal.map((c) => c.map((v) => limpio(v.join(' '))));
}
// Rehace un texto a partir de varias lecturas (OCR) del mismo libro impreso de dominio público. La transcripción de
// internet solo se usa de guía para saber qué palabras son texto y cuáles notas o cabeceras: cada palabra que sale está
// en el impreso según la mayoría de las lecturas. Las que ninguna lectura confirma quedan en restaurado-<ID>.txt.
async function restaurar(id, caps, facsimiles, { minimo = 0.85, meter = true, puntos = false } = {}) { // puntos: la puntuación también sale del impreso. // meter: añadir palabras impresas que la guía se saltó (no, si hay columnas paralelas)
  const voc = await vocabulario(); const A = []; caps.forEach((t, c) => [].concat(t).forEach((v, k) => fichas(v.replace(/—/g, '— ')).forEach((x) => A.push({ ...x, i: c, k }))));
  if (puntos) facsimiles = facsimiles.map((t) => t.replace(/(^|\s)([‘“(])[ \t]+(?=\S)/g, '$1$2').replace(/[ \t]+(?=[’”](?:\s|$))/g, '').replace(/[ \t]+(?=[;:?!])/g, ''));
  const L = facsimiles.map((t) => { const B = fichasImpreso(sinGuion(t).replace(/—/g, '— ')); return { B, par: alinear(A, B) }; });
  const sal = caps.map((c) => [].concat(c).map(() => [])); const reg = []; let conf = 0, camb = 0, dudas = 0;
  const pon = (x, c) => sal[x.i][x.k].push(c); const buena = (x) => voc.has(x.n) && (x.n.length > 1 || /^\W*(I|a|O|A)[,;!]?$/.test(x.c));
  // «fthisf», «placet»: la daga de los pasajes corruptos, leída como t, f o }
  const sinDaga = (x) => { if (voc.has(x.n)) return x; for (const c of [x.c.replace(/^[\[(‘'“"]*[tf†{](?=\p{L}{2})/u, ''), x.c.replace(/[tf†}]+(?=[^\p{L}]*$)/u, ''), x.c.replace(/^[\[(‘'“"]*[tf†{](?=\p{L}{2})/u, '').replace(/[tf†}]+(?=[^\p{L}]*$)/u, '')]) if (voc.has(norma(c))) return { c, n: norma(c) }; return x; };
  const signos = (viejo, nuevo) => { const a = /^[^\p{L}\d]*/u.exec(viejo)[0], z = /[^\p{L}\d]*$/u.exec(viejo)[0]; return a + nuevo.replace(/^[^\p{L}\d]*|[^\p{L}\d]*$/gu, '') + z; };
  const trozo = (l, i, e) => { const a = i ? l.par.get(i - 1) : -1, b = e < A.length ? l.par.get(e) : l.B.length; return a === undefined || b === undefined || b <= a || b - a > 30 || b === a + 1 && l.B[a]?.sucio ? null : l.B.slice(a + 1, b); };
  const vota = (T) => { const m = new Map(); for (const t of T) { const k = t.map((x) => x.n).join(' '); const o = m.get(k) || { n: 0, t }; o.n++; m.set(k, o); } return [...m.values()].sort((a, b) => b.n - a.n || b.t.filter(buena).length - a.t.filter(buena).length); };
  for (let i = 0; i < A.length;) {
    const q = L.filter((l) => l.par.has(i)).length;
    if (q) {
      let c = A[i].c;
      if (puntos) { const m = new Map(); for (const l of L) if (l.par.has(i)) { const w = l.B[l.par.get(i)].c.replace(/[‘’]/g, "'").replace(/[“”]/g, '"'), x = /^(['"(\[]*)[\s\S]*?([.,;:?!'")\]—]*)$/.exec(w), k = x[1] + '\t' + x[2]; m.set(k, (m.get(k) || 0) + 1); } const [g, n] = [...m].sort((a, b) => b[1] - a[1])[0]; if (n >= 2 && n * 2 > q) { const [a, z] = g.split('\t'); c = a + c.replace(/^[^\p{L}\d]*|[^\p{L}\d]*$/gu, '') + z; } }
      conf++; pon(A[i], c);
      // palabras del impreso que la guía se saltó
      const T = L.map((l) => trozo(l, i + 1, i + 1)).filter((t) => t); const v = i + 1 < A.length ? vota(T)[0] : null;
      if (meter && v && A[i].i === A[i + 1].i && (i === 0 || A[i - 1].i === A[i].i || v.t.length < 3) && v.t.length && v.t.length <= 12 && v.n >= 2 && v.n * 2 > T.length && v.t.every(buena) && !v.t.some((x) => /^[^\p{L}]*\p{Lu}{2,}/u.test(x.c) && !/^(LORD|GOD)/.test(x.c) || /^\W*[ivxl]+\W*$/i.test(x.c) && !/^\W*I\W*$/.test(x.c))) { v.t.forEach((x) => pon(A[i], x.c)); camb++; reg.push('+ ' + (A[i].i + 1) + ':' + (A[i].k + 1) + ' … ' + A[i].c + ' [' + v.t.map((x) => x.c).join(' ') + '] ' + A[i + 1].c); }
      i++; continue;
    }
    let e = i; while (e < A.length && !L.some((l) => l.par.has(e))) e++;
    const T = L.map((l) => trozo(l, i, e)).filter((t) => t), V = vota(T), y = A.slice(i, e); const V2 = V.map((o) => ({ n: o.n, t: o.t.map(sinDaga) })); const v = V2.find((o) => !o.t.some((x) => /[-¬]$/.test(x.c)) && (o.t.every(buena) || o.n >= 3 && o.t.length <= y.length + 2 && o.t.every((x) => x.n.length > 1 && /^[^\p{L}\d]*\p{L}[\p{Ll}’'\-]*[^\p{L}\d]*$/u.test(x.c))) && (o.n >= 2 || o.t.length === y.length)) ;
    const igual = v && v.t.map((x) => x.n).join('') === y.map((x) => x.n).join('');
    if (v && !igual && !y.some((x) => /^\d+$/.test(x.n)) && v.t.length <= y.length + 6 && !(v.t.length === 0 && (v.n < 2 || v.n * 2 <= T.length))) {
      camb++; reg.push('~ ' + (y[0].i + 1) + ':' + (y[0].k + 1) + ' «' + y.map((x) => x.c).join(' ') + '» → «' + v.t.map((x) => x.c).join(' ') + '» (' + v.n + '/' + T.length + ')');
      if (v.t.length === y.length) v.t.forEach((x, j) => pon(y[j], signos(y[j].c, x.c))); else { const z = /[^\p{L}\d]*$/u.exec(y.at(-1).c)[0]; v.t.forEach((x, j) => pon(y[0], x.c.replace(/[^\p{L}\d]*$/u, j === v.t.length - 1 ? z : '$&'))); }
    } else { y.forEach((x) => pon(x, x.c)); if (!igual) { dudas += y.length; reg.push('? ' + (y[0].i + 1) + ':' + (y[0].k + 1) + ' «' + y.map((x) => x.c).join(' ') + '» lecturas: ' + V.slice(0, 4).map((o) => '«' + o.t.map((x) => x.c).join(' ').slice(0, 120) + '»').join(' ')); } else conf += y.length; }
    i = e;
  }
  await writeFile(join(CACHE, 'restaurado-' + id + '.txt'), reg.join('\n'));
  const pct = conf / A.length; cotejos.push(id + ': ' + (100 * pct).toFixed(1) + '% de las palabras confirmadas en el impreso, ' + camb + ' corregidas según él, ' + dudas + ' sin confirmar');
  if (pct < minimo) throw new Error(id + ': solo ' + (100 * pct).toFixed(1) + '% está en el impreso');
  return sal.map((c) => c.map((v) => limpio(v.join(' ').replace(/— /g, '—'))));
}
const APOT2 = () => Promise.all([ocr('cuaapocryphaandp00char'), ocr('apocryphapseudep02charuoft'), ocr('Charles_The-Apocrypha-of-the-Old-Testament-vol-2_1913', 'charles2_djvu.txt'), ocr('CharlesRHTheApocryphaPseudepigraphaOfTheOldTestamentInEnglishVol21913', 'Charles R H - The Apocrypha & Pseudepigrapha of the Old Testament in English Vol 2 - 1913_djvu.txt')]);

// Pone los cortes de versículo a un texto limpio que no los trae (o los trae con otra cuenta), copiándolos del
// libro impreso: alinea palabras y ve antes de qué palabra está impreso cada número. caps = texto de cada capítulo.
// manual = { '12': { 19: 'And he prayed' } } para los números que el OCR perdió (verificados a mano en el impreso).
// Si un capítulo llega como arreglo, sus partes son los cortes que trae la transcripción: sirven para afinar y completar.
// Un facsímil marcado { margen: texto, peso, atras } trae los números al margen del renglón: el corte se arrima al comienzo de frase.
function arrimar(L, p, desde, atras) {
  const tras = (re, q) => re.test(L[q - 1] || ''); p = Math.max(p, desde);
  if (p === 0 || tras(/[.,;:?!]['’"”)\]]*$/, p) && /^[^\p{L}]*\p{Lu}/u.test(L[p] || '')) return p;
  if (atras) for (let q = p - 1; q >= Math.max(desde, p - 3); q--) if (q === 0 || tras(/[.?!;:]['’"”)\]]*$/, q)) return q; // «… And | 4 they came»: la frase abrió al final del renglón anterior
  for (const re of [/[.?!]['’"”)\]]*$/, /[;:]['’"”)\]]*$/, /,['’"”)\]]*$/]) for (let q = p; q <= p + 24 && q < L.length; q++) if (tras(re, q)) return q;
  return -1;
}
async function numerar(id, caps0, facsimiles, manual = {}) {
  const caps = caps0.map((t) => [].concat(t).join(' '));
  const propios = caps0.map((t) => { const P = []; let n = 0; if (Array.isArray(t)) for (const x of t) { if (n) P.push(n); n += x.split(/\s+/).filter(Boolean).length; } return P; });
  const A = [], ini = []; caps.forEach((t, c) => { ini.push(A.length); t.split(/\s+/).filter(Boolean).forEach((w) => A.push({ c: w, n: norma(w), cap: c })); }); ini.push(A.length);
  const Ai = A.map((x, i) => ({ ...x, i })).filter((x) => x.n && !/^\d+$/.test(x.n));
  const votos = caps.map(() => new Map()); let mejor = 0;
  for (const fac0 of facsimiles) {
    const alMargen = typeof fac0 !== 'string', fac = alMargen ? fac0.margen : fac0;
    const B = []; let num = []; for (const w of sinGuion(fac).split(/\s+/)) {
      const m = /^["“”‘'(\[*†^■]*([\dlIO]{1,3}|[iloOgIS\d]{1,3}(?=\.))[.,:;]?$/.exec(w); const k = m && +m[1].replace(/[lIi]/g, '1').replace(/[Oo]/g, '0').replace(/g/g, '9').replace(/S/g, '8'); // «lo.» = 10, «g.» = 9, «ii.» = 11
      const par2 = /^(\d{1,2})[,.](\d{1,2})[.,]?$/.exec(w); if (par2 && +par2[2] === +par2[1] + 1) { num.push(+par2[1], +par2[2]); continue; }
      if (m && k > 0 && k < (alMargen ? 400 : 100) && !/^[I]$/.test(w)) { num.push(k); continue; }
      const n = norma(w); if (!n || /^\d+$/.test(n)) continue; B.push({ c: w, n, num }); num = [];
    }
    const par = alinear(Ai, B); mejor = Math.max(mejor, par.size / Ai.length); const inv = new Map([...par].map(([a, b]) => [b, a]));
    B.forEach((b, j) => {
      if (!b.num.length) return; let d = 0; while (d < 5 && !inv.has(j + d)) d++; if (!inv.has(j + d)) return;
      let a = inv.get(j + d); while (d > 0 && a > 0 && !par.has(a - 1)) { a--; d--; }
      let p = Ai[a].i; const cap = A[p].cap;
      if (alMargen) { const W = A.slice(ini[cap], ini[cap + 1]).map((x) => x.c); let q = p - ini[cap]; for (const k of b.num) { q = arrimar(W, q, 0, fac0.atras); if (q < 0) return; const key = k + '@' + (ini[cap] + q); votos[cap].set(key, (votos[cap].get(key) || 0) + (fac0.peso || 1)); q++; } return; }
      for (const k of b.num) { const key = k + '@' + p; votos[cap].set(key, (votos[cap].get(key) || 0) + 1 + (inv.has(j) ? 0.5 : 0)); }
    });
  }
  cotejos.push(id + ': ' + (100 * mejor).toFixed(1) + '% de las palabras calza en orden con el impreso');
  if (mejor < 0.8) throw new Error(id + ': solo ' + (100 * mejor).toFixed(1) + '% calza; no es esa traducción o el OCR no sirve');
  return caps.map((_, c) => {
    const L = A.slice(ini[c], ini[c + 1]).map((x) => x.c); const fijos = [];
    for (const [k, frase] of Object.entries(manual[c + 1] || {})) { if (frase === null) { fijos.push([+k, -1]); continue; } const f = frase.split(/\s+/).map(norma); let p = L.findIndex((w, i) => f.every((z, q) => norma(L[i + q] || '') === z)); if (p < 0) throw new Error(id + ' ' + (c + 1) + ':' + k + ' no encuentro «' + frase + '»'); fijos.push([+k, p]); }
    const C = [...votos[c]].map(([k, w]) => { const [n, p] = k.split('@').map(Number); return { n, p: p - ini[c], w }; }).filter((x) => x.n > 1 && x.p > 0 && !fijos.some(([n]) => n === x.n)).concat(fijos.filter(([, p]) => p >= 0).map(([n, p]) => ({ n, p, w: 99 }))).sort((x, y) => x.p - y.p || x.n - y.n);
    // cadena más larga de números que suben junto con la posición; salto grande de número cuesta
    const M = C.map(() => 0), de = C.map(() => -1); let fin = -1;
    C.forEach((x, i) => { M[i] = x.w - Math.min(3, (x.n - 2) * 0.35); for (let j = 0; j < i; j++) if (C[j].n < x.n && C[j].p < x.p) { const g = M[j] + x.w - Math.min(3, (x.n - C[j].n - 1) * 0.35); if (g > M[i]) { M[i] = g; de[i] = j; } } if (fin < 0 || M[i] > M[fin]) fin = i; });
    const cad = []; for (let i = fin; i >= 0; i = de[i]) cad.unshift(C[i]);
    const P = propios[c], usado = (p) => cad.some((x) => x.p === p);
    cad.forEach((x, i) => { if (x.w < 99 && !P.includes(x.p) && !/[.!?:;,—"”’')\]]$/.test(L[x.p - 1])) { const q = P.filter((p) => Math.abs(p - x.p) <= 12 && !usado(p) && p > (cad[i - 1]?.p ?? 0) && p < (cad[i + 1]?.p ?? 1e9)).sort((a, b) => Math.abs(a - x.p) - Math.abs(b - x.p))[0]; if (q) x.p = q; } });
    for (let i = 0; i < cad.length; i++) { const a = cad[i - 1] || { n: 1, p: 0 }, f = cad[i].n - a.n - 1; if (!f) continue; const q = P.filter((p) => p > a.p && p < cad[i].p); if (q.length === f) cad.splice(i, 0, ...q.map((p, k) => ({ n: a.n + 1 + k, p, w: 0 }))); }
    const sobra = P.filter((p) => !usado(p)); if (sobra.length) avisos.push(id + ' ' + (c + 1) + ': cortes de la transcripción que el impreso no confirma: ' + sobra.map((p) => { const a = cad.filter((x) => x.p < p).at(-1); return 'tras ' + (a?.n ?? 1) + ' «' + L.slice(p - 4, p).join(' ') + ' | ' + L.slice(p, p + 6).join(' ') + '»'; }).join('; '));
    const v = [], cort = [{ n: 1, p: 0 }, ...cad]; cort.forEach((x, i) => { if (i && x.n > cort[i - 1].n + 1) avisos.push(id + ' ' + (c + 1) + ': faltan ' + rango(cort[i - 1].n + 1, x.n - 1).join(',') + ' dentro de «' + L.slice(cort[i - 1].p, x.p).join(' ') + '»'); v[x.n - 1] = limpio(L.slice(x.p, cort[i + 1]?.p).join(' ')); if (i && !/[.!?:;,—"”’')\]]$/.test(L[x.p - 1])) avisos.push(id + ' ' + (c + 1) + ':' + x.n + ' corte raro: ' + L.slice(x.p - 5, x.p).join(' ') + ' | ' + L.slice(x.p, x.p + 5).join(' ')); });
    return Array.from(v, (x) => x ?? '');
  });
}
const cotejos = [];

const avisos = [];
// Erratas de la transcripción, vistas con la lista de palabras que no salen en ninguna otra fuente.
const ERRATAS = { AHI: [[1, 10, 'at my heath', 'at my death'], [2, 9, 'Woe o thee', 'Woe to thee'], [2, 45, 'of a n with', 'of a man with'], [3, 10, 'and brought up and', 'and brought him up and'], [3, 40, 'swordsman and go', 'swordsman and to go'], [4, 30, 'appeared fore thee', 'appeared before thee'], [5, 1, 'took rest', 'took a rest'], [5, 2, 'himself his gayest', 'himself in his gayest'], [5, 6, 'understood its', 'understood all its'], [5, 27, 'and I a little', 'and I am a little'], [5, 34, 'the kin I thou', 'the king! thou'], [6, 9, 'build as a castle', 'build us a castle'], [6, 22, 'said to him, my lord', 'said to him, ‘O my lord'], [7, 6, 'from the ware', 'from the snare'], [7, 8, 'and it add me to-day and to-morrow', 'and it said to her, “Eat of me to-day and take thy fill, and to-morrow'], [7, 9, 'thou hast been to who saw', 'thou hast been to me like a man who saw'], [7, 9, 'poured it on him', 'poured it upon him']], '1CL': [[20, 6, "it's", 'its'], [59, 3, 'scanest', 'scannest']], IGE: [[1, 1, 'plentitude', 'plenitude']], IGF: [[7, 1, 'for knoweth', 'for it knoweth']], MPL: [[1, 2, 'lookingonly', 'looking only']], '2BA': [[6, 3, 'overthe', 'over the'], [24, 3, 'knowsthe', 'knows the'], [61, 1, 'thcu', 'thou']], SAN: [[18, 1, 'widwife', 'midwife'], [19, 2, 'widwife', 'midwife']], T11: [[13, 9, 'strightway', 'straightway']] };
const guardar = async (id, en, orig) => {
  if (orig) {
    const a = en.map((c) => c.length).join(), b = orig.map((c) => c.length).join();
    if (a !== b) throw new Error(`${id}: el original no tiene los mismos cortes\n${a}\n${b}`);
    await writeFile(join(SAL, id + '.orig.json'), JSON.stringify(orig));
  }
  // «of'Eldâ»: los nombres que empiezan por ayin (’) perdían el espacio de antes
  en = en.map((c) => c.map((v) => v.replace(/(\p{Ll}{2,}|\ba)(['’])(?=\p{Lu}\p{Ll})/gu, '$1 $2')));
  if (ERRATAS[id]) en = parchar(id, en, ERRATAS[id]);
  await writeFile(join(SAL, id + '.en.json'), JSON.stringify(en));
  console.log(id, en.length, 'capítulos', en.reduce((a, c) => a + c.length, 0), 'versículos', orig ? '(con original)' : '');
};

// ---------- 1 Enoc: Charles 1917, Project Gutenberg 77935 ----------
async function enoc() { // traducción de R. H. Charles, 1917 (Gutenberg 77935)
  let t = await texto('https://www.gutenberg.org/cache/epub/77935/pg77935-images.html', 'gut77935.html');
  const a = t.lastIndexOf('<div class="chapter">', t.indexOf('The words of the blessing of Enoch'));
  t = t.slice(a, t.indexOf('Printed in Great Britain by', a));
  const viaje = t.indexOf('THE PARABLES.'); // hasta aquí (caps. 1-36) hay dos columnas: etíope y fragmento griego; se deja la del etíope
  t = t.slice(0, viaje).replace(/<p class="c019">[\s\S]*?<\/p>/g, ' ') + t.slice(viaje);
  t = t.replace(/\[(?:<[^>]+>|\s)*Only(?:(?!Edd)[\s\S]){0,400}Edd\.(?:<[^>]+>|\s)*\]/, ' ') // nota de los editores
    .replace(/<p class="c018"><abbr class="spell">E?<\/abbr>E?<\/p>/g, ' ')
    .replace(/<span class="pageno"[^>]*>\d+<\/span>/g, '')
    .replace(/<h3[^>]*><abbr[^>]*>XCI\.<\/abbr> 12-17[\s\S]*?<\/h3>/, ' @91@ ')
    .replace(/<h[2-4][\s\S]*?<\/h[2-4]>/g, ' ')
    .replace('1. The first Parable.', '@38@ 1. The first Parable.')
    .replace(/<abbr title="[^"]*">([IVXLC]+)(?:\.<\/abbr>|<\/abbr>\.)/g, (_, r) => ` @${romano(r)}@ `);
  t = plano(t).replace(/\s+/g, ' ');
  const trozos = t.split(/@(\d+)@/); const cap = {};
  for (let i = 1; i < trozos.length; i += 2) (cap[+trozos[i]] ||= []).push(trozos[i + 1]);
  // Charles pone 91:12-17 (últimas tres semanas) en medio del cap. 93: se devuelve cada parte a su capítulo.
  const [c91, semanas] = cap[91];
  const m = /\s11\.\s/.exec(semanas); const v17 = m ? semanas.slice(0, m.index) : semanas; if (m) cap[93].push(semanas.slice(m.index));
  const i18 = /\s18\.\s/.exec(c91);
  cap[91] = [c91.slice(0, i18.index), v17, c91.slice(i18.index)];
  // En 5, 39, 51, 89, 90, 91 y 106 Charles reordena medios versículos («7c», «6 b»): se juntan por su número y letra.
  const porEtiqueta = (t) => {
    const p = (" " + t).split(/(?:\s|(?<=\s\[))(?:(\d+) ?)?(?:([a-k]))?\. (?=[A-Z⌜‹\[†‘(])/); const L = []; let n = 1;
    for (let i = 1; i < p.length; i += 3) { n = +(p[i] || n); L.push([n, p[i + 1] || 'a', p[i + 2]]); }
    L.forEach((x, i) => { if (/\[$/.test(p[i * 3])) { x[2] = '[' + x[2]; const a = L[i - 1]; if (a) a[2] = a[2].replace(/\[$/, ''); } });
    const v = []; for (const [k, , x] of L.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))) v[k - 1] = limpio((v[k - 1] || '') + ' ' + x);
    return Array.from(v, (x) => x ?? '');
  };
  const en = rango(1, 108).map((n) => [5, 39, 51, 89, 90, 91, 106].includes(n) ? porEtiqueta(cap[n].join(' ')) : partirEnOrden(cap[n].join(' '), undefined, avisos, 'ENO ' + n));
  en[70][12] = en[70][12].replace('(as in 463)', '(as in 46:3)'); // era un 3 volado
  await guardar('ENO', en);
}

// ---------- Salmos de Salomón: helloao eng_abt ----------
async function salmosSalomon() {
  const j = JSON.parse(await texto('https://bible.helloao.org/api/eng_abt/complete.json', 'eng_abt.json'));
  if (!j.translation.license?.publicDomain) throw new Error('eng_abt ya no declara dominio público');
  const en = j.books.find((b) => b.id === 'PSS').chapters.map((c) => {
    const v = [];
    for (const x of c.chapter.content) if (x.type === 'verse') v[x.number - 1] = limpio(x.content.map((y) => typeof y === 'string' ? y : y.text || ' ').join(' '));
    return Array.from(v, (x) => x || '');
  });
  await guardar('PSS', en);
}

// ---------- Padres apostólicos: inglés de Lightfoot (earlychristianwritings.com) y griego de Open Apostolic Fathers ----------
// [página inglesa, archivo griego, uniones]. Uniones: donde las dos ediciones numeran distinto se juntan versículos
// vecinos para que inglés y griego queden con los mismos cortes: capítulo → [tamaños en inglés, tamaños en griego].
const u = (n) => Array(n).fill(1);
const PADRES = {
  '1CL': ['1clement', '001-i_clement', { 5: [0, [1, 1, 1, 1, 2, 1]], 8: [[1, 2, 1, 1, 1], 0], 15: [0, [1, 1, 1, 1, 1, 2]], 18: [[...u(10), 2, 1, 1], [1, 1, 2, 2, 1, 1, 1, 2, 1, 1, 2, 1, 1]], 44: [0, [1, 2, 1, 1, 1]], 50: [0, [1, 2, 1, 1, 1, 1]] }],
  '2CL': ['2clement', '002-ii_clement', {}],
  IGE: ['ignatius-ephesians', '003-ignatius-ephesians', {}],
  IGM: ['ignatius-magnesians', '004-ignatius-magnesians', {}],
  IGT: ['ignatius-trallians', '005-ignatius-trallians', { 11: [0, [2]] }],
  IGR: ['ignatius-romans', '006-ignatius-romans', {}],
  IGF: ['ignatius-philadelphians', '007-ignatius-philadelphians', {}],
  IGS: ['ignatius-smyrnaeans', '008-ignatius-smyrnaeans', {}],
  IGP: ['ignatius-polycarp', '009-ignatius-polycarp', {}],
  PCP: ['polycarp', '010-polycarp-philippians', {}],
  DID: ['didache', '011-didache', {
    1: [[1, 4, 3, 5, 8, 2], 0], 2: [[1, 1, 1, 2, 1, 2, 1], 0], 3: [[1, 2, 2, 2, 2, 2, 1, 1, 2, 1], 0], 4: [[2, 1, 2, 1, 1, 1, 2, 2, 1, 2, 1, 1, 2, 2], 0], 5: [[2, 4], 0], 6: [[1, 2, 3], 0], 7: [[2, 2, 1, 2], 0],
    8: [[2, 8, 1], 0], 9: [[1, 3, 3, 2, 3], 0], 10: [[1, 2, 2, 2, 3, 4, 1], 0], 11: [[1, 2, 1, 1, 2, 2, 2, 2, 2, 1, 3, 2], 0], 12: [[2, 2, 1, 1, 2], 0], 13: [[1, 1, 2, 1, 1, 1, 1], 0], 14: [[1, 1, 3], 0], 15: [[2, 2, 2, 1], 0], 16: [[3, 2, 1, 4, 2, 2, 2, 1], 0],
  }],
  BRN: ['barnabas', '012-barnabas', { 1: [0, [...u(6), 2]], 9: [0, [1, 2, ...u(6)]] }],
  HER: ['shepherd', '013-shepherd', { 39: [0, [...u(7), 2, 1, 1, 1]], 67: [0, [...u(9), 2, 2, ...u(5)]], 70: [0, [1, 1, 2, 1, 1]] }],
  MPL: ['martyrdompolycarp', '014-martyrdom', { 22: [[1, 2, 1, 3], [1, 1, 1, 6]] }],
  DGN: ['diognetus', '015-diognetus', {}],
};
const padre = (id) => async () => {
  const [pag, gr, uniones] = PADRES[id]; const hermas = id === 'HER';
  let h = await texto('https://www.earlychristianwritings.com/text/' + pag + '-lightfoot.html', 'ecw-' + pag + '.html', 'windows-1252');
  if (!/Lightfoot/i.test(h)) throw new Error('la página no dice Lightfoot');
  h = h.slice(h.indexOf('id="infolayer"')); h = h.slice(0, h.search(/Go to the\s+(<[^>]+>|\s)*Chronological List/i) >>> 0);
  let s = plano(h).replace(/®[^¯]*¯/g, ' ').replace(/\b11:7 but if/, '\n11:7 but if').replace('Thou shalt not withhold thy hand from thy son', '\n4:12 $&').replace(/CHAPTER(?: \d+(?![:\d]))?/g, '\n').replace(/&gt;?|>/g, '');
  if (id === 'DGN') s = s.replace(/(^|\n| )2:([3-9]) (?=[\s\S])/g, (m, a, n, i) => (i > s.indexOf('\n7:2 ') ? a + '7:' + n + ' ' : m));
  // Marcas que en la transcripción están corridas respecto a la numeración corriente.
  if (id === 'DID') s = s.replace('thou shalt not\nperjure', 'thou shalt not perjure').replace(/thou shalt not\s+perjure thyself/, '\n2:3 $&').replace(/thou shalt not\s+be double-minded/, '\n2:4 $&');
  if (id === 'IGS') s = s.replace(/\n7:1 (?=They therefore)/, ' ').replace(/They\s+abstain\s+from\s+eucharist/, '\n7:1 $&');
  if (id === 'BRN') s = s.replace(/\n\S* ?16:9(?=\s+How\? Understand)/, ' ').replace(/How\?\s+The\s+word\s+of\s+[Hh]is\s+faith/, '\n16:9 $&');
  const p = s.split(/(?:^|\s)(?:[12]?[A-Z][A-Za-z.]+ )?(prologue|\d+(?:\[\d+a?\])?a?)(?::|(?<=prologue)(?=\n))(\d*)(?=\s)/);
  const E = []; let cur = null, ant = 0, pro = '';
  for (let i = 1; i < p.length; i += 3) {
    const c = p[i].replace(/a$/, ''), v = +p[i + 1]; const x = limpio(p[i + 2].replace(/\n(Vision|Mandate|Parable|Similitude|Parables Which He Spake)[^\n]{0,40}(?=\n|$)/g, ' ').replace(/[{}*_]/g, '').replace(/\.{3}\s*The Shepherd of Hermas\s*$/, '').replace(/\s*--\s*/g, '—'));
    if (c === 'prologue' || c === '0') { pro = x; continue; }
    if (hermas ? v === 1 && ant !== 0 || !cur : !cur || cur.c !== c) E.push(cur = { c, v: [] });
    cur.v.push(x); ant = v;
  }
  const G = []; cur = null; let proG = '';
  for (const l of (await texto('https://raw.githubusercontent.com/jtauber/apostolic-fathers/master/texts/' + gr + '.txt', 'gr-' + gr + '.txt')).split('\n')) {
    const m = /^(\S+)\s+(.*)/.exec(l); if (!m) continue; const k = m[1].split('.');
    if (hermas && k[1] === '0' || k[0] === 'SB') continue; // rótulos y firma final del manuscrito
    if (k[0] === '0') { proG = id === 'DID' ? '' : m[2]; continue; } // saludo
    const c = k[0] === 'EP' ? cur.c : k.slice(0, -1).join('.');
    if (!cur || cur.c !== c) G.push(cur = { c, v: [] });
    cur.v.push(limpio(m[2]));
  }
  if (E.length !== G.length) throw new Error(id + ': capítulos ' + E.length + ' inglés, ' + G.length + ' griego');
  // El inglés electrónico trae retoques de 1990: se devuelve al texto impreso de 1891.
  const fac = await ocr('a590752000clemuoft');
  const cot = await cotejar(id, E.map((c) => c.v), fac); E.forEach((c, i) => { c.v = cot[i]; });
  const en = E.map((c, i) => uniones[i + 1]?.[0] ? agrupar(c.v, uniones[i + 1][0]) : c.v), or = G.map((c, i) => uniones[i + 1]?.[1] ? agrupar(c.v, uniones[i + 1][1]) : c.v);
  if (id === 'HER') en[113].push(en[113].pop().replace(/\W*The Shepherd of Hermas\W*$/, '.'));
  if (pro) en[0][0] = pro + ' ' + en[0][0]; // el saludo no tiene número: va delante de 1:1 en los dos idiomas
  if (proG) or[0][0] = proG + ' ' + or[0][0];
  if (!!pro !== !!proG) avisos.push(id + ': saludo solo en un idioma');
  await guardar(id, en, or);
};

// ---------- Libro de Jaser (1840): Wikisource, transcrito del facsímil ----------
async function jaser() {
  const en = [];
  for (const n of rango(1, 91)) {
    const h = await wiki('Sefer Ha-yashar, or, the Book of Jasher (1840)/Chapter ' + n, 'ws-jasher-' + n + '.json');
    const t = plano(h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/>(\d+)((?:<\/(?:span|sup|b|a)>)+)/g, '> $1$2 ').replace(/<ol class="references[\s\S]*?<\/ol>|<sup[^>]*class="reference[\s\S]*?<\/sup>/g, ''));
    const t2 = t.slice(t.lastIndexOf('Chapter ' + n) + 8 + String(n).length).replace(/(^|\s)0 (?=[a-zL])/g, '$1O '); // «0 Lord» era una O mal transcrita
    const i1 = t2.search(/(^|\s)1\.?\s+(?=[A-Z“"])/); if (i1 < 0) throw new Error('JSR ' + n + ' sin versículo 1');
    en.push(partirEnOrden(t2.slice(i1), (k) => new RegExp('(?:^|\\s)' + k + '\\.?(?=\\s+["“‘(\\[]?[A-Za-z])'), avisos, 'JSR ' + n));
  }
  // residuos de la reimpresión que no son del libro
  en[72][47] = en[72][47].replace(/ \[Book of Jasher Referred[\s\S]*$/, ''); en[90][16] = en[90][16].replace(/ THE END$/, '');
  await guardar('JSR', en);
}

// ---------- Jubileos: R. H. Charles (SPCK, 1917). Texto de Sefaria; versículos según el impreso ----------
async function jubileos() {
  const caps = [];
  for (const n of rango(1, 50)) caps.push((await sefaria('Book_of_Jubilees', n, 'The Book of Jubilees, trans. R. H. Charles. London [1917]', 'sef-jub-' + n + '.json')).join(' ').replace(/A\.M\. \(A\.M\. = Anno Mundi\) /, ''));
  await guardar('JUB', await numerar('JUB', caps, [await ocr('bookofjubileesor01char'), await ocr('bookofjubileesor00char')], JUB_A_MANO));
}
const JUB_A_MANO = { 3: { 17: 'And after the completion of the seven years' }, 37: { 5: 'And they said unto him', 19: 'And thou dost hate me' }, 43: { 25: null, 26: null, 27: null } };

// ---------- Testamentos de los Doce Patriarcas: R. H. Charles (1908; SPCK 1917). Doce libros, T01 a T12 ----------
const TESTAMENTOS = {
  T01: ['Reuben_the_First_born_Son_of_Jacob_and_Leah', 7], T02: ['Simeon_the_Second_of_Jacob_and_Leah', 9], T03: ['Levi_the_Third_Son_of_Jacob_and_Leah', 19],
  T04: ['Judah_the_Fourth_Son_of_Jacob_and_Leah', 26], T05: ['Issachar_the_Fifth_Son_of_Jacob_and_Leah', 7], T06: ['Zebulun_the_Sixth_Son_of_Jacob_and_Leah', 10],
  T07: ['Dan_the_Seventh_Son_of_Jacob_and_Bilhah', 7], T08: ['Naphtali_the_Eighth_Son_of_Jacob_and_Bilhah', 9], T09: ['Gad_the_Ninth_Son_of_Jacob_and_Zilpah', 8],
  T10: ['Asher_the_Tenth_Son_of_Jacob_and_Zilpah', 8], T11: ['Joseph_the_Eleventh_Son_of_Jacob_and_Rachel', 20], T12: ['Benjamin_the_Twelfth_Son_of_Jacob_and_Rachel', 12],
};
const TEST_PARCHES = { T11: [[19, 1, 'me vision', 'the vision']], T12: [[10, 1, 'a wake', 'awake'], [9, 1, 'among, you', 'among you']] };
const TEST_A_MANO = { T06: { 4: { 4: 'till he was sold to the Ishmaelites' } }, T04: { 24: { 4: '[This Branch of God', 5: 'Then shall the sceptre', 6: 'And from it shall grow' } } };
// La transcripción omite pasajes entre corchetes (glosas cristianas, según Charles) y al final de Benjamín sigue otra
// recensión. Se reponen aquí, copiados a mano del impreso de 1917 (archive.org testamentsoftwel00char): [cap, tras esto, va esto].
const TEST_REPONER = {
  T02: [[6, 'because of his marvellous works', ', [Because God hath taken a body and eaten with men and saved men]'], [7, 'from Judah as it were a King', ' [God and man]']],
  T03: [[10, 'in the end of the ages', ' [against the Saviour of the world, Christ, acting godlessly],'], [14, 'transgressions of the chief priests', ' [who shall lay their hands upon the Saviour of the world]'], [16, 'the words of the faithful shall ye abhor.', ' [And a man who reneweth the law in the power of the Most High, ye shall call a deceiver; and at last ye shall rush (upon him) to slay him, not knowing his dignity, taking innocent blood through wickedness upon your heads].'], [16, 'in pity shall receive you', ' [through faith and water]'], [17, 'shall be perfect with the Lord', ', [and in the day of his gladness shall he arise for the salvation of the world]'], [8, 'after the fashion of the Gentiles', ' [to all the Gentiles]'], [18, 'shall rest upon him', ' [in the water]']],
  T04: [[24, 'His commandments first and last.', ' [This Branch of God Most High, And this Fountain giving life unto all.]']],
  T07: [[5, 'shall be in the midst of it', ' [living amongst men]'], [5, 'Israel shall reign over it', ' [in humility and in poverty; and he who believeth on Him shall reign amongst men in truth]'], [6, 'impart to your children', ' [that the Saviour of the Gentiles may receive you; for he is true and long-suffering, meek and lowly, and teacheth by his works the law of God]']],
  T08: [[8, 'shall God appear', ' [dwelling among men]']],
  T10: [[7, 'coming Himself', ' [as man, with men eating and drinking],'], [7, 'save Israel and all the Gentiles', ' [God speaking in the person of man]']],
  T11: [[19, 'a help to the bulls wholly.', ' And I saw in the midst of the horns a virgin [wearing a many-coloured garment, and from her] went forth a lamb; and on his right (was as it were a lion; and) all the beasts and all the reptiles rushed (against him), and the lamb overcame them and destroyed them. And the bulls rejoiced because of him, and the cow [and the harts] exulted together with them.']],
  T12: [[3, 'kissed him for two hours', ', saying: In thee shall be fulfilled the prophecy of heaven [concerning the Lamb of God, and Saviour of the world], that a blameless one shall be delivered up for lawless men, and a sinless shall die for ungodly men [in the blood of the covenant, for the salvation of the Gentiles and of Israel, and shall destroy Beliar and his servants]'], [9, 'visitation of an only begotten prophet.', ' [And He shall enter into the [first] temple, and there shall the Lord be treated with outrage, and He shall be lifted up upon a tree. And the veil of the temple shall be rent, and the Spirit of God shall pass on to the Gentiles as fire poured forth. And He shall ascend from Hades and shall pass from earth into heaven. And I know how lowly He shall be upon earth, and how glorious in heaven.]'], [10, 'worshipping the King of heaven', ', [Who appeared upon earth in the form of a man in humility. And as many as believe on Him on the earth shall rejoice with Him]'], [10, 'some unto glory and some unto shame.', ' And the Lord shall judge Israel first, for their unrighteousness; [for when He appeared as God in the flesh to deliver them they believed Him not]. And then shall He judge all the Gentiles, [as many as believed Him not when He appeared upon earth]. And He shall convict Israel through the chosen ones of the Gentiles, even as he reproved Esau through the Madianites, who deceived their brethren, [so that they fell into fornication, and idolatry; and they were alienated from God,] becoming therefore children in the portion of them that fear the Lord.']],
};
const TEST_CAPITULO = { T12: {
  2: ['And when I went into Egypt, to Joseph, and my brother recognised me, he said unto me: What did they tell my father when they sold me?', "And I said unto him, They dabbled thy coat with blood and sent it, and said: Know whether this be thy son's coat?", 'And he said unto me: Even so, brother, when they had stripped me of my coat they gave me to the Ishmaelites, and they gave me a loin cloth, and scourged me, and bade me run.', 'And as for one of them that had beaten me with a rod, a lion met him and slew him.', 'And so his associates were affrighted.'],
  11: ['And I shall no longer be called a ravening wolf on account of your ravages, but [a worker of the Lord distributing food to them that work what is good.', 'And there shall arise in the latter days] one beloved of the Lord, [of the tribe of Judah and Levi, a doer of His good pleasure in his mouth, [with new knowledge enlightening the Gentiles].', 'Until the consummation of the age shall he be in the synagogues of the Gentiles, and among their rulers, as a strain of music in the mouth of all.', 'And he shall be inscribed in the holy books, both his work and his word, and he shall be a chosen one of God for ever.', 'And through them he shall go to and fro as Jacob my father, saying: He shall fill up that which lacketh of thy tribe].'],
  12: ['And when he had said these things he stretched out his feet,', 'And died in [a beautiful] and good sleep.', 'And his sons did as he had enjoined them, and they took up his body and buried it in Hebron with his fathers.', 'And the number (of the days) of his life were a hundred and twenty-five years.'],
} };
async function testamento(id) {
  const [nodo, n] = TESTAMENTOS[id];
  const t = await sefaria('The_Testaments_of_the_Twelve_Patriarchs', nodo, 'Testaments of the Twelve Patriarchs, R. H. Charles,1908', 'sef-test-' + id + '.json');
  if (t.length !== n) throw new Error(id + ': ' + t.length + ' capítulos, se esperaban ' + n);
  for (const [c, tras, va] of TEST_REPONER[id] || []) {
    const k = t[c - 1].findIndex((v) => v.includes(tras)); if (k < 0) { if (va) avisos.push(id + ' ' + c + ': no encuentro dónde reponer tras «' + tras + '»'); continue; }
    if (va) t[c - 1][k] = t[c - 1][k].replace(tras, () => tras + va).replace('],,', '],').replace(/\]\s*,\s*,/, '],');
  }
  for (const [c, vs] of Object.entries(TEST_CAPITULO[id] || {})) t[c - 1] = vs;
  const en = await numerar(id, t, [await ocr('testamentsoftwel00char')], TEST_A_MANO[id]);
  t.forEach((c, i) => { if (c.length !== en[i].length) avisos.push(id + ' ' + (i + 1) + ': Sefaria trae ' + c.length + ' versículos, el impreso ' + en[i].length); });
  await guardar(id, parchar(id, en, TEST_PARCHES[id] || []));
}

// Arreglos puntuales, verificados en el impreso: [capítulo, versículo, dice, debe decir].
const parchar = (id, en, lista) => { for (const [c, v, a, b] of lista) { const t = en[c - 1]?.[v - 1]; if (a instanceof RegExp ? !a.test(t || '') : !t?.includes(a)) { avisos.push(id + ' ' + c + ':' + v + ' no trae «' + a + '»'); continue; } en[c - 1][v - 1] = limpio(t.replace(a, () => b)); } return en; };

// ---------- 2 Enoc (Secretos de Enoc, eslavo): versión larga, traducción de Nevill Forbes en Charles, APOT II (1913) ----------
async function enoc2() {
  const t = plano((await wiki('The Forgotten Books of Eden/The Book of the Secrets of Enoch', 'ws-2enoc.json')).replace(/<style[\s\S]*?<\/style>/g, '')).replace(/\[edit\]/g, '');
  const p = t.split(/\nChapter (\d+)(?=\n)/).slice(1); const caps = [];
  for (let i = 0; i < p.length; i += 2) caps[+p[i] - 1] = partirEnOrden(p[i + 1], (k) => new RegExp('(?:^|\\n)' + k + '\\.? (?=\\S)'), avisos, '2EN ' + p[i]);
  // Platt (1928) reimprimió el texto de Forbes con glosas propias entre paréntesis que no están en el libro de 1913.
  caps.forEach((c) => c.forEach((v, k) => { c[k] = limpio(v.replace(/ ?\((spiritual|physical|Satan|Methuselah|Eve|transfigured|which is called|the existing|in a moment of eternity|spirits|gently|judge)\)/g, '').replace(/\(were ?\)/, '(were) ')); }));
  caps[0][3] = caps[0][3].replace('On the first day of the month', 'On the first day of the first month');
  const en = await cotejar('2EN', caps, await ocr('cuaapocryphaandp00char'), true);
  parchar('2EN', en, [[24, 2, '(that) you see', '(that) thou seest'], [28, 3, '(your)', '(thy)'], [33, 2, 'that you have understood', 'that thou hast understood'], [33, 10, 'your handwriting', 'the handwriting'], [33, 11, 'your fathers', 'thy fathers'], [37, 2, 'your face', 'thy face'], [56, 1, 'that you may bless', 'that thou mayst bless'], [62, 3, 'is al]', 'is all'], [64, 4, '(may) you (be) blessed', 'be thou blessed'], [64, 5, 'For you shalt', 'For thou shalt']]);
  await guardar('2EN', en);
}

// ---------- 2 Baruc (Apocalipsis siríaco): R. H. Charles, APOT II (1913); versículos según la edición SPCK (1918) ----------
async function baruc2() {
  let t = plano(await texto('https://www.pseudepigrapha.com/pseudepigrapha/2Baruch.html', 'pse-2Baruch.html', 'windows-1252'));
  t = t.slice(t.indexOf('SON OF NERIAH\n'), t.search(/\nHTML Layout/));
  // 12-14: la guía intercala el fragmento griego de Oxirrinco (versículos «1a», «2a»…); solo interesa el siríaco.
  t = t.replace(/OXYRHYNCHUS GREEK FRAGMENT\s+(from Grenfell[^\n]*)?(Recto)?/g, ' ').replace(/Chapter 1[234]a/g, ' ').replace(/(^|\s)\d{1,2}a (?:[^\d]|\d(?!\d* ))*?(?=\s\d{1,2} |\n\d+[:-]|\nChapter)/g, ' ').replace(/(\s)44:1-8;[^\n]*/, '$1');
  const p = t.split(/Chapter (\d+)(?=\s)/).slice(1), caps = [];
  for (let i = 0; i < p.length; i += 2) caps[+p[i] - 1] = p[i + 1]
    .replace(/(^|\s)(?:\d+(?::\d+)?)(?:-(?:\d+:)?\d+)?\. [A-Z][^\n]*?(?=\n|$)/g, '$1').replace(/(^|\s)\d{1,2}(?=\s)/g, ' ').replace(/\s+/g, ' ').trim();
  if (caps.length !== 85) avisos.push('2BA: ' + caps.length + ' capítulos');
  const r = (await restaurar('2BA', caps, await APOT2())).map((c) => c[0]);
  const en = await numerar('2BA', r.slice(0, 84), [await ocr('apocalypseofbaru00char'), await ocr('theapocalypseofb00charuoft')], BA2_A_MANO);
  for (const [c, v] of Object.entries(BA2_COLUMNAS)) en[c - 1] = [...v, ...en[c - 1].slice(v.length)];
  parchar('2BA', en, [[56, 12, 'And became he a danger some', 'And some'], [21, 26, / Time needed for its Accomplishment[^]*$/, ''], [83, 9, 'fully good. to', 'fully good.'], [48, 6, 'You care', 'Thou carest'], [45, 2, 'For if you teach', 'For if ye teach'], [54, 3, ': (You)', ': (Thou)'], [78, 5, 'captive-for', 'captive—for'], [78, 5, 'done-in', 'done—in'], [24, 2, 'that you shall see-and', 'that thou shalt see—and'], [15, 4, '-On this', 'On this']]);
  en.push(...BA2_FINAL); await guardar('2BA', en);
}

const BA2_A_MANO = { 13: {}, 63: { 10: 'and the name of the Mighty One was glorified' } };
// Aquí el libro de 1913 imprime dos columnas (siríaco y fragmento griego) y el OCR las mezcla: se toma de la edición SPCK (1918), pp. 42-43.
const BA2_COLUMNAS = {
  12: ['But I will say this as I think; And I will speak against thee, O land, which art prospering.', 'The noonday doth not always burn; Nor do the constant rays of the sun always give light.', 'Do not expect [and hope] that thou wilt always be prosperous and rejoicing; And be not greatly uplifted and boastful;', 'For assuredly in its own season wrath will awake against thee, Which now in long-suffering is held in as it were by reins.', 'And when I had said these things, I fasted seven days.'],
  13: ['And it came to pass after these things, that I, Baruch, was standing upon Mount Zion, and lo! a voice came from the height and said unto me:', '"Stand upon thy feet, Baruch, and hear the word of the mighty God.', 'Because thou hast been astonied at what hath befallen Zion, thou shalt therefore be assuredly preserved to the consummation of the times, that thou mayst be a testimony.', "So that, if ever those prosperous cities say: 'Why hath the mighty God brought upon us this retribution?'", "Say thou to them, thou and those like thee who shall have seen this evil: '(This is the evil) and retribution which is coming upon you and upon your people in its (destined) time, that the nations may be thoroughly smitten.'", 'And they shall be in anguish.', "And if they say at that time: 'For how long?'", "Thou shalt say to them: 'Ye who have drunk the strained wine, Drink ye also of its dregs, The judgement of the Lofty One Who hath no respect of persons.'", 'On this account He had before no mercy on His own sons, But afflicted them as His enemies, because they sinned.', 'They were, therefore, chastened then That they might be sanctified.', 'But now, ye peoples and nations, ye are guilty, Because all this time ye have trodden down the earth, And used the creation unrighteously.', 'For I have always benefited you; And ye have always been ungrateful for the beneficence."'],
  14: ['And I answered and said: "Lo! Thou hast shown me the method of the times, and that which shall be after these things, and Thou hast said unto me, that the retribution, which hath been spoken of by Thee, shall come upon the nations.', 'And now I know that those who have sinned are many, and they have lived in prosperity, and departed from the world, but that few nations will be left in those times, to whom those words shall be said which Thou didst say.', 'For what advantage is there in this, or what (evil), worse than what we have seen befall us, are we to expect to see?'],
};
// La transcripción se corta en 85:2. Final copiado a mano de la edición SPCK (1918), pp. 94-96 (archive.org apocalypseofbaru00char).
const BA2_FINAL = [[
  '[Know ye, moreover, that in former times and in the generations of old those our fathers had helpers, righteous men and holy prophets;',
  'Nay, more, we were in our own land, and they helped us when we sinned, and they interceded for us to Him Who made us, because they trusted in their works. And the Mighty One heard their prayer and forgave us.',
  'But now the righteous have been gathered, and the prophets have fallen asleep, and we also have gone forth from the land, and Zion hath been taken from us; and we have nothing now save the Mighty One and His Law.',
  'If, therefore, we direct and dispose our hearts, we shall receive everything that we lost, and much better things than we lost by many times.',
  'For what we have lost was subject to corruption, and what we shall receive shall not be corruptible.',
  'Moreover, also, I have written thus to our brethren to Babylon, that to them also I may attest these very things.',
  'And let all those things aforesaid be always before your eyes, because we are still in the spirit and the power of our liberty.',
  'Again, moreover, the Most High also is long-suffering towards us here. And He hath shown to us that which is to be, and hath not concealed from us what shall befall in the end.',
  'Before, therefore, judgement exact its own, and truth that which is its due, let us prepare our soul, that we may enter into possession of, and not be taken possession of, and that we may hope and not be put to shame, and that we may rest with our fathers, and not be tormented with our enemies.',
  'For the youth of the world is past, and the strength of the creation is already exhausted, and the advent of the times is very short. Yea, they have passed by; and the pitcher is near to the cistern, and the ship to the port, and the course of the journey to the city, and life to (its) consummation.',
  'And, again, prepare your souls, so that when ye sail and ascend from the ship ye may have rest, and not be condemned when ye depart.',
  'For lo! when the Most High shall bring to pass all these things, there shall not be there again a place of repentance, nor a limit to the times, nor a duration for the hours, nor a change of ways, nor place for prayer, nor sending of petitions, nor receiving of knowledge, nor giving of love, nor place of repentance for the soul, nor supplication for offences, nor intercession of the fathers, nor prayer of the prophets, nor help of the righteous.',
  'There there is the sentence of corruption, the way of fire, and the path which bringeth to Gehenna.',
  'On this account there is one Law by One, one age and an end for all who are in it.',
  'Then He will preserve those whom He can forgive, and at the same time destroy those who are polluted with sins.]',
], ['When, therefore, ye receive this my epistle, read it in your congregations with care.', 'And meditate thereon, above all on the days of your fasts.', 'And bear me in mind by means of this epistle, as I also bear you in mind in it, and always fare ye well.'],
['And it came to pass when I had ended all the words of this epistle, and had written it sedulously to its close, that I folded it, and sealed it carefully, and bound it to the neck of the eagle, and dismissed and sent it.']];

// ---------- libros del APOT II (1913) con los números de versículo al margen ----------
const sinNumeros = (t) => t.replace(/(^|\s)[‘'“"(\[]?\d{1,3}(?:,\d{1,2})?[.,]?(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
const pseudo = async (arch) => plano(await texto('https://www.pseudepigrapha.com/pseudepigrapha/' + arch, 'pse-' + arch, 'windows-1252')).replace(/ +(?=[!?;:](?:\s|['"]|$))/g, '').replace(/(^|[\s(‘'“"])0 (?=[A-Z])/g, '$1O ').replace(/\s(?:Translation adapted from|Edited by Wesley|HTML Layout)[\s\S]*$/, '');

// 3 Baruc (griego): H. Maldwyn Hughes
async function baruc3() {
  const t = await pseudo('3Baruch.html'); const i0 = t.search(/(^|\n)1\. 1 Verily/), i1 = t.search(/\n(Copyright|HTML Layout|Translation from|&copy;|©)/);
  const pro = t.slice(0, i0); const prol = pro.slice(pro.search(/A narrative/i)).replace(/(^|\s)[123] /g, ' ');
  const caps = []; let c = 0; for (const l of t.slice(i0, i1 < 0 ? undefined : i1).split('\n')) { if (/^The (First|Second|Third|Fourth|Fifth) Heaven/.test(l)) continue; const m = /^(\d+)\.? (?=1\b)/.exec(l); if (m && +m[1] === c + 1) { caps[c++] = l.slice(m[0].length); } else caps[c - 1] += ' ' + l; }
  if (caps.length !== 17) avisos.push('3BA: ' + caps.length + ' capítulos');
  const g = caps.map(sinNumeros); g[0] = prol + ' ' + g[0]; g[10] = g[10].replace(/ And I saw the commander Michael said[\s\S]*?they stood still\./, ''); // la guía repite un renglón
  const apot = await APOT2(), en = await numerar('3BA', (await restaurar('3BA', g, apot)).map((x) => x[0]), [{ margen: caps.join('\n'), peso: 4 }, ...apot.map((margen) => ({ margen }))], BA3_A_MANO);
  await guardar('3BA', parchar('3BA', en, [[2, 2, 'dorne', 'borne'], [6, 16, 'dtrd', 'bird']]));
}
const BA3_A_MANO = { 2: { 2: 'And he took me and led me to the first', 6: 'But I said, I pray thee', 7: 'And he said to me, These' }, 6: { 5: 'And the angel said to me, This bird', 9: 'and they ran thus', 10: 'And I said, Lord, what is this bird', 11: '(And I said), And what', 12: 'And I said, Does the bird' }, 11: { 2: 'And I said, Lord, is not' } };
// Vida de Adán y Eva y Apocalipsis de Moisés: L. S. A. Wells en el APOT II. La guía abre capítulo con «xii 1 …».
// Capítulos sin rótulo en la guía se abren por su frase; en el impreso el 39 va metido dentro del 37 (nota de Wells).
async function adan(id, arch, manual = {}) {
  const caps = []; let c = 0; let t = (await pseudo(arch)).replace(/\nScanned and Edited by[\s\S]*$/, '').replace(/\s(xxvii 1,2 Thus he spake)/, '\n$1');
  for (const [n, frase] of [['xxxii', "\nAnd Adam answered and said: 'Hear me, my sons."], ['xxxvii', '\nThen Seth and his mother went off']]) if (id === 'ADE') { if (!t.includes(frase)) throw new Error('ADE: no está «' + frase.trim() + '»'); t = t.replace(frase, () => '\n' + n + ' 1 ' + frase.trim()); }
  if (id === 'APM') { const m = /\nxxxix 1[\s\S]*?(?=\nxxxvii\n)/.exec(t); if (!m) throw new Error('APM: el capítulo 39 cambió de sitio'); t = t.replace(m[0], '').replace(/\nxxxvii\n/, '\n').replace(/\nxl 1 /, () => m[0] + '\nxl 1 '); }
  for (const l of t.split('\n')) { const m = /^([ivxl]+)\.? (?=\d|[A-Z'\[(])/.exec(l); if (m && romano(m[1]) > c && romano(m[1]) <= c + 2) { const k = romano(m[1]); if (k > c + 1) avisos.push(id + ': falta el capítulo ' + (c + 1)); c = k; caps[c - 1] = l.slice(m[0].length); } else if (c) caps[c - 1] += ' ' + l; }
  const g = Array.from(caps, (x) => (x ?? '').replace(/(^|\s)1,2(?=\s)/g, '$11')), apot = await APOT2();
  const r = (await restaurar(id, g.map(sinNumeros), apot, { meter: false })).map((x) => x[0]);
  if (id === 'APM') r.forEach((x, i) => { r[i] = x.replace(', and xiii they', ' and they'); });
  await guardar(id, await numerar(id, r, [{ margen: g.join('\n'), peso: 4, atras: id === 'APM' }, ...apot.map((margen) => ({ margen, atras: id === 'APM' }))], manual));
}
// Carta de Aristeas: H. T. Andrews en el APOT II; un solo capítulo con las 322 secciones de siempre
async function aristeas() {
  const t = await pseudo('aristeas.htm'), g = t.slice(t.indexOf('SINCE I have')).replace(/\nScanned and Edited by[\s\S]*$/, '').replace(/\s+/g, ' '), apot = await APOT2();
  const r = (await restaurar('ARI', [sinNumeros(g)], apot, { meter: false, puntos: true })).map((x) => x[0]);
  await guardar('ARI', parchar('ARI', await numerar('ARI', r, [{ margen: g, peso: 2 }, ...apot.map((margen) => ({ margen }))], ARI_A_MANO), ARI_PARCHES.map(([v, a, b]) => [1, v, a, b])));
}
const ARI_A_MANO = { 1: { 5: 'since I am convinced', 20: 'Extremely pleased with these', 150: 'Wherefore all the rules', 36: 'and many more who came', 44: 'I will consent to everything', 287: '(for you could not find' } };
const ARI_PARCHES = [[10, 'future fo', 'future to'], [17, 'that tie king', 'that the king'], [91, 'certain spct', 'certain spot'], [116, 'less than million acres-though', 'less than 60 million acres—though'], [126, 'motive-but', 'motive—but'], [140, 'men wot of', 'men not of'], [174, 'az once', 'at once'], [183, 'in 1844 accordance', 'in accordance'], [207, 'looking az', 'looking at'], [268, "befall our friends, he replied,' when", "befall our friends,' he replied, 'when"], [287, 'themes-as', 'themes—as'], [298, 'doings-a', 'doings—a'], [304, 'himself-for', 'himself—for']];
const ADE_A_MANO = { 5: { 2: 'and will turn away His' }, 35: { 2: 'And when Eve had seen' }, 36: { 3: null, 4: null } };
const APM_A_MANO = { 1: { 2: 'And Adam knew his wife', 3: 'And Eve conceived' }, 18: { 3: 'And he saith to me:' }, 20: { 2: 'Why hast thou done', 3: 'But I wept also' }, 29: { 2: 'But your father Adam', 3: 'And your father saith' }, 37: { 2: 'for He hath pitied Adam', 3: 'But when the angels' }, 38: { 3: 'And lo! the', 5: "Then Adam's body lay" }, 22: { 2: 'and saying: "Thus saith', 3: 'And when God appeared', 4: 'And the throne of God' }, 27: { 2: 'and as we were being' }, 32: { 2: 'I have sinned, O God' } };
// Asunción de Moisés: R. H. Charles; versículos según su edición de 1897
async function moises() {
  const t = await pseudo('assumptionofmoses.html'); const caps = []; let c = 0;
  for (const l of t.split('\n')) { if (/^(HTML Layout|Copyright|©|Edited)/.test(l)) break; if (l.trim() === String(c + 1)) { caps[c++] = ''; continue; } if (c) caps[c - 1] += ' ' + l; }
  if (caps.length !== 12) avisos.push('ASM: ' + caps.length + ' capítulos');
  const r = (await restaurar('ASM', caps.map((x) => x.trim()), await APOT2())).map((x) => x[0]);
  await guardar('ASM', parchar('ASM', await numerar('ASM', r, [...(await APOT2()).map((margen) => ({ margen })), await ocr('assumptionofmose00unknuoft')], ASM_A_MANO), [[11, 17, 'reminding Am', 'reminding Him'], [4, 2, "fathers. 3", "fathers."], [10, 12, "250 times year-weeks 1750 years].", "CCL times."]]));
}
const ASM_A_MANO = { 1: { 2: 'that is the two thousand', 3: '[But according to oriental', 5: 'in the prophecy that was', 6: 'and he called to him' }, 2: { 10: null, 11: null }, 8: { 5: 'And they shall likewise be forced' }, 10: { 5: 'And the horns of the sun', 13: 'And this is the course', 14: 'And I shall go to sleep', 15: 'Wherefore, Joshua thou' } };
// Ascensión de Isaías: R. H. Charles (1900)
async function isaias() {
  const t = plano(await texto('https://www.earlychristianwritings.com/text/ascension.html', 'ecw-ascension.html', 'windows-1252'));
  const p = t.slice(0, t.search(/Go to the\s+Chronological List/i) >>> 0).split(/\nCHAPTER (\d+)\s*(?=\n)/).slice(1), caps = [];
  for (let i = 0; i < p.length; i += 2) caps[+p[i] - 1] = partirEnOrden(p[i + 1], (k) => new RegExp('(?:^|\\s)' + k + '\\.(?=\\s+[^a-z])'), avisos, 'AIS ' + p[i]);
  await guardar('AIS', parchar('AIS', await cotejar('AIS', caps, await ocr('cu31924014590529')), [[1, 7, 'th3e Spirit', 'the Spirit'], [2, 12, '400. prophets', '400 prophets'],
    // Líneas que la página web perdió o mezcló con una nota; repuestas según el impreso de 1900 (archive.org cu31924014590529).
    [3, 2, 'had come and captive, and led', 'had come and captured Samaria and taken the nine (and a half) tribes captive, and led'], [3, 2, 'the medes', 'the Medes'],
    [4, 16, 'and the sun will be present in the world', 'and be present in the world'], [8, 5, 'I am thy lord', 'I am not thy lord'],
    [9, 7, 'the holy Abel and all the righteous', 'all the righteous from the time of Adam'], [9, 8, /^[^]*$/, 'And there I saw the holy Abel and all the righteous.'],
    [9, 9, 'And there I formerly regarded these words and all', 'And there I saw Enoch and all']]));
}

const ODS_PARCHES = [[5, 6, 'to see: they', 'to see: that they'], [7, 15, 'brought to all', 'brought it to all'], [11, 19, 'and memorial', 'and a memorial'], [5, 8, 'it did not succeed:', 'it did not succeed: they have prepared themselves for evil, and were found to be empty.'], [9, 7, 'and lxxxv those', 'and that those'], [12, 4, 'worlds, [worlds, which', 'worlds, [worlds] which'], [28, 7, 'come: forth', 'come forth'], [4, 10, 'distil', 'Distil'], [22, 6, 'a rampart me', 'a rampart to me'], [23, 17, 'of many', 'of the many'], [31, 7, 'who had been', 'who had not been'], [38, 9, 'and the who', 'and the bridegroom who']];
// ---------- Odas de Salomón: J. Rendel Harris, 2.ª ed. (Cambridge 1911) ----------
// Guía: la reimpresión de 1926 (The Forgotten Books of Eden), que trae los versículos en renglón aparte.
async function odas() {
  const t = (await ocr('forgotten-books-of-eden_1926', 'ForgottenBooksOfEden_1926_djvu.txt')).replace(/The Forgotten Books of Eden, by Rutherford[^\n]*/g, '').replace(/\[p\. \d+\]/g, '').replace(/\|/g, 'I')
    .replace('\n181 took', '\n18 I took').replace('\nq Be enriched', '\n4 Be enriched').replace('\nIS And there', '\n18 And there').replace(/Ip\. 13\d\]/g, '').replace('The Odes of Solomon, the Son of David, are ended with the following exquisite verses.', '')
    .replace('1. .  . Iputon', '1 [...] I put on');
  const p = t.slice(t.indexOf('THE ODES OF SOLOMON.'), t.lastIndexOf('THE LETTER OF ARISTEAS')).split(/\nODE (\d+)\.\s*\n/).slice(1), caps = [];
  for (let i = 0; i < p.length; i += 2) { const n = +p[i]; caps[n - 1] = n === 2 ? ['(No part of this Ode has ever been identified.)'] : partirEnOrden(p[i + 1].replace(/I-run/, 'Him'), (k) => new RegExp('(?:^|\\n)' + k + '\\.? ?(?=[^\\d\\s])'), avisos, 'ODS ' + n); }
  if (caps.length !== 42) avisos.push('ODS: ' + caps.length + ' odas');
  const en = await restaurar('ODS', caps, await Promise.all([ocr('odespsalmsofsolo00harruoft'), ocr('cu31924029308677'), ocr('TheOdesAndPsalmsOfSolomon'), ocr('odesandpsalmsso00unkngoog')]), { meter: false });
  en[1] = caps[1]; await guardar('ODS', parchar('ODS', en, ODS_PARCHES));
}

// ---------- Apócrifos del Nuevo Testamento: Ante-Nicene Fathers, VIII (Alexander Walker, 1870/1886) y IX (1897) ----------
// Esa edición numera secciones, no versículos: capítulo = sección numerada; versículo = párrafo del impreso.
const ANF = 'Ante-Nicene Fathers/Volume VIII/Apocrypha of the New Testament/';
async function parrafos(titulo, archivo) {
  let h = await wiki(titulo, archivo);
  h = h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<sup[^>]*class="reference"[\s\S]*?<\/sup>/g, '');
  const a = h.indexOf('</div></div>\n<p>', h.indexOf('id="ws-data"')); if (a < 0) throw new Error(titulo + ': cambió la cabecera de Wikisource');
  h = h.slice(a); for (const fin of ['<ol class="references"', '<div class="mw-references-wrap', '<div class="mw-heading']) { const z = h.indexOf(fin); if (z > 0) h = h.slice(0, z); }
  return plano(h).split('\n').map(limpio).filter((x) => x && !/^[—\s]+$/.test(x));
}
// Un libro en una sola página: las secciones van numeradas al empezar el párrafo.
function secciones(id, P, { abre, hasta, previo } = {}) { // previo: desde dónde el proemio sin número entra al principio del capítulo 1
  const caps = [], pro = []; let c = 0; for (const p of P) {
    if (hasta && hasta.test(p)) break;
    if (!c && abre && abre.test(p)) { c = 1; caps[0] = [p.replace(/^1\.? +/, '')]; continue; }
    const m = /^(\d+)\.? +/.exec(p); if (m && +m[1] === c + 1) { caps.push([...(c ? [] : pro), p.slice(m[0].length)]); c++; continue; }
    if (!c && previo && (pro.length || previo.test(p))) { pro.push(p); continue; }
    if (m && c) avisos.push(id + ': tras ' + c + ' viene «' + p.slice(0, 50) + '»'); if (c) caps[c - 1].push(p); // lo anterior a la sección 1 es el título
  }
  return caps;
}
const anfUna = (id, pag, op) => async () => guardar(id, secciones(id, await parrafos(ANF + pag, 'ws-anf-' + id + '.json'), op));
// Un libro con una página por capítulo.
async function porCapitulos(id, pag, n, suf) {
  const caps = []; for (const k of rango(1, n)) { const P = (await parrafos(ANF + pag + '/Chapter ' + k, 'ws-anf-' + id + suf + k + '.json')); const t = P.findIndex((x) => /^Chap(ter|\.) *\d+/i.test(x)); if (t > 0) P.splice(0, t); /* lo de antes es el título del libro */ caps.push(P.map((x, i) => i ? x : x.replace(/^Chap(ter|\.) *\d+( *\([^)]*\))? *\.? *—? */i, '')).filter(Boolean)); }
  return caps;
}

// ---------- Historia de Ahicar, versión árabe (Agnes Smith Lewis, en Charles, APOT II, 1913) ----------
async function ahicar() {
  let h = (await wiki('The Forgotten Books of Eden/The Story of Ahikar', 'ws-fbe-Story_of_Ahikar.json')).replace(/<style[\s\S]*?<\/style>/g, '').replace(/<sup[^>]*class="reference"[\s\S]*?<\/sup>/g, ''); const z = h.indexOf('<ol class="references"'); if (z > 0) h = h.slice(0, z);
  const p = plano(h).replace(/\[edit\]|\[paragraph continues\] ?/g, '').replace(/ (9|29|30) (?=[‘A-Z])/g, '\n$1 ').replace('a fine, fortune', 'a fine fortune').split(/\nChapter (\d+)(?=\n)/).slice(1), caps = [];
  for (let i = 0; i < p.length; i += 2) caps[+p[i] - 1] = partirEnOrden(p[i + 1], (k) => new RegExp('(?:^|\\n)' + k + '\\.? (?=\\S)'), avisos, 'AHI ' + p[i]);
  await guardar('AHI', await cotejar('AHI', caps, await ocr('cuaapocryphaandp00char'), true));
}

const HACER = { ENO: enoc, PSS: salmosSalomon, ...Object.fromEntries(Object.keys(PADRES).map((id) => [id, padre(id)])), JSR: jaser, JUB: jubileos, '2EN': enoc2, '2BA': baruc2, '3BA': baruc3, ASM: moises, AIS: isaias, ODS: odas, AHI: ahicar,
  SAN: anfUna('SAN', 'The Protevangelium of James'), TEC: anfUna('TEC', 'Acts of Paul and Thecla', { abre: /^As Paul was going up/ }), TMI: anfUna('TMI', 'Gospel of Thomas: First Greek Form'), JOC: anfUna('JOC', 'The History of Joseph the Carpenter', { previo: /^In the name of God/ }), INA: anfUna('INA', 'The Arabic Gospel of the Infancy of the Saviour', { previo: /^In the name of the Father/ }),
  APB: anfUna('APB', 'Revelation of Paul', { abre: /^There dwelt a certain/ }), DOR: anfUna('DOR', 'The Book of John Concerning the Falling Asleep of Mary', { abre: /^As the all-holy glorious/ }), PEV: async () => guardar('PEV', secciones('PEV', await parrafos('Ante-Nicene Fathers/Volume IX/The Gospel of Peter/The Gospel According to Peter', 'ws-anf-PEV.json'))),
  PMT: async () => guardar('PMT', await porCapitulos('PMT', 'The Gospel of Pseudo-Matthew', 42, '-')), NIC: async () => {
    const pro = (await parrafos(ANF + 'Acts of Pilate: First Greek Form/Prologue', 'ws-anf-NIC-0.json')).filter((x) => !/^(The Gospel of Nicodemus|Acts of (Our Lord|Pilate)|Part I[^a-z].*|First Greek Form|Prologue)[^a-z]*\.?$/i.test(x));
    const a = await porCapitulos('NIC', 'Acts of Pilate: First Greek Form', 16, '-'), b = await porCapitulos('NIC', 'Descent of Christ into Hell: Greek Form', 11, '-d');
    a[0].unshift(...pro); await guardar('NIC', [...a, ...b]);
  },
  NMR: async () => guardar('NMR', await porCapitulos('NMR', 'The Gospel of the Nativity of Mary', 10, '-')), ADE: () => adan('ADE', 'adamnev.htm', ADE_A_MANO), APM: () => adan('APM', 'apcmose.htm', APM_A_MANO), ARI: aristeas, ...Object.fromEntries(Object.keys(TESTAMENTOS).map((id) => [id, testamento])) };

// ---------- validación ----------
async function validar() {
  let mal = 0; const filas = [];
  for (const f of (await readdir(SAL)).filter((x) => /\.(en|orig)\.json$/.test(x)).sort()) {
    const j = JSON.parse(await readFile(join(SAL, f), 'utf8')); const p = [];
    if (!Array.isArray(j) || !j.length) p.push('no es arreglo de capítulos');
    j.forEach((c, i) => {
      if (!c.length) p.push(`cap ${i + 1} vacío`);
      c.forEach((v, k) => {
        if (typeof v !== 'string' || !v.trim()) p.push(`${i + 1}:${k + 1} vacío`);
        else if (/<\/?[a-z]+[^<>]{0,60}>|&[a-z]\w*;|\ufffd|@\d+@/i.test(v)) p.push(`${i + 1}:${k + 1} basura: ${v.slice(0, 60)}`);
        else if (/(^|\s)\[?\d{1,3}(\[\d+\])?a?[:.]\d|^\d+\.?\s/.test(v)) p.push(`${i + 1}:${k + 1} número incrustado: ${v.slice(0, 160)}`);
      });
    });
    mal += p.length;
    filas.push(`${f} ${j.length} caps ${j.reduce((a, c) => a + c.length, 0)} vers` + (p.length ? `\n   ${p.slice(0, 15).join('\n   ')}` : ''));
  }
  console.log(filas.join('\n')); console.log(mal ? `${mal} cosas por revisar` : 'todo en orden');
}

const pedidos = process.argv.slice(2).filter((x) => !x.startsWith('--'));
if (!process.argv.includes('--validar')) for (const [id, fn] of Object.entries(HACER)) if (!pedidos.length || pedidos.includes(id)) {
  try { await fn(id); } catch (e) { console.log(id, 'FALLÓ:', e.message); process.exitCode = 1; }
}
if (cotejos.length) console.log('cotejo con el impreso:\n  ' + cotejos.join('\n  '));
if (avisos.length) console.log('avisos:\n  ' + avisos.join('\n  '));
await validar();
