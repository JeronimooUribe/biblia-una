// La pantalla de Buscar. Primero lo que la persona quiso decir (cita, historia, tema) y después los versículos que traen esas palabras.
// Lo que se busca no se guarda en ninguna parte.
import { entenderCita, proponer, enCrisis, hallar, quisoDecir, utiles, plano } from './buscador.js';
export function crearBuscar(A) {
  const { $, el, icono, S } = A, q = $('#q'), arriba = $('#buscarArriba'), est = $('#buscarEstado'), ol = $('#resultados'), mas = $('#masResultados');
  let L = null, indice = null, cargando = null, hallados = [], mostrados = 0, turno = 0, reloj, y = 0, volviendo = false, cita = null, abiertos = 'temas';
  const lugares = async () => (L ||= await A.traer('lugares.json'));
  const partes = (r) => { const x = A.partirRef(r); return { ...x, hasta: x.hasta || x.v }; };
  const nombre = (x) => (x.v ? `${A.refLarga(x.lib, x.c, x.v)}${x.hasta > x.v ? '-' + x.hasta : ''}` : `${A.libro(x.lib).n}${A.libro(x.lib).c > 1 ? ` ${x.c}` : ''}`);
  const texto = async (x) => { const v = A.baseDe(x.lib); return (await A.legibles(await Promise.all(Array.from({ length: x.hasta - x.v + 1 }, (_, k) => A.verso(v, x.lib, x.c, x.v + k))), v)).filter(Boolean).join(' '); };
  const abrir = (x, lee) => { y = scrollY; A.leerDesde('la búsqueda', () => { volviendo = true; A.mostrar('buscar'); window.scrollTo(0, y); }, x.lib, x.c, x.v || 1, lee); };
  const poner = (t) => { q.value = t; $('#qBorrar').hidden = !t; window.scrollTo({ top: 0 }); return buscar(); };
  const chips = (l) => el('div', { class: 'opciones en-fila fichas' }, l.map((o) => el('button', { class: 'opcion', type: 'button', text: o.t, onclick: () => poner(o.t) })));

  function indexar(alAvanzar) {
    if (indice) return indice;
    const libs = A.IDX().libros, filas = []; let n = 0; // los libros que la traducción elegida no trae se buscan en la que sí
    // De a doce, y cada libro con tres intentos: un tropiezo de la red no tumba la búsqueda.
    const cola = [...libs.entries()], traerlo = async (ver, id) => { for (let i = 0; ; i++) try { return await A.textoLibro(ver, id); } catch (e) { if (i === 2) throw e; await new Promise((r) => setTimeout(r, 400 * (i + 1))); } };
    const uno = async (l, k) => {
      const ver = A.baseDe(l.id), T = await traerlo(ver, l.id), mias = [];
      T.forEach((cap, ci) => cap.forEach((t, vi) => { if (t) mias.push({ lib: l.id, c: ci + 1, v: vi + 1, t, n: A.sinTildes(t), ver }); }));
      filas[k] = mias; alAvanzar?.(++n / libs.length);
    };
    const mia = cargando ||= Promise.all(Array.from({ length: 12 }, async () => { while (cola.length) { const [k, l] = cola.shift(); await uno(l, k); } })).then(() => { const f = filas.flat(); if (cargando === mia) indice = f; return f; }).catch((e) => { if (cargando === mia) cargando = null; throw e; });
    return mia;
  }

  async function inicio() { // antes de escribir: por dónde empezar
    const t = turno; arriba.replaceChildren(); let l; try { l = await lugares(); } catch { return; } if (t !== turno) return;
    const grupo = (k, tit, d, lista) => { const x = el('details', { class: 'plegable', open: abiertos === k }, el('summary', {}, el('span', {}, el('strong', { text: tit }), el('small', { text: d })), icono('caret-down')), chips(lista)); x.addEventListener('toggle', () => { if (x.open) { abiertos = k; for (const o of arriba.querySelectorAll('details')) if (o !== x) o.open = false; } else if (abiertos === k) abiertos = ''; A.vigilarFin(); }); return x; };
    arriba.replaceChildren(grupo('temas', 'Lo que estás viviendo', `${l.temas.length} temas, con pasajes de la Biblia`, l.temas), grupo('historias', 'Historias conocidas', `${l.historias.length} relatos y pasajes famosos`, l.historias)); A.vigilarFin();
  }
  async function deCita(x) {
    const l = A.libro(x.lib);
    if (x.sobra) return { nodo: el('div', { class: 'hallazgo' }, el('p', { class: 'parrafo', text: `${l.n} llega hasta el ${l.c}.` }), el('button', { class: 'btn btn-pri btn-ancho', type: 'button', onclick: () => A.escogerLugar(l) }, `Ver los capítulos de ${l.n}`)) };
    if (!x.c) return { nodo: el('div', { class: 'hallazgo' }, el('button', { class: 'btn btn-pri btn-ancho', type: 'button', onclick: () => A.escogerLugar(l) }, icono('book-open'), `Leer ${l.n}`)), sigue: true };
    const cap = (await A.textoLibro(A.baseDe(x.lib), x.lib))[x.c - 1] || [], total = cap.length; let aviso = null, v = x.v, hasta = x.hasta || x.v;
    if (v > total) { aviso = `${l.n} ${x.c} llega hasta el versículo ${total}.`; v = null; hasta = null; } else if (hasta > total) hasta = total;
    const y0 = { lib: x.lib, c: x.c, v, hasta }, t = await texto(v ? { ...y0, hasta: Math.min(hasta, v + 5) } : { ...y0, v: 1, hasta: Math.min(2, total) }), ir = () => abrir({ lib: x.lib, c: x.c, v }, true);
    return { ir, nodo: el('div', { class: 'hallazgo' }, aviso ? el('p', { class: 'ayuda', text: aviso }) : null, el('h2', { text: nombre(y0) }), t ? el('p', { class: 'cuerpo', text: `${t}${!v || hasta > v + 5 ? ' …' : ''}` }) : null,
      el('button', { class: 'btn btn-pri btn-ancho', type: 'button', onclick: ir }, v ? 'Leerlo en su capítulo' : 'Leer el capítulo', icono('arrow-right')),
      v ? el('button', { class: 'btn btn-sec btn-ancho', type: 'button', onclick: () => A.compartir(x.lib, x.c, v) }, icono('share-network'), 'Compartir') : null) };
  }
  const deTema = async (o) => el('section', { class: 'hallazgo' }, el('h2', { text: o.t }), el('p', { class: 'ayuda', text: 'Unos pasajes para empezar. Hay más en la Biblia.' }),
    el('ul', { class: 'lista' }, await Promise.all(o.r.map(async (r) => { const x = partes(r); return el('li', {}, el('button', { class: 'fila-btn', type: 'button', onclick: () => abrir(x) }, el('div', { class: 'cab' }, el('span', { text: nombre(x) })), el('div', { class: 'cuerpo', text: await texto(x) }))); }))));
  const deHistorias = (l) => el('section', { class: 'hallazgo' }, el('h2', { text: l.length > 1 ? 'Historias y pasajes' : 'Pasaje' }), el('ul', { class: 'lista lista-est' }, l.map((o) => { const x = partes(o.r); return el('li', {}, el('button', { class: 'fila-btn con-icono', type: 'button', onclick: () => abrir(x, true) }, icono('book-open-text'), el('span', { class: 'fila-txt' }, el('strong', { text: o.t }), el('span', { class: 'ayuda', text: nombre(x) })), icono('caret-right'))); })));

  async function buscar() {
    const t = q.value.trim(), mio = ++turno; clearTimeout(reloj); cita = null; hallados = []; mostrados = 0; mas.hidden = true;
    if (!t) { ol.replaceChildren(); est.replaceChildren(); return inicio(); }
    const x = entenderCita(t, A.IDX().libros), nodos = [], cuida = enCrisis(t); let sigue = true, algo = false;
    try {
      const l = await lugares().catch(() => ({ historias: [], temas: [] }));
      if (cuida) nodos.push(A.animo().ayuda());
      if (x) { const c = await deCita(x); if (mio !== turno) return; cita = c.ir || null; nodos.push(c.nodo); sigue = !!c.sigue; }
      if (!x || sigue) { const p = proponer(cuida ? 'tristeza' : t, l); if (p.historias.length) nodos.push(deHistorias(p.historias)); if (p.tema) nodos.push(await deTema(p.tema)); }
    } catch { nodos.push(A.cajaError('No se pudo traer el texto. Revisa la conexión.', 'Reintentar', buscar)); sigue = false; }
    if (mio !== turno) return; algo = nodos.length > 0; arriba.replaceChildren(...nodos); ol.replaceChildren(); est.replaceChildren(); A.vigilarFin();
    if (!sigue || cuida) return; if (t.length < 2) { est.textContent = 'Escribe un poco más.'; return; }
    if (!indice) {
      const barra = el('i'); est.replaceChildren('Buscando en todos los libros…', el('div', { class: 'progreso' }, barra));
      try { await indexar((p) => barra.style.setProperty('--p', p)); } catch { if (mio === turno) est.replaceChildren(A.cajaError('No se pudo preparar la búsqueda. Revisa la conexión.', 'Reintentar', buscar)); return; }
      if (mio !== turno) return;
    }
    hallados = hallar(t, indice);
    if (!hallados.length) {
      const otra = algo ? null : quisoDecir(t, indice);
      est.replaceChildren(...(algo ? [] : [el('p', {}, 'Ningún versículo trae ', el('strong', { text: `«${t}»` }), '.'), otra ? el('button', { class: 'btn btn-sec', type: 'button', text: `Buscar «${otra}»`, onclick: () => poner(otra) }) : el('p', { class: 'ayuda', text: 'Prueba con una sola palabra, o borra y escoge un tema.' })])); A.vigilarFin(); return;
    }
    const fuera = hallados.filter((f) => f.ver !== S.base).length, n = (k) => k.toLocaleString('es-CO'), exacta = hallados[0].n.includes(plano(t)), mia = A.version(S.base).n;
    est.replaceChildren(el('h2', { class: 'tema-est' }, `${n(hallados.length)} ${hallados.length === 1 ? 'versículo' : 'versículos'} con ${t.length > 28 || !exacta ? 'esas palabras' : `«${t}»`}`), fuera ? el('p', { class: 'ayuda', text: fuera === hallados.length ? `En libros que la ${mia} no trae.` : `${n(hallados.length - fuera)} en la ${mia} y ${n(fuera)} en libros que ella no trae.` }) : null); pintar();
  }
  function resaltar(f) {
    const u = [A.sinTildes(q.value.trim()), ...utiles(q.value)].filter((w) => w.length > 1).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), sal = []; let i = 0;
    for (const m of f.n.matchAll(new RegExp(u.join('|') || '$^', 'g'))) { sal.push(f.t.slice(i, m.index), el('mark', { text: f.t.slice(m.index, m.index + m[0].length) })); i = m.index + m[0].length; }
    return [...sal, f.t.slice(i)];
  }
  function pintar() {
    for (const f of hallados.slice(mostrados, mostrados + 40)) ol.append(el('li', {}, el('button', { class: 'fila-btn', type: 'button', onclick: () => abrir(f) }, el('div', { class: 'cab' }, el('span', { text: A.refLarga(f.lib, f.c, f.v) }), f.ver !== S.base ? el('small', { text: A.version(f.ver).n }) : null), el('div', { class: 'cuerpo' }, resaltar(f)))));
    mostrados = Math.min(mostrados + 40, hallados.length); mas.hidden = mostrados >= hallados.length; A.vigilarFin();
  }
  q.addEventListener('input', () => { $('#qBorrar').hidden = !q.value; clearTimeout(reloj); reloj = setTimeout(buscar, 300); });
  q.addEventListener('keydown', async (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); await buscar(); if (cita) cita(); else q.blur(); });
  $('#qBorrar').addEventListener('click', () => { poner(''); q.focus(); });
  mas.addEventListener('click', pintar);
  return {
    entrar() { if (volviendo) { volviendo = false; return; } if (!q.value.trim()) buscar(); if (matchMedia('(pointer: fine)').matches) setTimeout(() => q.focus(), 50); },
    olvidar() { indice = null; cargando = null; if (q.value.trim() && !$('#vista-buscar').hidden) buscar(); },
  };
}
