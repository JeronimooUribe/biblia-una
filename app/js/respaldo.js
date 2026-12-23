// Copia de lo que la persona ha hecho: se guarda en un archivo suyo y se recupera en otro teléfono. Al recuperar se SUMA; nunca se borra ni se pisa un texto.
const FIRMA = 'neri-copia', CLAVES = ['una:notas', 'una:plan', 'una:estudios', 'una:razonar', 'una:pasajes', 'una:marcador', 'una:devocional'], ULTIMA = 'una:copia';
const esObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x), malas = new Set(['__proto__', 'constructor', 'prototype']);
const obj = (x) => (esObj(x) ? x : {}), hondo = (x) => JSON.parse(JSON.stringify(x));
const limpio = (x) => (Array.isArray(x) ? x.map(limpio) : esObj(x) ? Object.fromEntries(Object.entries(x).filter(([k]) => !malas.has(k)).map(([k, v]) => [k, limpio(v)])) : x);
export const armar = (leer) => ({ app: FIRMA, version: 1, fecha: new Date().toISOString(), datos: Object.fromEntries(CLAVES.map((k) => [k, leer(k, null)]).filter(([, v]) => esObj(v))) });
export function abrirCopia(texto) { // null si el archivo no es una copia de la app
  try { const c = JSON.parse(String(texto).replace(/^\uFEFF/, '')); if (c?.app !== FIRMA || !esObj(c.datos)) return null; if (c.version > 1) return { nueva: true }; return { fecha: c.fecha, datos: limpio(Object.fromEntries(CLAVES.filter((k) => esObj(c.datos[k])).map((k) => [k, c.datos[k]]))) }; } catch { return null; }
}
// Dos textos distintos quedan los dos.
const trae = (a, b) => a === b || (b.length > 12 && a.includes(b)) || a.includes(`De la copia: ${b}`);
const texto = (a, b) => { a ||= ''; b ||= ''; return !b || trae(a, b) ? a : !a || trae(b, a) ? b : `${a}\n\nDe la copia: ${b}`; };
const unir = (a, b, fn) => { const o = { ...obj(a) }; for (const [k, v] of Object.entries(obj(b))) o[k] = k in o ? fn(o[k], v, k) : v; return o; };
const mayor = (a, b) => (b > a ? b : a);
const frases = (x) => (typeof x === 'string' ? (x.trim() ? [x.trim()] : []) : x && typeof x === 'object' ? Object.values(x).flatMap(frases) : []);
function avance(a, b) { // gana el que va más adelante; los textos escritos se conservan de los dos lados
  if (!esObj(a) || !esObj(b)) return a ?? b;
  const [g, p] = JSON.stringify(b).length > JSON.stringify(a).length ? [b, a] : [a, b], o = { ...p, ...g };
  if (a.texto || b.texto) o.texto = texto(a.texto, b.texto);
  return o;
}
export function juntar(mio, copia) {
  const m = hondo(mio), c = copia, r = {}, de = (k) => [obj(m[k]), obj(c[k])]; let a, b;
  for (const k of CLAVES) if (esObj(m[k]) || esObj(c[k])) r[k] = m[k] || c[k];
  [a, b] = de('una:notas'); if (r['una:notas']) r['una:notas'] = unir(a, b, (x, y) => ({ c: x.c || y.c || '', n: texto(x.n, y.n), t: mayor(x.t || 0, y.t || 0) }));
  [a, b] = de('una:plan'); if (r['una:plan']) {
    const nuevo = !Object.values(obj(a.hechos)).some((h) => Object.keys(obj(h)).length) && !a.paso;
    r['una:plan'] = { ...b, ...a, ...(nuevo && b.plan ? { plan: b.plan, dia: b.dia ?? null, paso: b.paso || 0 } : {}), hechos: unir(a.hechos, b.hechos, (x, y) => unir(x, y, mayor)), resp: unir(a.resp, b.resp, (x, y) => ({ x: texto(x.x, y.x), f: mayor(x.f || 0, y.f || 0) })) };
  }
  [a, b] = de('una:estudios'); if (r['una:estudios']) r['una:estudios'] = unir(a, b, (x, y) => ({ ...y, ...x, paso: Math.max(x.paso || 0, y.paso || 0), ...(x.texto || y.texto ? { texto: texto(x.texto, y.texto), t: mayor(x.t || 0, y.t || 0) } : {}) }));
  [a, b] = de('una:razonar'); if (r['una:razonar']) r['una:razonar'] = { ...b, ...a, ...Object.fromEntries(['caminos', 'choques', 'preguntas'].map((k) => [k, unir(a[k], b[k], avance)])) };
  [a, b] = de('una:pasajes'); if (r['una:pasajes']) { // dos versiones distintas del mismo estudio quedan como dos estudios
    const o = { ...a }; for (const [k, v] of Object.entries(b)) { if (!(k in o)) { o[k] = v; continue; } const ya = frases(Object.values(o)); if (frases(v.r).some((t) => !ya.some((y) => trae(y, t)))) { let n = `${k}c`; while (n in o) n += 'c'; o[n] = v; } } r['una:pasajes'] = o;
  }
  [a, b] = de('una:marcador'); if (r['una:marcador']) r['una:marcador'] = { ...b, ...a, en: !a.en ? b.en || null : b.en && (b.en.f || 0) > (a.en.f || 0) ? b.en : a.en, leidos: unir(a.leidos, b.leidos, (x, y) => unir(x, y, mayor)), vistos: { ...obj(b.vistos), ...obj(a.vistos) } };
  [a, b] = de('una:devocional'); if (r['una:devocional']) r['una:devocional'] = { ...b, ...a, hechos: { ...obj(b.hechos), ...obj(a.hechos) } };
  return r;
}
export function contar(d) {
  const n = (x) => Object.keys(obj(x)).length, suma = (x) => Object.values(obj(x)).reduce((s, y) => s + n(y), 0), P = obj(d['una:plan']), M = obj(d['una:marcador']);
  return [[n(d['una:notas']), 'versículo marcado o con nota', 'versículos marcados o con nota'], [suma(M.leidos), 'capítulo leído', 'capítulos leídos'], [suma(P.hechos), 'día de plan', 'días de plan'], [n(P.resp) + Object.values(obj(d['una:estudios'])).filter((x) => x?.texto).length, 'respuesta escrita', 'respuestas escritas'], [n(d['una:pasajes']), 'estudio propio', 'estudios propios'], [n(obj(d['una:devocional']).hechos), 'devocional', 'devocionales']].filter(([k]) => k).map(([k, u, v]) => `${k} ${k === 1 ? u : v}`);
}
export function crearRespaldo(A) {
  const { el, icono } = A, G = A.guardado;
  const fecha = (f) => { const d = new Date(f); return Number.isNaN(+d) ? 'fecha desconocida' : d.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const boton = (txt, fn, clase, ic) => el('button', { class: clase, type: 'button', onclick: fn }, ic ? icono(ic) : null, txt), lista = (l) => el('ul', { class: 'trae' }, l.map((t) => el('li', { text: t })));
  async function guardar() {
    const c = armar(G.leer), d = new Date(), f = new File([JSON.stringify(c)], `Neri-copia-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.txt`, { type: 'text/plain' });
    const como = await A.entregar(f); if (!como) return;
    G.poner(ULTIMA, { f: Date.now() }); A.cerrarPanel(); A.repintarNotas(); A.aviso(como === 'bajado' ? 'Copia guardada en Descargas.' : 'Copia lista. Guárdala donde la encuentres después.');
  }
  function abrir() {
    const hay = contar(armar(G.leer).datos), u = G.leer(ULTIMA, {})?.f;
    const archivo = el('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', hidden: '', onchange: async () => { const f = archivo.files[0]; archivo.value = ''; if (f) revisar(f.size > 2e7 ? null : await f.text().catch(() => null)); } });
    A.panelExtra('Tu copia', [hay.length ? [el('p', { text: 'Guarda en un archivo lo que llevas. Si cambias de celular, lo recuperas allá.' }), lista(hay)] : el('p', { text: 'Todavía no hay nada que guardar en este aparato. Si traes una copia de otro, recupérala aquí.' }),
      el('div', { class: 'pila' }, hay.length ? boton('Guardar una copia', guardar, 'btn btn-pri btn-ancho', 'download-simple') : null, boton('Recuperar una copia', () => archivo.click(), `btn ${hay.length ? 'btn-sec' : 'btn-pri'} btn-ancho`, 'arrow-counter-clockwise')), archivo,
      hay.length ? el('p', { class: 'ayuda', text: `${u ? `Última copia: ${fecha(u)}. ` : ''}El archivo trae tus notas sin clave: guárdalo en un lugar tuyo.` }) : null]);
  }
  function revisar(t) {
    const c = abrirCopia(t), otra = boton('Escoger otro archivo', abrir, 'btn btn-sec btn-ancho');
    if (!c || c.nueva) return A.panelExtra('Tu copia', [el('p', { text: c ? 'Esta copia es de una versión más nueva de la app. Cierra la app, vuelve a abrirla con internet e inténtalo otra vez.' : 'Ese archivo no es una copia de la app. Busca uno que empiece por «Neri-copia».' }), el('div', { class: 'pila' }, otra)]);
    const trae = contar(c.datos); A.panelExtra('Recuperar la copia', [el('p', { text: trae.length ? `Es del ${fecha(c.fecha)} y trae:` : 'Esta copia está vacía.' }), lista(trae), trae.length ? el('p', { class: 'ayuda', text: 'Se suma a lo que ya tienes aquí. No se borra nada.' }) : null,
      el('div', { class: 'pila' }, trae.length ? boton('Recuperar', () => poner(c), 'btn btn-pri btn-ancho', 'check') : null, otra)]);
  }
  function poner(c) {
    const antes = armar(G.leer).datos; let r; try { r = juntar(antes, c.datos); } catch { A.aviso('La copia está dañada. No se cambió nada.'); return; }
    for (const [k, v] of Object.entries(r)) if (!G.poner(k, v)) { for (const j of CLAVES) if (antes[j]) G.poner(j, antes[j]); else G.quitar(j); A.aviso('No hay espacio en este aparato. Lo tuyo quedó como estaba.'); return; }
    try { sessionStorage.setItem('una:recuperado', '1'); } catch { /* sin aviso */ } location.reload();
  }
  function saludo() { try { if (sessionStorage.getItem('una:recuperado')) { sessionStorage.removeItem('una:recuperado'); A.aviso('Copia recuperada. Ya está todo aquí.'); } } catch { /* nada */ } }
  const fila = () => { const u = G.leer(ULTIMA, {})?.f; return el('ul', { class: 'lista lista-est' }, el('li', {}, el('button', { class: 'fila-btn con-icono', type: 'button', onclick: abrir }, icono('download-simple'), el('span', { class: 'fila-txt' }, el('strong', { text: 'Guardar o recuperar una copia' }), el('span', { class: 'ayuda', text: u ? `Última copia: ${fecha(u)}` : 'Para no perder lo tuyo si cambias de celular' })), icono('caret-right')))); };
  return { abrir, fila, saludo };
}
