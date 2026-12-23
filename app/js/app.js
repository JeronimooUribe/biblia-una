// Nerí · Biblia de estudio. Sin dependencias: todo el texto vive en /data como JSON por libro.
import { preguntar, iaDisponible } from './ia.js';
import { decir, callar, hayVoz, hayNativa } from './voz.js';
import { conectores, sinDecidir, TIPOS } from './hilo.js';
import { cambios } from './comparar.js';
import { crearRazonar } from './razonar.js';
import { crearPasaje } from './pasaje.js';
import { crearPlan } from './plan.js';
import { crearCompartir } from './compartir.js';
import { crearAparato } from './aparato.js';
import { NOMBRE, enlaceDe } from './nombre.js';
import { crearMarcador } from './marcador.js';
import { crearDevocional } from './devocional.js';
import { crearAnimo } from './animo.js';
import { crearRecordatorio } from './recordatorio.js';
import { crearRespaldo } from './respaldo.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, attrs = {}, ...hijos) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const h of hijos.flat(Infinity)) if (h != null && h !== false) n.append(h);
  return n;
};
const icono = (nombre) => el('i', { class: `ph-bold ph-${nombre}`, 'aria-hidden': 'true' });

/* ---------- Guardado en el aparato (puede no existir: todo va con try) ---------- */
const guardado = {
  quitar(k) { try { localStorage.removeItem(k); } catch { /* sin permiso */ } },
  leer(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
  poner(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch {
      if (!this.avisado) { this.avisado = true; aviso('Este aparato no deja guardar. Lo que respondas o escribas se pierde al cerrar.'); }
      return false;
    }
  },
};
const PREFS = 'una:prefs', NOTAS = 'una:notas';
const S = Object.assign(
  { libro: 'MRK', cap: 1, vers: null, donde: null, base: null, comp: null, capas: { orig: false, comp: false, ref: false, hilo: false }, nRef: 3, marcar: true, vistaVers: 'todas', letras: 'es', voz: 'auto', tam: 18, tema: 'auto', tab: 'vers' },
  guardado.leer(PREFS, {}),
);
S.vers = null;
let notas = guardado.leer(NOTAS, {}), relojAviso;
const guardarPrefs = () => guardado.poner(PREFS, { libro: S.libro, cap: S.cap, donde: S.donde, base: S.base, comp: S.comp, capas: S.capas, nRef: S.nRef, marcar: S.marcar, vistaVers: S.vistaVers, letras: S.letras, voz: S.voz, tam: S.tam, tema: S.tema, tab: S.tab });
const guardarNotas = () => guardado.poner(NOTAS, notas);

/* ---------- Datos ---------- */
let IDX = null; // { libros, versiones, fuentes }
const cache = new Map();
async function traer(ruta) {
  if (cache.has(ruta)) return cache.get(ruta);
  const p = fetch(`data/${ruta}`, { cache: 'no-cache' }).then( // siempre confirma con el servidor: así un dato corregido llega al teléfono
(r) => { if (!r.ok) throw new Error(`${r.status} ${ruta}`); return r.json(); });
  cache.set(ruta, p);
  p.catch(() => cache.delete(ruta));
  return p;
}
const libro = (id) => IDX.libros.find((l) => l.id === id);
const version = (id) => IDX.versiones.find((v) => v.id === id);
const tieneLibro = (ver, lib) => { // los libros fuera del canon solo están en algunas traducciones
  const v = version(ver), t = libro(lib).t;
  if (v.libros) return v.libros.includes(lib);
  return t === 'DC' ? !!v.dc?.includes(lib) : !v.testamento || v.testamento === t;
};
const SECCIONES = [['original', 'Textos originales'], ['antigua', 'Traducciones antiguas'], ['otra', 'Otras traducciones']];
const porSeccion = (vs) => SECCIONES.map(([k, tit]) => [tit, vs.filter((v) => (v.sec || 'otra') === k)]).filter(([, l]) => l.length);
const baseDe = (lib) => (tieneLibro(S.base, lib) ? S.base : (IDX.versiones.find((v) => v.idioma === 'es' && tieneLibro(v.id, lib)) || IDX.versiones.find((v) => tieneLibro(v.id, lib))).id);
const textoLibro = (ver, lib) => { // las traducciones secundarias vienen agrupadas en un archivo por libro
  const g = version(ver).grupo;
  return g ? traer(`v/${g}/${lib}.json`).then((o) => o[ver] || []) : traer(`v/${ver}/${lib}.json`);
};
// Los libros fuera del canon todavía no traen original palabra por palabra ni referencias cruzadas.
const origLibro = (lib) => (libro(lib).t === 'DC' ? Promise.resolve([]) : traer(`orig/${lib}.json`));
const refLibro = (lib) => (libro(lib).t === 'DC' ? Promise.resolve({}) : traer(`ref/${IDX.refs[lib]}.json`).then((g) => g[lib] || {}));
const lexico = (letra) => traer(`lex/${letra}.json`);
async function verso(ver, lib, c, v) {
  if (!tieneLibro(ver, lib)) return '';
  try { const L = await textoLibro(ver, lib); return (L[c - 1] || [])[v - 1] || ''; } catch { return ''; }
}
async function pasaje(ver, x) { // texto de una referencia; si es un rango, hasta 4 versículos seguidos
  const fin = Math.min(x.hasta || x.v, x.v + 3), partes = [];
  for (let v = x.v; v <= fin; v++) { const t = await verso(ver, x.lib, x.c, v); if (t) partes.push(t); }
  return partes.join(' ');
}
const refCorta = (lib, c, v, hasta) => `${libro(lib).ab} ${c}:${v}${hasta ? '-' + hasta : ''}`;
const refLarga = (lib, c, v) => `${libro(lib).n} ${c}${v ? ':' + v : ''}`;
const clave = (lib, c, v) => `${lib}.${c}.${v}`;
function partirRef(r) { // "MAT.28.19" o "MAT.28.19-20"
  const [lib, c, resto] = r.split('.');
  const [v, hasta] = String(resto).split('-');
  return { lib, c: +c, v: +v, hasta: hasta ? +hasta : null };
}

/* ---------- Tema y letra ---------- */
function aplicarAspecto() {
  const r = document.documentElement;
  if (S.tema === 'auto') r.removeAttribute('data-tema'); else r.dataset.tema = S.tema;
  r.style.setProperty('--tam', `${S.tam / 16}rem`);
  r.dataset.letras = S.letras; // es = el original escrito como suena; ambas; orig = solo letras originales
}

// Versículos listos para leer: si la versión está en hebreo o griego, escritos como suenan (según Letra).
async function legibles(vv, ver) {
  const i = version(ver)?.idioma;
  return vv && (i === 'he' || i === 'grc') && S.letras !== 'orig' ? Promise.all(vv.map((t) => (t ? comoSuena(t, i) : ''))) : vv;
}
// Lee un texto hebreo o griego entero en letras españolas (mismas reglas con que se armaron los datos).
const lectores = {};
async function comoSuena(texto, idioma) {
  const k = idioma === 'he' ? 'hebreo' : 'griego';
  lectores[k] ||= import(`./pron-${k}.js`).then((m) => (k === 'hebreo' ? m.pronunciarHebreo : m.pronunciarGriego));
  const leer = await lectores[k];
  return texto.split(/\s+/).filter((w) => w && !/^[ספ]$/.test(w)).map((w) => { try { return leer(w); } catch { return ''; } }).filter(Boolean).join(' ').replace(/- /g, '-');
}

/* ---------- Audio ---------- */
function botonVoz(texto, piezas, idioma, { lento = false, alIr, clase = 'btn btn-sec', tal = false } = {}) {
  if (!hayVoz()) return null;
  const b = el('button', { class: clase, type: 'button' }, icono(lento ? 'speaker-low' : 'speaker-high'), texto);
  b.addEventListener('click', () => {
    if (b.dataset.suena) { callar(); return; }
    b.dataset.suena = '1'; b.replaceChildren(icono('stop'), 'Parar');
    decir(piezas, { idioma, modo: S.voz, lento, alIr, tal })
      .then(() => b.parentNode?.querySelector('.error-voz')?.remove(), () => {
        if (!b.parentNode?.querySelector('.error-voz')) b.after(el('p', { class: 'caja caja-error error-voz', role: 'alert' }, icono('warning-circle'), el('span', { text: 'Este aparato no pudo leer en voz alta. Prueba otra voz en Letra, o abre la app en Chrome o Safari.' })));
      })
      .finally(() => { delete b.dataset.suena; b.replaceChildren(icono(lento ? 'speaker-low' : 'speaker-high'), texto); });
  });
  return b;
}

// Lee en español un texto seguido, versículo por versículo, y lleva la vista a lo que va sonando.
const botonLeer = (rotulo, textos, alIr) => botonVoz(rotulo, textos.map((s) => ({ s })), 'es', { alIr, tal: true, clase: 'btn btn-sec btn-voz' });
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function asomar(n) { const r = n.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 140) n.scrollIntoView({ block: 'center', behavior: quieto() ? 'auto' : 'smooth' }); }

/* ---------- La hoja ---------- */
const hoja = $('#hoja');
let turno = 0, pintada = '';
function esqueleto(n = 9) { return el('div', { class: 'esq', 'aria-hidden': 'true' }, Array.from({ length: n }, () => el('i'))); }

async function pintarCapitulo({ enfocar = false } = {}) {
  const mio = ++turno;
  const L = libro(S.libro);
  $('#lugarTxt').textContent = `${L.n.length > 8 ? L.ab : L.n} ${S.cap}`;
  $('#btnLugar').setAttribute('aria-label', `${L.n} ${S.cap}. Cambiar de libro o capítulo`);
  document.title = `${L.n} ${S.cap} · ${NOMBRE}`;
  const espera = setTimeout(() => { if (mio === turno) hoja.replaceChildren(esqueleto()); }, 300);
  try {
    let base = baseDe(S.libro), falta = '';
    const pedir = [textoLibro(base, S.libro)];
    pedir.push(S.capas.orig || S.capas.hilo ? origLibro(S.libro).catch(() => null) : null);
    pedir.push(S.capas.comp && S.comp && tieneLibro(S.comp, S.libro) ? textoLibro(S.comp, S.libro).catch(() => null) : null);
    pedir.push(S.capas.ref ? refLibro(S.libro).catch(() => null) : null);
    const [T, O, C0, R] = await Promise.all(pedir);
    let vv = T[S.cap - 1] || [];
    if (!vv.some(Boolean)) { // hay ediciones a las que les falta el capítulo: se muestra en otra y se avisa
      for (const x of IDX.versiones.filter((x) => x.id !== base && x.idioma === 'es' && tieneLibro(x.id, S.libro))) {
        const t = (await textoLibro(x.id, S.libro).catch(() => []))[S.cap - 1] || [];
        if (t.some(Boolean)) { falta = `${version(base).n} no tiene este capítulo con la misma numeración. Lo ves en ${x.n}.`; base = x.id; vv = t; break; }
      }
    }
    vv = await legibles(vv, base);
    const C = C0 && Object.assign([], { [S.cap - 1]: await legibles(C0[S.cap - 1], S.comp) });
    clearTimeout(espera);
    if (mio !== turno) return;
    const frag = document.createDocumentFragment();
    frag.append(
      el('div', { class: 'folio' }, el('span', { text: L.n }), el('button', { class: 'btn-version', type: 'button', 'aria-label': `Traducción: ${version(base).n}. Cambiarla`, onclick: elegirVersion }, version(base).n, icono('caret-down'))),
      el('h1', { class: 'cap-tit' }, `${L.n} ${S.cap}`, el('small', { text: 'Toca un versículo para estudiarlo, resaltarlo o compartirlo' })),
      version(base).idioma === 'es' && hayVoz() ? el('div', { class: 'fila-voz voz-cap' }, botonLeer('Escuchar', vv.filter(Boolean), (k) => { const pp = $$('.v', hoja); pp.forEach((n, j) => n.classList.toggle('sonando', j === k)); if (k >= 0 && pp[k]) asomar(pp[k]); })) : null,
      falta ? el('p', { class: 'ayuda', text: falta }) : '',
      S.capas.hilo ? el('div', { class: 'aviso-hilo' }, el('p', { class: 'ayuda', text: O?.[S.cap - 1]?.length ? 'Hilo encendido: cada señal dice cómo se une una idea con otra en el original. Toca una.' : O ? 'Hilo encendido, pero este libro no trae el original palabra por palabra.' : 'No se pudo traer el original. Revisa la conexión.' }), O ? null : el('button', { class: 'btn btn-txt', type: 'button', text: 'Reintentar', onclick: () => pintarCapitulo() }), el('button', { class: 'btn btn-txt', type: 'button', text: 'Apagar', onclick: () => ponerHilo(false) })) : '',
      base === 'una' ? el('p', { class: 'quien' }, el('b', { text: 'Traducción de esta app. ' }), 'La hizo una IA y ningún experto la ha revisado. En Versiones está el texto del que salió.') : '',
      L.q && S.cap === 1 ? (L.s ? el('details', { class: 'plegable nota-libro' }, el('summary', {}, el('strong', { text: 'Quién lo recibe y cómo leerlo' }), icono('caret-down')), el('p', { class: 'quien', text: L.q }), el('p', { class: 'quien', text: L.s }))
        : el('p', { class: 'quien' }, el('b', { text: 'Quién lo recibe. ' }), L.q)) : '',
    );
    const marcas = (EST?.hitos || []).filter((h) => h.r.startsWith(`${S.libro}.${S.cap}.`));
    vv.forEach((t, i) => {
      const n = i + 1, k = clave(S.libro, S.cap, n), nota = notas[k];
      for (const h of marcas) if (h.r === k) frag.append(el('button', { class: 'hito', type: 'button', onclick: () => abrirHito(h, n) }, h.e.startsWith('pregunta:') ? icono('question') : null,
        el('span', {}, el('strong', { text: h.t }), h.d ? el('small', { text: h.d }) : null), icono('caret-right')));
      if (!t) { // no se salta callado: puede ser una diferencia de los manuscritos
        if (n > 1 && !vv[i - 1]) return;
        let m = i; while (m + 1 < vv.length && !vv[m + 1]) m++;
        frag.append(el('p', { class: 'ayuda hueco', text: m > i ? `Del ${n} al ${m + 1}: esta versión no los trae aparte.` : `El ${n}: esta versión no lo trae aparte.` }));
        return;
      }
      const pal = O?.[S.cap - 1]?.[i], nexos = S.capas.hilo ? unicos(conectores(pal)) : [];
      const alTocar = (e) => { e.stopPropagation(); S.tab = 'razonar'; elegirVerso(n); };
      if (nexos.some((k) => k.antes)) frag.append(el('div', { class: 'nexos' }, nexos.filter((k) => k.antes).map((k) => senal(k, alTocar))));
      const p = el('p', { class: 'v', id: `v${n}`, role: 'button', tabindex: '0', dataset: { v: n, ...(nota?.c ? { color: nota.c } : {}) } },
        el('sup', { text: n }), el('span', { class: 't', text: t }),
        nota?.n ? el('i', { class: 'ph-bold ph-note con-nota', role: 'img', 'aria-label': 'Tiene nota' }) : null);
      frag.append(p);
      const capas = [];
      if (nexos.some((k) => !k.antes)) capas.push(el('div', { class: 'nexos' }, el('small', { text: 'Dentro:' }), nexos.filter((k) => !k.antes).map((k) => senal(k, alTocar))));
      if (S.capas.orig && pal?.length) capas.push(el('div', { class: 'capa-orig', dir: L.t === 'AT' ? 'rtl' : 'ltr' }, pal.map((w, wi) =>
        el('button', { class: 'pi', type: 'button', onclick: (e) => { e.stopPropagation(); palabraPendiente = wi; S.tab = 'orig'; elegirVerso(n); } },
          el('span', { class: 'o', lang: L.t === 'AT' ? 'he' : 'grc', text: w[0] }), el('span', { class: 'tr', text: w[1] || '' }), el('span', { class: 'gl', text: w[3] || '' })))));
      const otra = C?.[S.cap - 1]?.[i];
      if (otra) capas.push(el('div', { class: 'capa-comp', lang: version(S.comp).idioma }, el('b', { text: version(S.comp).corto }), otra));
      const rr = R?.[`${S.cap}:${n}`];
      if (rr?.length) capas.push(el('div', { class: 'capa-ref' }, rr.slice(0, S.nRef).map((r) => {
        const x = partirRef(r);
        if (!libro(x.lib)) return null;
        return el('button', { class: 'ref-linea', type: 'button', dataset: { r }, onclick: (e) => { e.stopPropagation(); saltar(x.lib, x.c, x.v); } },
          el('b', { text: refCorta(x.lib, x.c, x.v, x.hasta) }), el('span', { class: 'rt' }));
      })));
      if (capas.length) frag.append(el('div', { class: 'capas' }, capas));
    });
    if (!vv.length) frag.append(cajaError('Este capítulo no está en esta traducción.', 'Elegir otro capítulo', abrirLugar));
    const ant = vecino(-1), sig = vecino(1);
    const yaLeido = MK.botonLeido(S.libro, S.cap, sig); if (yaLeido && vv.length) frag.append(yaLeido);
    frag.append(el('div', { class: 'pie-cap' },
      ant ? el('button', { class: 'btn btn-sec', type: 'button', onclick: () => ir(ant.lib, ant.c) }, icono('arrow-left'), `${libro(ant.lib).ab} ${ant.c}`) : null,
      sig ? el('button', { class: 'btn btn-pri', type: 'button', onclick: () => ir(sig.lib, sig.c) }, `Seguir en ${libro(sig.lib).ab} ${sig.c}`, icono('arrow-right')) : null,
    ), el('div', { id: 'finHoja' }));
    hoja.replaceChildren(frag); pintada = `${S.libro}.${S.cap}`;
    MK.pintarCinta(); vigilarFin(); vigilarLugar(); llenarReferencias(base);
    if (S.vers) marcarSel(enfocar);
    else if (enfocar) window.scrollTo({ top: 0 });
  } catch (e) {
    clearTimeout(espera);
    if (mio !== turno) return;
    hoja.replaceChildren(cajaError('No se pudo abrir este capítulo. Revisa la conexión.', 'Reintentar', () => pintarCapitulo()));
  }
}
// Una marca lleva a un estudio («pactos»), o a una pregunta o un choque («camino:obras», «choque:judas»).
function abrirHito(h, n) {
  const [tipo, id] = h.e.includes(':') ? h.e.split(':') : ['estudio', h.e], lib = S.libro, c = S.cap;
  if (tipo === 'estudio') abrirEstudioGuiado(id); else R.abrir({ tipo, id }, { txt: `Volver a ${refLarga(lib, c, n)}`, fn: () => ir(lib, c).then(() => $(`#v${n}`, hoja)?.scrollIntoView({ block: 'center' })) });
}
// Señales del hilo: una por clase en cada versículo. Llevan palabra, sonido e ícono, no solo color.
const unicos = (l) => l.filter((k, i) => l.findIndex((x) => x.t === k.t && x.antes === k.antes) === i);
function senal(k, alTocar) {
  const t = TIPOS[k.t];
  return el(alTocar ? 'button' : 'span', { class: 'senal', ...(alTocar ? { type: 'button', onclick: alTocar, 'aria-label': `${t.es}: ${t.n}. Ver cómo se une` } : {}) }, icono(t.ico), el('b', { text: t.es }), el('small', { text: S.letras === 'orig' ? k.o : k.s }));
}
function ponerHilo(si) { S.capas.hilo = si; $('#swHilo').checked = si; guardarPrefs(); contarCapas(); pintarCapitulo(); }
let ojoRef, palabraPendiente = null;
function llenarReferencias(ver) { // el texto de cada referencia se trae cuando está por entrar a la pantalla
  ojoRef?.disconnect();
  const lineas = $$('.ref-linea', hoja);
  if (!lineas.length) return;
  ojoRef = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      ojoRef.unobserve(e.target);
      const x = partirRef(e.target.dataset.r), caja = $('.rt', e.target);
      const poner = (t) => { caja.textContent = t; caja.classList.add('lista-ya'); };
      pasaje(tieneLibro(ver, x.lib) ? ver : baseDe(x.lib), x).then((t) => poner(t || 'Abrir pasaje'), () => poner('No se pudo traer el texto. Toca para abrir el pasaje.'));
    }
  }, { rootMargin: '800px 0px' });
  lineas.forEach((l) => ojoRef.observe(l));
}
function cajaError(msg, accion, fn) {
  return el('div', { class: 'vacio' }, el('div', { class: 'caja caja-error' }, icono('warning-circle'), el('span', { text: msg })),
    accion ? el('button', { class: 'btn btn-sec', type: 'button', text: accion, onclick: fn }) : null);
}
// Dónde va leyendo: el versículo que está arriba en la pantalla. Así «Seguir» vuelve al punto, no al comienzo.
let ojoLugar, relojLugar;
function vigilarLugar() {
  ojoLugar?.disconnect();
  const visibles = new Set(), lib = S.libro, c = S.cap;
  ojoLugar = new IntersectionObserver((ee) => {
    if ($('#vista-leer').hidden) return;
    for (const e of ee) e.isIntersecting ? visibles.add(+e.target.dataset.v) : visibles.delete(+e.target.dataset.v);
    if (!visibles.size) return;
    const v = Math.min(...visibles); clearTimeout(relojLugar);
    relojLugar = setTimeout(() => { if (pila.length || (S.donde?.lib === lib && S.donde.c === c && S.donde.v === v)) return; S.donde = { lib, c, v }; guardarPrefs(); }, 400);
  }, { rootMargin: '-72px 0px -55% 0px' });
  $$('.v', hoja).forEach((n) => ojoLugar.observe(n));
}
function irAlPunto(v) { if (v > 1) $(`#v${v}`, hoja)?.scrollIntoView({ block: 'start' }); }
// Volver a donde iba, sin abrir el panel de estudio.
function seguirLeyendo() { const d = S.donde || { lib: S.libro, c: S.cap, v: 1 }; return ir(d.lib, d.c).then(() => irAlPunto(d.v)); }
function elegirVersion() { abrirPanel('#panelLetra'); ayudaVoz(); const d = $('#panelLetra .plegable'); d.open = true; $('summary', d).focus({ preventScroll: true }); d.scrollIntoView({ block: 'start' }); }
function vecino(d) {
  const i = IDX.libros.findIndex((l) => l.id === S.libro);
  let c = S.cap + d, li = i;
  if (c < 1) { li--; if (li < 0) return null; c = IDX.libros[li].c; }
  else if (c > IDX.libros[i].c) { li++; if (li >= IDX.libros.length) return null; c = 1; }
  return { lib: IDX.libros[li].id, c };
}
function marcarSel(mover) {
  $$('.v.sel', hoja).forEach((n) => n.classList.remove('sel'));
  const n = $(`#v${S.vers}`, hoja);
  if (!n) return;
  n.classList.add('sel');
  if (mover) n.scrollIntoView({ block: 'start' }); // sin desplazamiento suave: al abrirse el panel se cortaba y la hoja quedaba arriba
}
hoja.addEventListener('click', (e) => { const p = e.target.closest('.v'); if (p) elegirVerso(+p.dataset.v); });
hoja.addEventListener('keydown', (e) => {
  const p = e.target.closest?.('.v');
  if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); elegirVerso(+p.dataset.v); }
});

/* ---------- Navegación ---------- */
const pila = []; // para "Volver" al saltar por referencias
function ponerHash() { try { history.replaceState(history.state, '', `#${S.libro}-${S.cap}${S.vers ? '-' + S.vers : ''}`); } catch { /* marco sin historial */ } }
function ir(lib, c, v = null, { deHistoria = false } = {}) {
  S.libro = lib; S.cap = c; S.vers = v;
  if (!deHistoria) { pila.length = 0; pintarVolver(); }
  guardarPrefs(); ponerHash(); mostrarVista('leer');
  const lista = pintarCapitulo({ enfocar: true });
  if (v) abrirEstudio(); else cerrarEstudio();
  return lista;
}
function saltar(lib, c, v) {
  pila.push({ lib: S.libro, c: S.cap, v: S.vers });
  ir(lib, c, v, { deHistoria: true });
  pintarVolver();
}
// Ir a leer desde otra parte de la app: arriba queda el botón para volver justo ahí.
function irDesde(txt, fn, lib, c, v) { pila.push({ txt, fn }); ir(lib, c, v, { deHistoria: true }); pintarVolver(); }
function pintarVolver() {
  const caja = $('#volver'), a = pila[pila.length - 1];
  caja.hidden = !a;
  if (!a) return;
  caja.replaceChildren(el('button', { class: 'btn btn-txt', type: 'button', onclick: () => { pila.pop(); if (a.fn) { cerrarEstudio(); pintarVolver(); a.fn(); return; } ir(a.lib, a.c, a.v, { deHistoria: true }); pintarVolver(); } },
    icono('arrow-u-up-left'), a.fn ? `Volver a: ${a.txt}` : `Volver a ${a.v ? refCorta(a.lib, a.c, a.v) : libro(a.lib).ab + ' ' + a.c}`));
}
function elegirVerso(n) {
  S.vers = n; ponerHash(); abrirEstudio(); marcarSel(innerWidth < 840);
}
function leerHash() {
  const m = /^#([A-Z0-9]{3})-(\d+)(?:-(\d+))?$/.exec(location.hash);
  if (!m || !libro(m[1])) return false;
  const c = Math.min(+m[2], libro(m[1]).c) || 1;
  S.libro = m[1]; S.cap = c; S.vers = m[3] ? +m[3] : null;
  return true;
}
// Cada pantalla que se arma pide un turno; al salir de ella, lo que llegue tarde ya no se pinta.
const turnoCaja = { n: 0 };
const VISTAS = { hoy: 'Hoy', buscar: 'Buscar', notas: 'Mis notas', estudios: 'Estudios', razonar: 'Estudiar' };
let vistaActual = 'leer';
function mostrarVista(v) {
  vistaActual = v; if (v !== 'hoy') dejarRastro();
  if (v !== 'razonar') turnoCaja.n++;
  document.title = `${VISTAS[v] || `${libro(S.libro).n} ${S.cap}`} · ${NOMBRE}`;
  for (const s of $$('.vista')) s.hidden = s.id !== `vista-${v}`;
  for (const c of $$('.video')) if (c.querySelector('iframe')) c.replaceChildren(); // un video escondido seguiría sonando
  for (const b of $$('#nav button')) { if (b.dataset.vista === (v === 'estudios' ? 'razonar' : v)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  $('#barra').dataset.vista = v;
  if (v !== 'leer') { cerrarEstudio(); $('#bajar').hidden = true; }
  if (v === 'buscar') setTimeout(() => $('#q').focus(), 50);
  if (v === 'notas') { $('#copiaFila').replaceChildren(RP.fila()); pintarNotas(); }
  if (v === 'hoy') { try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* marco sin historial */ } PL.pintar(); }
  if (v === 'estudios') pintarEstudios();
  window.scrollTo({ top: 0 }); vigilarFin();
}
// Al cambiar de pantalla, el foco va al comienzo: así el lector de pantalla dice dónde quedó la persona.
function anunciar(caja) {
  const n = $('.paso, .titulo', caja), t = $('.titulo, .pregunta', caja);
  if (t) document.title = `${t.textContent} · ${NOMBRE}`;
  if (n) { n.tabIndex = -1; n.focus({ preventScroll: true }); }
}
$('#nav').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  callar(); const v = b.dataset.vista;
  if (v === 'razonar') { R.inicio(); return; }
  if (v === 'hoy') PL.hoy();
  if (v === 'leer') { if (vistaActual !== 'leer') seguirLeyendo(); return; }
  mostrarVista(v);
});

/* ---------- Estudios guiados: una pregunta, un paso por pantalla ---------- */
const CONCL = 'una:estudios';
let EST = null, estActual = null; // EST = { estudios, hitos }
const conclusiones = guardado.leer(CONCL, {}); // { id: { paso, texto } }
// cita: abre en el paso que trata ese texto («MRK.16.»); sin cita, donde iba la persona.
async function abrirEstudioEn(id, desde, cita) {
  try { EST ||= await traer('estudios.json'); } catch { aviso('No se pudo abrir el estudio. Revisa la conexión.'); return; }
  const i = cita ? EST.estudios.find((x) => x.id === id)?.pasos.findIndex((p) => p.p?.some((y) => y.r.startsWith(cita))) ?? -1 : -1;
  abrirEstudioGuiado(id, i >= 0 ? i : conclusiones[id]?.paso, desde);
}
function abrirEstudioGuiado(id, paso, desde) {
  const e = EST?.estudios.find((x) => x.id === id);
  if (!e) return;
  estActual = { e, paso: paso ?? 0, desde: desde || ($('#vista-leer').hidden ? null : { lib: S.libro, c: S.cap }) };
  mostrarVista('estudios');
}
async function pintarEstudios() {
  const caja = $('#estudiosCaja');
  if (!EST) { caja.replaceChildren(esqueleto(5)); try { EST = await traer('estudios.json'); } catch { caja.replaceChildren(cajaError('No se pudieron abrir los estudios. Revisa la conexión.', 'Reintentar', pintarEstudios)); return; } }
  if (estActual) { if (await pintarPaso(caja)) anunciar(caja); return; }
  const campo = el('input', { id: 'qEstudio', type: 'search', placeholder: 'Ej.: alma', autocomplete: 'off', spellcheck: 'false' }), zona = el('div');
  const pintar = () => {
    const q = sinTildes(campo.value.trim()), lista = EST.estudios.filter((e) => !q || sinTildes(`${e.t} ${e.d}`).includes(q));
    zona.replaceChildren(...(lista.length ? [...new Set(lista.map((e) => e.g))].flatMap((g) => [el('h2', { class: 'tema-est', text: g }), el('ul', { class: 'lista lista-est' }, lista.filter((e) => e.g === g).map((e) => {
      const g = conclusiones[e.id], total = e.pasos.length + 1;
      return el('li', {}, el('button', { class: 'fila-btn', type: 'button', onclick: () => abrirEstudioGuiado(e.id, g?.paso && g.paso < total ? g.paso : 0) },
        el('strong', { text: e.t }), el('span', { class: 'ayuda', text: e.d }),
        el('small', { text: g?.texto ? 'Con tu conclusión' : g?.paso ? `Vas en el paso ${g.paso + 1} de ${total}` : `${total} pasos` })));
    }))]) : [el('p', { class: 'estado', text: 'Ningún estudio habla de eso todavía. Búscalo en los textos, con Buscar, o haz el tuyo.' }), el('button', { class: 'btn btn-sec', type: 'button', text: 'Hacer mi propio estudio', onclick: () => MP.abrir() })]));
    vigilarFin();
  };
  campo.addEventListener('input', pintar);
  caja.replaceChildren(
    el('button', { class: 'btn btn-txt', type: 'button', onclick: () => R.inicio() }, icono('arrow-left'), 'Estudiar'), el('h1', { class: 'titulo', text: 'Estudios guiados' }),
    el('p', { class: 'ayuda', text: 'Una pregunta, los versículos lado a lado y las lecturas que existen. La conclusión la escribes tú.' }),
    el('label', { class: 'etq', for: 'qEstudio', text: 'Buscar un estudio' }), el('div', { class: 'campo-buscar' }, icono('magnifying-glass'), campo), zona, el('div', { class: 'fin-vista' }));
  pintar();
}
async function pintarPaso(caja) {
  const { e, paso } = estActual, total = e.pasos.length + 1, ultimo = paso === total - 1;
  (conclusiones[e.id] ||= {}).paso = paso; guardado.poner(CONCL, conclusiones);
  const t = ++turnoCaja.n, mover = (d) => { if (!estActual) return; estActual.paso = paso + d; callar(); pintarPaso(caja).then((si) => { if (si) { window.scrollTo({ top: 0 }); anunciar(caja); } }); };
  const salir = () => { const d = estActual.desde; estActual = null; callar(); if (d?.fn) d.fn(); else if (d) ir(d.lib, d.c); else { pintarEstudios(); window.scrollTo({ top: 0 }); } };
  const aqui = { ...estActual }, volver = () => { estActual = aqui; mostrarVista('estudios'); };
  const cab = [
    el('button', { class: 'btn btn-txt', type: 'button', onclick: salir }, icono('arrow-left'), estActual.desde?.fn ? estActual.desde.txt : estActual.desde ? `Volver a ${libro(estActual.desde.lib).n} ${estActual.desde.c}` : 'Todos los estudios'),
    el('p', { class: 'paso', text: `Paso ${paso + 1} de ${total}` }),
  ];
  if (!ultimo) {
    const P = e.pasos[paso];
    const pasajes = await Promise.all((P.p || []).map((p) => pintarPasaje(p, volver, e.t)));
    if (t !== turnoCaja.n) return false; // la persona ya está en otra parte
    caja.replaceChildren(...cab, el('h1', { class: 'titulo', text: P.t }), ...P.x.map((t) => el('p', { class: 'parrafo', text: t })), ...pasajes,
      el('div', { class: 'pie-cap' },
        paso ? el('button', { class: 'btn btn-sec', type: 'button', onclick: () => mover(-1) }, icono('arrow-left'), 'Atrás') : null,
        el('button', { class: 'btn btn-pri', type: 'button', onclick: () => mover(1) }, 'Seguir', icono('arrow-right'))), el('div', { class: 'fin-vista' }));
    vigilarFin(); return true;
  }
  const area = el('textarea', { id: 'conclusion', rows: '5', placeholder: 'Escribe lo que entiendes tú' });
  area.value = conclusiones[e.id].texto || '';
  const estado = el('p', { class: 'ayuda', role: 'status', text: 'Se guarda sola en este aparato.' });
  let reloj;
  area.addEventListener('input', () => { clearTimeout(reloj); reloj = setTimeout(() => { conclusiones[e.id].texto = area.value.trim(); estado.textContent = guardado.poner(CONCL, conclusiones) ? 'Guardado en este aparato.' : 'No se pudo guardar en este aparato.'; }, 400); });
  caja.replaceChildren(...cab, el('h1', { class: 'titulo', text: 'Las lecturas que existen' }),
    el('div', { class: 'lecturas' }, e.lecturas.map((l) => el('section', { class: 'lectura' }, el('h2', { text: l.q }), el('p', { class: 'quien-dice', text: l.a }), el('p', { text: l.x }),
      el('p', { class: 'ayuda', text: l.f }), l.c ? el('p', { class: 'ayuda' }, el('b', { text: 'A tener en cuenta: ' }), l.c) : null))),
    el('h2', { class: 'sub-est', text: 'Dónde chocan' }), el('p', { class: 'parrafo', text: e.chocan }),
    el('h2', { class: 'sub-est', text: 'Tu conclusión' }), el('label', { class: 'etq', for: 'conclusion', text: e.pregunta }), area, estado,
    el('div', { class: 'pie-cap' }, el('button', { class: 'btn btn-sec', type: 'button', onclick: () => mover(-1) }, icono('arrow-left'), 'Atrás'),
      el('button', { class: 'btn btn-pri', type: 'button', onclick: () => { conclusiones[e.id].texto = area.value.trim(); conclusiones[e.id].t = Date.now(); guardado.poner(CONCL, conclusiones); salir(); } }, 'Terminar')),
    R.sigueCon('estudio', e.id), el('div', { class: 'fin-vista' }));
  vigilarFin(); return true;
}
// p.f: frase exacta del pasaje que importa cuando el párrafo es muy largo; el resto queda a un toque.
function textoPasaje(dd, t, f) {
  const i = f ? t.indexOf(f) : -1;
  if (i < 0) { dd.append(t); return dd; }
  const corto = `${i ? '… ' : ''}${f}${i + f.length < t.length ? ' …' : ''}`, txt = document.createTextNode(corto);
  const b = el('button', { class: 'btn btn-txt ver-todo', type: 'button', 'aria-expanded': 'false', text: 'Leer el párrafo completo', onclick: () => {
    const abrir = txt.data === corto; txt.data = abrir ? t : corto; b.setAttribute('aria-expanded', String(abrir)); b.textContent = abrir ? 'Ver solo la frase' : 'Leer el párrafo completo';
  } });
  dd.append(txt, b); return dd;
}
async function pintarPasaje(p, volver, txt = 'donde ibas') { // p.r puede ser un versículo o un rango
  const x = partirRef(p.r), vs = p.v.filter((id) => version(id) && tieneLibro(id, x.lib)), nn = Array.from({ length: (x.hasta || x.v) - x.v + 1 }, (_, i) => x.v + i);
  const abrir = (v) => (volver ? irDesde(txt, volver, x.lib, x.c, v) : ir(x.lib, x.c, v));
  const llego = await Promise.all(vs.map((id) => textoLibro(id, x.lib).then(() => true, () => false)));
  if (vs.length && !llego.includes(true)) { // sin conexión no se deja el hueco callado
    const sec = el('section', { class: 'pasaje' }, el('h2', { text: `${refLarga(x.lib, x.c, x.v)}${x.hasta ? '-' + x.hasta : ''}` }), cajaError('No se pudo traer este texto. Revisa la conexión.', 'Reintentar', () => pintarPasaje(p, volver, txt).then((n) => sec.replaceWith(n))));
    return sec;
  }
  const [tt, O] = await Promise.all([Promise.all(vs.map(async (id) => (await legibles(await Promise.all(nn.map((v) => verso(id, x.lib, x.c, v))), id)).filter(Boolean).join(' '))), p.w ? origLibro(x.lib).catch(() => null) : null]);
  const claves = nn.flatMap((v) => (O?.[x.c - 1]?.[v - 1] || []).map((w, i) => [w, i, v])).filter(([w], k, l) => p.w?.includes(w[2]) && (nn.length === 1 || l.findIndex(([y]) => y[2] === w[2]) === k));
  return el('section', { class: 'pasaje' },
    el('h2', {}, el('button', { class: 'enlace', type: 'button', onclick: () => { S.tab = 'orig'; abrir(x.v); } }, `${refLarga(x.lib, x.c, x.v)}${x.hasta ? '-' + x.hasta : ''}`, icono('arrow-right'))),
    el('dl', {}, vs.map((id, i) => (tt[i] ? [el('dt', { text: version(id).corto }), textoPasaje(el('dd', { lang: version(id).idioma }), tt[i], p.f)] : null))),
    claves.length ? el('div', { class: 'piezas' }, claves.map(([w, i, v]) => el('button', { class: 'pieza pieza-btn', type: 'button', onclick: () => { palabraPendiente = i; S.tab = 'orig'; abrir(v); } },
      el('strong', { text: S.letras === 'orig' ? w[0] : w[1] || w[0] }), el('small', { text: w[3] || '' })))) : null);
}

/* ---------- Botón Bajar: aparece mientras quede texto debajo ---------- */
let ojo;
function vigilarFin() {
  ojo?.disconnect();
  const vista = $('.vista:not([hidden])'), fin = $('#finHoja, .fin-vista', vista);
  if (!fin) { $('#bajar').hidden = true; return; }
  ojo = new IntersectionObserver(([x]) => {
    $('#bajar').hidden = !x.target.offsetParent || x.isIntersecting || x.boundingClientRect.top < 0 || (!$('#estudio').hidden && innerWidth < 840);
  });
  ojo.observe(fin);
}
$('#bajar').addEventListener('click', () => window.scrollBy({ top: innerHeight * 0.75, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));

/* ---------- Panel de estudio ---------- */
const estudio = $('#estudio'), cuerpo = $('#estCuerpo');
let turnoEst = 0, cortarIA = null;
function abrirEstudio() {
  estudio.hidden = false;
  $('#marco').classList.add('con-estudio');
  if (innerWidth < 840) $('#bajar').hidden = true;
  pintarEstudio();
}
function cerrarEstudio() {
  if (estudio.hidden) return;
  callar();
  estudio.hidden = true; estudio.classList.remove('amplio');
  $('#marco').classList.remove('con-estudio');
  cortarIA?.abort();
  S.vers = null; ponerHash();
  $$('.v.sel', hoja).forEach((n) => n.classList.remove('sel'));
  vigilarFin();
}
$('#estCerrar').addEventListener('click', cerrarEstudio);
$('#estCompartir').addEventListener('click', () => COMP.abrir(S.libro, S.cap, S.vers));
// Resaltar de un toque: amarillo, y otro toque lo quita. Los demás colores están en «Mi nota».
$('#estResaltar').addEventListener('click', () => {
  const k = clave(S.libro, S.cap, S.vers), n = notas[k] || { c: '', n: '' }, c = n.c ? '' : 'amarillo';
  if (!c && !n.n) delete notas[k]; else notas[k] = { c, n: n.n, t: Date.now() };
  guardarNotas(); const p = $(`#v${S.vers}`, hoja); if (p) { if (c) p.dataset.color = c; else delete p.dataset.color; }
  pintarResaltar(); if (S.tab === 'nota') pintarEstudio();
});
$('#estMarcador').addEventListener('click', () => MK.alternar(S.libro, S.cap, S.vers, pintarMarcador));
function pintarMarcador() { if (S.vers) $('#estMarcador').setAttribute('aria-pressed', String(MK.esAqui(S.libro, S.cap, S.vers))); }
function pintarResaltar() { const si = !!notas[clave(S.libro, S.cap, S.vers)]?.c; $('#estResaltar').setAttribute('aria-pressed', String(si)); $('#estResaltar span').textContent = si ? 'Resaltado' : 'Resaltar'; }
$('#estCopiar').addEventListener('click', () => { const { libro: l, cap: c, vers: v } = S; copiar(verso(baseDe(l), l, c, v).then((t) => `${t}\n${refLarga(l, c, v)} (${version(baseDe(l)).n})`), 'Versículo copiado'); });
$('#estAmpliar').addEventListener('click', () => {
  const a = estudio.classList.toggle('amplio');
  $('#estAmpliar').setAttribute('aria-label', a ? 'Reducir panel' : 'Ampliar panel');
  $('#estAmpliar').replaceChildren(icono(a ? 'arrows-in-simple' : 'arrows-out-simple'));
});
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { S.tab = b.dataset.tab; guardarPrefs(); pintarEstudio(); } });

async function pintarEstudio() {
  const mio = ++turnoEst;
  cortarIA?.abort();
  const { libro: lib, cap: c, vers: v } = S;
  $('#estRef').textContent = refLarga(lib, c, v); pintarResaltar(); pintarMarcador();
  const base = baseDe(lib);
  verso(base, lib, c, v).then((t) => { if (mio === turnoEst) $('#estTxt').textContent = t; });
  for (const b of $$('#tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === S.tab));
  $(`#tabs button[data-tab="${S.tab}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  cuerpo.scrollTop = 0;
  const espera = setTimeout(() => { if (mio === turnoEst) cuerpo.replaceChildren(esqueleto(5)); }, 300);
  let nodo;
  try { nodo = await ({ orig: tabOriginal, vers: tabVersiones, ref: tabReferencias, razonar: tabRazonar, ia: tabPreguntar, nota: tabNota }[S.tab])(lib, c, v, base); }
  catch { nodo = cajaError('No se pudo cargar esta parte. Revisa la conexión.', 'Reintentar', pintarEstudio); }
  clearTimeout(espera);
  if (mio === turnoEst) cuerpo.replaceChildren(nodo);
}

const MORF_AYUDA = 'Código de análisis gramatical de la fuente';
async function tabOriginal(lib, c, v) {
  const at = libro(lib).t === 'AT';
  const O = await origLibro(lib);
  const pal = O?.[c - 1]?.[v - 1] || [];
  if (!pal.length) return el('div', { class: 'vacio' }, el('p', { text: libro(lib).t === 'DC' ? 'Este libro no tiene todavía el original palabra por palabra. En Versiones están los textos antiguos que sí hay para comparar.' : 'Este versículo no tiene texto original alineado en la fuente. Mira la pestaña Versiones para comparar traducciones.' }));
  const caja = el('div');
  const ficha = el('div', { class: 'ficha', 'aria-live': 'polite' });
  const fila = el('div', { class: 'palabras', dir: at ? 'rtl' : 'ltr' });
  const audio = (o, tr, idioma = at ? 'he' : 'grc') => hayVoz() && el('div', { class: 'fila-voz' },
    botonVoz('Escuchar', [{ o: o.split(/[,;]/)[0], s: tr }], idioma), botonVoz('Más despacio', [{ o: o.split(/[,;]/)[0], s: tr }], idioma, { lento: true }));
  const abrir = async (w, boton) => {
    $$('.pal', fila).forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));
    const [o, tr, st, gl, morf, en, piezas] = w;
    ficha.replaceChildren(el('h3', { text: S.letras === 'orig' ? o : tr || o }), esqueleto(2));
    let ent = null;
    if (st) { try { ent = (await lexico(st[0]))[st]; } catch { /* sin léxico */ } }
    ficha.replaceChildren(...[
      el('h3', { class: 'lema' }, el('span', { class: 'tr', text: ent?.[1] || tr || '' }), el('span', { class: 'o', lang: at ? 'he' : 'grc', style: `font-family:var(${at ? '--heb' : '--gri'})`, text: ent?.[0] || o })),
      el('p', { class: 'def', text: ent?.[2] || gl || 'Sin definición en la fuente.' }),
      at && /[\u05BE\s-]/.test((ent?.[0] || '').split(/[,;]/)[0].trim()) ? audio(ent[0], ent[1]) : audio(o, tr), // «beit-» + «el»: se oye el nombre entero
      el('dl', {},
        el('dt', { text: 'En este versículo' }), el('dd', { text: S.letras === 'es' ? tr || o : S.letras === 'orig' ? o : `${tr || ''} · ${o}` }),
        en ? [el('dt', { text: 'Aquí se traduce (inglés)' }), el('dd', { lang: 'en', text: en })] : null,
        st ? [el('dt', { text: 'Número Strong' }), el('dd', { text: st })] : null,
        morf ? [el('dt', { text: 'Gramática' }), el('dd', { text: morf, title: MORF_AYUDA })] : null,
      ),
      piezas?.length > 1 ? el('div', { class: 'bloque' }, el('h4', { text: 'Las piezas de esta palabra' }),
        el('div', { class: 'piezas' }, piezas.map((x, i) => [i ? el('span', { class: 'mas', 'aria-hidden': 'true', text: '+' }) : null,
          el('span', { class: 'pieza' }, el('strong', { text: S.letras === 'orig' ? x[0] : x[1] || x[0] }), S.letras === 'ambas' ? el('span', { class: 'o', lang: 'he', text: x[0] }) : null, el('small', { text: x[2] || '' }))]))) : null,
      await raices(st, ent, (s2) => verEntrada(s2, () => abrir(w, boton))),
      await apariciones(st, clave(lib, c, v)),
      st === 'H3068' || st === 'H3069' ? el('div', { class: 'caja caja-info' }, icono('info'), el('span', { text: 'Es el Nombre de Dios, cuatro consonantes: YHVH. El texto hebreo no trae sus vocales propias. La tradición judía no lo pronuncia y lee «Adonái» (Señor) o «HaShem» (el Nombre); la Reina-Valera lo escribe «Jehová»; muchos estudiosos proponen «Yahvé». Esta app lo deja como YHVH para no escoger por ti.' })) : null,
      st ? el('button', { class: 'btn btn-sec', type: 'button', onclick: () => { S.tab = 'ia'; guardarPrefs(); pintarEstudio().then(() => lanzarIA(`Explícame la palabra ${ent?.[0] || o} (${st}) en ${refLarga(lib, c, v)}: qué significa, qué matices tiene y cómo la han traducido.`)); } }, icono('chats'), 'Preguntar por esta palabra') : null,
    ].filter(Boolean));
    ficha.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  // De dónde viene la palabra: las raíces de las que está hecha (Bet-el = casa + Dios). Se puede seguir hacia atrás.
  const raices = async (st, ent, alTocar) => {
    const r = ent?.[3];
    if (!r?.de?.length && !r?.tipo) return null;
    const fichas = (await Promise.all((r.de || []).map(async (s2) => { try { return [s2, (await lexico(s2[0]))[s2]]; } catch { return [s2, null]; } }))).filter(([, e]) => e);
    const TIPOS = { compuesto: 'Está hecha de', derivado: 'Viene de', equivalente: 'Es la misma palabra que', primaria: 'Es una raíz: no viene de otra palabra.', desuso: 'Viene de una raíz que ya no aparece en la Biblia.', extranjero: 'Es una palabra tomada de otro idioma.', propio: 'Es un nombre propio.' };
    const dice = TIPOS[r.tipo] || 'Viene de', frase = dice.endsWith('.') ? 'Viene de' : dice;
    return el('div', { class: 'bloque' }, el('h4', { text: 'De dónde viene' }),
      fichas.length ? [el('p', { class: 'ayuda', text: r.duda ? `Posiblemente ${frase.toLowerCase()}` : frase }),
        el('div', { class: 'piezas' }, fichas.map(([s2, e], i) => [i ? el('span', { class: 'mas', 'aria-hidden': 'true', text: '+' }) : null,
          el('button', { class: 'pieza pieza-btn', type: 'button', onclick: () => alTocar(s2) }, el('strong', { text: S.letras === 'orig' ? e[0] : e[1] || e[0] }), el('small', { text: (e[2] || '').split(' / ')[0] }))]))]
        : el('p', { class: 'ayuda', text: dice.endsWith('.') ? dice : 'La fuente no dice de qué palabra viene.' }),
      el('p', { class: 'ayuda', text: 'Según el diccionario de Strong (1890). Algunas raíces hoy se discuten.' }),
      r.hijos ? el('p', { class: 'ayuda', text: `De esta salen ${r.hijos} palabra${r.hijos === 1 ? '' : 's'} más del diccionario.` }) : null);
  };
  const verEntrada = async (st, volver) => {
    let ent = null;
    try { ent = (await lexico(st[0]))[st]; } catch { /* sin léxico */ }
    if (!ent) return;
    const heb = st[0] === 'H';
    ficha.replaceChildren(...[
      el('button', { class: 'btn btn-sec', type: 'button', onclick: volver }, icono('arrow-left'), 'Volver a la palabra del versículo'),
      el('h3', { class: 'lema' }, el('span', { class: 'tr', text: ent[1] || '' }), el('span', { class: 'o', lang: heb ? 'he' : 'grc', style: `font-family:var(${heb ? '--heb' : '--gri'})`, text: ent[0] })),
      el('p', { class: 'def', text: ent[2] || 'Sin definición en la fuente.' }),
      audio(ent[0], ent[1], heb ? 'he' : 'grc'),
      el('dl', {}, el('dt', { text: 'Número Strong' }), el('dd', { text: st })),
      await raices(st, ent, (s2) => verEntrada(s2, () => verEntrada(st, volver))),
      await apariciones(st, clave(lib, c, v)),
    ].filter(Boolean));
    ficha.scrollIntoView({ block: 'start' });
  };
  const botones = [];
  pal.forEach((w) => {
    const b = el('button', { class: 'pal', type: 'button', 'aria-pressed': 'false' },
      el('span', { class: 'o', lang: at ? 'he' : 'grc', text: w[0] }), el('span', { class: 'tr', text: w[1] || '' }), el('span', { class: 'gl', text: w[3] || '' }));
    b.addEventListener('click', () => abrir(w, b));
    fila.append(b); botones.push(b);
  });
  if (palabraPendiente != null && pal[palabraPendiente]) { const i = palabraPendiente; setTimeout(() => abrir(pal[i], botones[i]), 0); }
  palabraPendiente = null;
  caja.append(
    el('p', { class: 'ayuda', text: `${at ? (S.letras === 'es' ? 'Hebreo (o arameo), escrito como suena.' : 'Hebreo: se lee de derecha a izquierda.') : (S.letras === 'es' ? 'Griego, escrito como suena.' : 'Griego.')} Toca una palabra para ver qué significa.` }),
    botonVoz('Escuchar el versículo', pal.map((w) => ({ o: w[0], s: w[1] })), at ? 'he' : 'grc', { alIr: (i) => botones.forEach((b, j) => b.classList.toggle('sonando', j === i)) }),
    fila, ficha,
    el('p', { class: 'nota-idioma', text: 'Cada palabra está escrita como suena leída en español: la tilde marca dónde va la fuerza; «j» suena como en «jamón», «sh» como en «show», «ts» como en «pizza», «th» como la z de España. En Letra puedes ver también las letras originales. Los significados vienen de un diccionario abierto traducido de forma automática: pueden tener errores. Compáralos con las Versiones.' }),
  );
  return caja;
}

// Dónde más está la misma palabra del original, y cómo la tradujeron en cada lugar.
async function apariciones(st, aqui) {
  if (!st) return null;
  let d; try { d = (await traer(`conc/${st.slice(0, 2)}.json`))[st]; } catch { return el('div', { class: 'bloque' }, el('h4', { text: 'Dónde más aparece' }), el('p', { class: 'ayuda', text: 'No se pudo traer la lista. Revisa la conexión y vuelve a tocar la palabra.' })); }
  if (!d) return null;
  let pos = 0;
  const todas = d.r.map((x, i) => { pos += x; return { lib: IDX.libros[Math.floor(pos / 1e6) - 1].id, c: Math.floor(pos / 1e3) % 1e3, v: pos % 1e3, g: d.t[d.k[i]][0] }; });
  const otras = todas.filter((x, i) => clave(x.lib, x.c, x.v) !== aqui && (!i || clave(x.lib, x.c, x.v) !== clave(todas[i - 1].lib, todas[i - 1].c, todas[i - 1].v)));
  const modos = d.t.filter(([g]) => g);
  const ul = el('ul', { class: 'lista' });
  const mas = el('button', { class: 'btn btn-sec', type: 'button' });
  let van = 0, vista = otras;
  // Por libro: así se ve cómo usa la palabra cada autor.
  const porLibro = new Map(); for (const x of otras) porLibro.set(x.lib, (porLibro.get(x.lib) || 0) + 1);
  const libros = [...porLibro].sort((a, b) => b[1] - a[1]), chips = el('div', { class: 'opciones en-fila', role: 'group', 'aria-label': 'Ver solo un libro' });
  const ponerChips = (todos) => chips.replaceChildren(...[[null, otras.length], ...(todos ? libros : libros.slice(0, 5))].map(([l, n]) => el('button', { class: 'opcion', type: 'button', 'aria-pressed': String(l === null ? vista === otras : vista !== otras && vista[0].lib === l), onclick: () => { vista = l ? otras.filter((x) => x.lib === l) : otras; van = 0; ul.replaceChildren(); ponerChips(todos); seguir(); } }, icono('check-circle'), el('span', { text: `${l ? libro(l).n : 'Todos'} (${n.toLocaleString('es-CO')})` }))),
    ...(todos || libros.length <= 5 ? [] : [el('button', { class: 'btn btn-txt', type: 'button', text: `Ver los ${libros.length} libros`, onclick: () => ponerChips(true) })]));
  if (libros.length > 1 && otras.length > 8) ponerChips(false);
  const seguir = () => {
    const tanda = vista.slice(van, van + 8); van += tanda.length;
    for (const x of tanda) {
      const t = el('span', { class: 'cuerpo' });
      verso(baseDe(x.lib), x.lib, x.c, x.v).then(async (y) => { t.textContent = (await legibles([y], baseDe(x.lib)))[0]; });
      ul.append(el('li', {}, el('button', { class: 'fila-btn', type: 'button', onclick: () => saltar(x.lib, x.c, x.v) },
        el('span', { class: 'cab' }, el('span', { text: refLarga(x.lib, x.c, x.v) }), x.g ? el('small', { lang: 'en', text: x.g }) : null), t)));
    }
    mas.hidden = van >= vista.length;
    mas.textContent = `Ver más (quedan ${(vista.length - van).toLocaleString('es-CO')})`;
  };
  mas.addEventListener('click', seguir);
  if (otras.length) seguir(); else mas.hidden = true;
  return el('div', { class: 'bloque' }, el('h4', { text: 'Dónde más aparece' }),
    el('p', { class: 'ayuda', text: otras.length ? `${todas.length.toLocaleString('es-CO')} ${todas.length === 1 ? 'vez' : 'veces'} en la Biblia. Abajo, los otros ${otras.length.toLocaleString('es-CO')} versículos donde está.` : 'Solo aparece aquí en toda la Biblia.' }),
    modos.length > 1 ? el('p', { class: 'ayuda' }, 'En inglés la traducen así: ', el('span', { lang: 'en', text: modos.slice(0, 6).map(([g, n]) => `${g} (${n})`).join(', ') + (modos.length > 6 ? '…' : '.') })) : null,
    chips.children.length ? chips : null, ul, mas);
}

// El texto con lo que cambia marcado. Lo que el otro trae y este no va entre corchetes, fuera del texto.
const marcado = (base, t) => cambios(base, t).map(([s, m, falta]) => (falta ? el('small', { class: 'falta', text: ` [no trae: ${falta}] ` }) : m ? el('mark', { class: 'cambia', text: s }) : s));
// Al volver a pintar el panel, el foco regresa al mismo control.
const repintar = (cual) => { const y = cuerpo.scrollTop; pintarEstudio().then(() => { cuerpo.scrollTop = y; $(cual, cuerpo)?.focus({ preventScroll: true }); }); };
async function tabVersiones(lib, c, v, base) {
  const ul = el('ul', { class: 'lista' }), enBase = await verso(base, lib, c, v), idiomaBase = version(base).idioma;
  // Se puede ver solo lo que está en español, o solo los textos originales y antiguos.
  const CUALES = { todas: ['Todas', () => true], es: ['En español', (x) => x.idioma === 'es'], viejas: ['Originales y antiguas', (x) => x.sec === 'original' || x.sec === 'antigua'] };
  const traidas = IDX.versiones.filter((x) => tieneLibro(x.id, lib)), cual = traidas.some(CUALES[S.vistaVers]?.[1] || (() => false)) ? S.vistaVers : 'todas';
  const filtros = el('div', { class: 'opciones en-fila', role: 'group', 'aria-label': 'Qué versiones ver' }, Object.entries(CUALES).filter(([, [, f]]) => traidas.some(f)).map(([k, [n]]) => el('button', { class: 'opcion', type: 'button', 'aria-pressed': String(k === cual), onclick: () => { S.vistaVers = k; guardarPrefs(); repintar('.opcion[aria-pressed="true"]'); } }, icono('check-circle'), el('span', { text: n }))));
  const grupos = porSeccion(traidas.filter(CUALES[cual][1]));
  const vs = grupos.flatMap(([, l]) => l), titulo = new Map(grupos.map(([tit, l]) => [l[0].id, tit]));
  const tt = await Promise.all(vs.map((x) => verso(x.id, lib, c, v)));
  let porPoner = null; const sin = vs.filter((x, i) => !tt[i]).map((x) => x.n);
  vs.forEach((x, i) => {
    porPoner = titulo.get(x.id) || porPoner;
    if (!tt[i] || (x.idioma === 'syr' && S.letras === 'es')) return; // el siríaco viene sin vocales: no se puede escribir como suena
    if (porPoner) { ul.append(el('li', { class: 'sec' }, el('h4', { text: porPoner }))); porPoner = null; }
    const antiguo = x.idioma === 'he' || x.idioma === 'grc';
    const suena = antiguo && S.letras !== 'orig' ? el('div', { class: 'cuerpo suena' }) : null;
    if (suena) comoSuena(tt[i], x.idioma).then((t) => { suena.textContent = t; }).catch(() => suena.remove());
    ul.append(el('li', {},
      el('div', { class: 'cab' }, el('span', {}, x.n, x.id === base ? [' ', el('span', { class: 'etiqueta', text: 'Principal' })] : null), el('small', { text: x.idiomaN + (suena ? ' · como suena' : '') })),
      suena,
      antiguo && S.letras === 'es' ? null : el('div', { class: 'cuerpo', lang: x.idioma, dir: x.dir || 'ltr' }, S.marcar && x.id !== base && x.idioma === idiomaBase && enBase ? marcado(enBase, tt[i]) : tt[i])));
  });
  const marcas = ul.children.length ? el('div', {}, filtros, !enBase || !vs.some((x, i) => tt[i] && x.id !== base && x.idioma === idiomaBase) ? null : el('label', { class: 'fila-sw' }, el('span', {}, el('strong', { text: 'Marcar lo que cambia' }), el('small', { text: `Frente a: ${version(base).n}. Entre corchetes, lo que ella trae y esta no.` })), el('input', { type: 'checkbox', role: 'switch', checked: S.marcar, onchange: (e) => { S.marcar = e.target.checked; guardarPrefs(); repintar('.fila-sw input'); } }))) : null;
  if (ul.children.length && !sin.length) return el('div', {}, marcas, ul);
  if (ul.children.length) return el('div', {}, marcas, el('div', { class: 'caja caja-info' }, icono('info'), el('span', { text: `No lo trae${sin.length > 1 ? 'n' : ''} aparte: ${sin.join(', ')}. Puede faltar en ese texto o ir unido al versículo de al lado.` })), ul);
  return el('div', {}, filtros, el('div', { class: 'vacio' }, el('p', { text: cual === 'todas' ? 'No hay otras traducciones de este versículo.' : 'Ninguna de estas trae el versículo. Toca «Todas».' })));
}

/* Razonar sobre un versículo: cómo se une con lo de al lado y en qué otras partes de la app sale. */
async function tabRazonar(lib, c, v, base) {
  const caja = el('div'), esDC = libro(lib).t === 'DC', O = esDC ? null : await origLibro(lib).catch(() => null), pal = O?.[c - 1]?.[v - 1], nexos = unicos(conectores(pal)), dudosas = sinDecidir(pal);
  const regreso = { txt: `Volver a ${refLarga(lib, c, v)}`, fn: () => { S.tab = 'razonar'; ir(lib, c, v, { deHistoria: true }); pintarVolver(); } };
  const mio = (await legibles([await verso(base, lib, c, v)], base))[0];
  const bloque = async (k) => {
    const t = TIPOS[k.t];
    if (!k.antes) return el('section', { class: 'nexo-bloque' }, senal(k), el('p', {}, el('b', { text: `${t.n}, dentro del mismo versículo. ` }), t.q));
    const zona = el('div', { class: 'par', 'aria-live': 'polite' }), T = await textoLibro(base, lib);
    // Los versículos que esta traducción no trae aparte se saltan.
    const previo = (pc, pv) => { for (;;) { pv--; while (pv < 1) { pc--; if (pc < 1) return null; pv = (T[pc - 1] || []).length; } if (T[pc - 1]?.[pv - 1]) return [pc, pv]; } };
    const primero = previo(c, v); let donde = primero;
    const mas = el('button', { class: 'btn btn-sec', type: 'button', text: 'Probar con uno más atrás', onclick: () => { donde = previo(...donde) || donde; pon(); } });
    const menos = el('button', { class: 'btn btn-txt', type: 'button', text: 'Volver al de antes', onclick: () => { donde = primero; mas.hidden = false; mas.focus({ preventScroll: true }); pon(); } });
    const sigue = k.duda && T[c - 1]?.[v] ? (await legibles([T[c - 1][v]], base))[0] : '';
    const pon = async () => {
      const t0 = donde ? (await legibles([T[donde[0] - 1][donde[1] - 1]], base))[0] : '';
      zona.replaceChildren(...[el('p', {}, el('b', { text: donde ? refLarga(lib, ...donde) : 'Comienzo del libro' }), t0 || 'No hay nada antes.'), el('p', { class: 'nexo-medio' }, senal(k)), el('p', {}, el('b', { text: refLarga(lib, c, v) }), mio), sigue ? el('p', {}, el('b', { text: refLarga(lib, c, v + 1) }), sigue) : null].filter(Boolean));
      mas.hidden = !donde || !previo(...donde); menos.hidden = donde === primero;
    };
    await pon();
    return el('section', { class: 'nexo-bloque' }, el('p', {}, el('b', { text: `${t.n}. ` }), k.duda ? 'Puede ser la razón de lo que viene antes o de lo que sigue. Lee las dos y mira cuál explica.' : t.q), zona, el('div', { class: 'fila-voz' }, mas, menos));
  };
  const sale = await R.delVersiculo(lib, c, v).catch(() => []);
  caja.append(el('h4', { class: 'rotulo', text: 'Cómo se une con lo de al lado' }),
    ...(nexos.length ? await Promise.all(nexos.map(bloque)) : [O || esDC ? el('p', { class: 'ayuda', text: esDC ? 'Este libro no tiene todavía el original palabra por palabra.' : !pal?.length ? 'La fuente no trae el original de este versículo.' : dudosas.length ? `El original trae «${dudosas[0][1].replace(/-$/, '')}», que unas veces es «porque» y otras solo «que». Aquí la fuente no dice cuál de las dos es: mira cómo lo leen las Versiones.` : 'El original no trae aquí una palabra como «porque», «por tanto» o «para que». La idea se une por el sentido, no por una palabra.' }) : cajaError('No se pudo traer el original. Revisa la conexión.', 'Reintentar', pintarEstudio)]),
    el('div', { class: 'fila-voz' }, el('button', { class: 'btn btn-pri btn-ancho', type: 'button', onclick: () => MP.abrir({ lib, c, v, regreso }) }, 'Estudiar este pasaje paso a paso', icono('arrow-right')),
      O && !S.capas.hilo ? el('button', { class: 'btn btn-sec btn-ancho', type: 'button', onclick: () => { ponerHilo(true); pintarEstudio(); } }, icono('path'), 'Encender el hilo en la hoja') : null),
    el('h4', { class: 'rotulo', text: 'Este versículo sale en' }),
    sale.length ? el('ul', { class: 'lista lista-est' }, sale.map((x) => R.filaDe(x, regreso))) : el('p', { class: 'ayuda', text: 'Todavía no sale en ningún estudio ni pregunta de la app.' }));
  return caja;
}

async function tabReferencias(lib, c, v, base) {
  const R = await refLibro(lib); // si falla, el panel muestra el error con «Reintentar»
  const rr = (R[`${c}:${v}`] || []).map(partirRef).filter((x) => libro(x.lib));
  if (!rr.length) return el('div', { class: 'vacio' }, el('p', { text: 'Este versículo no tiene referencias cruzadas en la fuente.' }));
  const tt = await Promise.all(rr.map((x) => verso(tieneLibro(base, x.lib) ? base : baseDe(x.lib), x.lib, x.c, x.v)));
  const ul = el('ul', { class: 'lista' });
  rr.forEach((x, i) => ul.append(el('li', {}, el('button', { class: 'fila-btn', type: 'button', onclick: () => saltar(x.lib, x.c, x.v) },
    el('div', { class: 'cab' }, el('span', { text: `${libro(x.lib).n} ${x.c}:${x.v}${x.hasta ? '-' + x.hasta : ''}` }), icono('arrow-right')),
    el('div', { class: 'cuerpo', text: tt[i] || 'Abrir pasaje' })))));
  return el('div', {}, el('p', { class: 'ayuda', text: `${rr.length} pasajes relacionados. Toca uno para ir; arriba queda el botón para volver.` }), ul);
}

/* Preguntar: siempre varios puntos de vista, nunca una sola lectura. */
const ATAJOS = [
  ['Explicar con varios puntos de vista', 'Explícame este versículo mostrando las distintas lecturas que existen.'],
  ['Contexto histórico y de quién lo escribió', '¿Cuál es el contexto histórico, cultural y literario de este versículo?'],
  ['Ponerlo a prueba', '¿Qué tendría que ser cierto para que cada lectura de este versículo se sostenga, y qué otro texto le aprieta más a cada una?'],
  ['Qué se pierde en la traducción', '¿Qué matices del idioma original se pierden o cambian en las traducciones de este versículo?'],
];
let lanzarIA = () => {};
async function tabPreguntar(lib, c, v, base) {
  const caja = el('div');
  const ok = await iaDisponible();
  if (!ok) {
    caja.append(el('div', { class: 'caja caja-info' }, icono('info'), el('span', { text: 'Las preguntas a la IA funcionan en la versión publicada de la app. En esta copia local puedes usar Original, Versiones, Referencias y Mi nota.' })));
    return caja;
  }
  const area = el('textarea', { id: 'iaPregunta', rows: '3', placeholder: 'Ej.: ¿qué significa «hacer discípulos»?' });
  const enviar = el('button', { class: 'btn btn-pri btn-ancho', type: 'button' }, 'Preguntar');
  const resp = el('div', { class: 'resp', 'aria-live': 'polite', hidden: true });
  lanzarIA = async (texto) => {
    const q = (texto || area.value).trim();
    if (!q) { area.focus(); return; }
    area.value = q;
    cortarIA?.abort(); cortarIA = new AbortController();
    enviar.disabled = true; enviar.replaceChildren('Buscando respuestas…');
    resp.hidden = false; resp.replaceChildren(esqueleto(4));
    try {
      const contexto = await armarContexto(lib, c, v, base);
      await preguntar({ pregunta: q, contexto, signal: cortarIA.signal, alEscribir: (t) => pintarRespuesta(resp, t) });
      resp.append(el('div', { class: 'resp-pie' }, el('span', { text: 'Respuesta de IA: compárala siempre con el texto.' })));
    } catch (e) {
      if (e?.name !== 'AbortError') resp.replaceChildren(el('div', { class: 'caja caja-error' }, icono('warning-circle'),
        el('span', { text: e?.code === 'rate_limited' ? 'Hay muchas preguntas seguidas. Espera un minuto y vuelve a tocar Preguntar.' : 'No se pudo obtener la respuesta. Vuelve a tocar Preguntar.' })));
    } finally { enviar.disabled = false; enviar.replaceChildren('Preguntar'); }
  };
  enviar.addEventListener('click', () => lanzarIA());
  caja.append(
    el('p', { class: 'ayuda', text: 'La respuesta trae varias lecturas (judía, católica, protestante, ortodoxa y académica) para que compares y saques tu conclusión.' }),
    el('div', { class: 'atajos' }, ATAJOS.map(([t, q]) => el('button', { class: 'btn btn-sec', type: 'button', text: t, onclick: () => lanzarIA(q) }))),
    el('label', { class: 'etq', for: 'iaPregunta', text: 'Tu pregunta' }), area,
    el('p', { class: 'ayuda', text: 'Tu pregunta y el pasaje van a un servicio de IA externo. No escribas datos personales.' }),
    enviar, resp,
  );
  return caja;
}
async function armarContexto(lib, c, v, base) {
  const vs = IDX.versiones.filter((x) => tieneLibro(x.id, lib));
  const tt = await Promise.all(vs.map((x) => verso(x.id, lib, c, v)));
  const O = await origLibro(lib).catch(() => null);
  const pal = O?.[c - 1]?.[v - 1] || [];
  const antes = v > 1 ? await verso(base, lib, c, v - 1) : '', despues = await verso(base, lib, c, v + 1);
  return [
    `Pasaje: ${refLarga(lib, c, v)}`,
    'Traducciones:', ...vs.map((x, i) => (tt[i] ? `- ${x.n} (${x.idiomaN}): ${tt[i]}` : null)).filter(Boolean),
    pal.length ? 'Texto original palabra por palabra (palabra | transliteración | Strong | glosa):' : null,
    ...pal.map((w) => `- ${w[0]} | ${w[1] || ''} | ${w[2] || ''} | ${w[3] || ''}`),
    antes ? `Versículo anterior: ${antes}` : null, despues ? `Versículo siguiente: ${despues}` : null,
  ].filter(Boolean).join('\n');
}
function pintarRespuesta(caja, texto) { // el texto de la IA nunca entra como HTML
  const nodos = []; let lista = null;
  for (const linea of texto.split('\n')) {
    const l = linea.trim();
    if (!l) { lista = null; continue; }
    if (l.startsWith('## ')) { lista = null; nodos.push(el('h4', { text: l.slice(3).replace(/\*\*/g, '') })); }
    else if (/^[-•*] /.test(l)) { if (!lista) { lista = el('ul'); nodos.push(lista); } lista.append(el('li', { text: l.slice(2).replace(/\*\*/g, '') })); }
    else { lista = null; nodos.push(el('p', { text: l.replace(/\*\*/g, '') })); }
  }
  caja.replaceChildren(...nodos);
}

const COLORES = [['', 'Sin resaltar', 'transparent'], ['verde', 'Verde', 'var(--verde-200)'], ['amarillo', 'Amarillo', 'var(--amar-200)'], ['azul', 'Azul', 'var(--azul-200)'], ['rosa', 'Rosa', 'var(--rosa-200)']];
async function tabNota(lib, c, v) {
  const k = clave(lib, c, v);
  const actual = notas[k] || { c: '', n: '' };
  const estado = el('span', { class: 'estado', role: 'status' });
  const guardar = () => {
    const color = $('input[name="color"]:checked', caja)?.value || '', texto = area.value.trim();
    if (!color && !texto) delete notas[k]; else notas[k] = { c: color, n: texto, t: Date.now() };
    const ok = guardarNotas();
    estado.textContent = ok ? 'Guardado en este aparato' : 'Este navegador no deja guardar; la nota se pierde al cerrar.';
    const p = $(`#v${v}`, hoja);
    if (p) { if (color) p.dataset.color = color; else delete p.dataset.color; }
    pintarResaltar();
  };
  const area = el('textarea', { id: 'notaTxt', rows: '4', placeholder: 'Lo que entiendes, preguntas, oraciones' });
  area.value = actual.n || '';
  let t; area.addEventListener('input', () => { clearTimeout(t); estado.textContent = 'Guardando…'; t = setTimeout(guardar, 500); });
  const caja = el('div', {},
    el('fieldset', { class: 'grupo', style: 'margin-top:0' }, el('legend', { text: 'Resaltador' }),
      el('div', { class: 'colores' }, COLORES.map(([val, nom, col]) => el('label', {},
        el('input', { type: 'radio', name: 'color', value: val, checked: (actual.c || '') === val, onchange: guardar }),
        el('span', { class: 'muestra', style: `background:${col}` }), nom)))),
    el('label', { class: 'etq', for: 'notaTxt', text: 'Tu nota (opcional)' }), area, estado,
  );
  return caja;
}

/* ---------- Mis notas ---------- */
async function misConclusiones() {
  const E = (await estudios().catch(() => ({ estudios: [] }))).estudios;
  return [...E.filter((e) => conclusiones[e.id]?.texto).map((e) => ({ t: e.t, pie: 'Estudio', x: conclusiones[e.id].texto, f: conclusiones[e.id].t || 0, fn: () => abrirEstudioGuiado(e.id, e.pasos.length) })), ...await R.conclusiones().catch(() => []), ...await PL.respuestas().catch(() => [])].sort((a, b) => b.f - a.f);
}
let turnoNotas = 0;
// Lo que está en el aparato sale de una vez; las conclusiones se agregan cuando llega su lista de preguntas.
function pintarNotas() {
  const t = ++turnoNotas; let lista = false;
  misConclusiones().then((c) => { lista = true; if (t === turnoNotas) pintarLasNotas(c); });
  setTimeout(() => { if (!lista && t === turnoNotas) pintarLasNotas([], true); }, 120);
}
function pintarLasNotas(concl, esperando = false) {
  const caja = $('#notasLista');
  const orden = Object.entries(notas).filter(([k]) => libro(partirRef(k).lib)).sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
  const pasajes = MP.lista().sort((a, b) => b.f - a.f);
  const filaN = (x, borrar) => el('li', {}, el('button', { class: 'fila-btn', type: 'button', onclick: x.fn }, el('div', { class: 'cab cab-alta' }, el('span', { text: x.t }), el('small', { text: x.pie })), x.x ? el('div', { class: 'cuerpo', text: x.x }) : null), borrar || null);
  const arriba = [
    pasajes.length ? [el('h2', { class: 'tema-est', text: 'Mis estudios' }), el('ul', { class: 'lista' }, pasajes.map((x) => filaN(x, el('div', { class: 'fila-voz' }, el('button', { class: 'btn btn-txt', type: 'button', onclick: () => copiar(MP.enTexto(x.k), 'Estudio copiado') }, icono('copy'), 'Copiar'), el('button', { class: 'btn btn-txt', type: 'button', 'aria-label': `Borrar estudio de ${x.t}`, onclick: () => { const deshacer = MP.borrar(x.k); pintarNotas(); aviso('Estudio borrado', 'Deshacer', () => { deshacer(); pintarNotas(); }); } }, icono('trash'), 'Borrar')))))] : null,
    concl.length ? [el('h2', { class: 'tema-est', text: 'Mis conclusiones' }), el('ul', { class: 'lista' }, concl.map((x) => filaN(x)))] : null,
    esperando ? el('p', { class: 'ayuda', role: 'status', text: 'Buscando tus conclusiones…' }) : null,
  ].flat().filter(Boolean);
  if ((arriba.length || orden.length) && !esperando) arriba.unshift(el('button', { class: 'btn btn-sec', type: 'button', onclick: () => copiarTodo(pasajes, concl, orden) }, icono('copy'), 'Copiar todo lo mío'));
  if (!orden.length && arriba.length) { caja.replaceChildren(...arriba, el('p', { class: 'ayuda estado', text: 'No has resaltado ni anotado versículos. Toca uno y abre «Mi nota».' })); return; }
  if (!orden.length) {
    caja.replaceChildren(el('div', { class: 'vacio' }, el('p', { text: 'Aquí aparecen los versículos que resaltes o anotes, tus estudios y tus conclusiones. Toca un versículo y abre «Mi nota».' }),
      el('button', { class: 'btn btn-pri', type: 'button', text: 'Ir a leer', onclick: () => seguirLeyendo() })));
    return;
  }
  const ul = el('ul', { class: 'lista' });
  for (const [k, n] of orden) {
    const x = partirRef(k);
    const cuerpoN = el('div', { class: 'cuerpo', text: n.n || '' });
    if (!n.n) verso(baseDe(x.lib), x.lib, x.c, x.v).then((t) => { cuerpoN.textContent = t; });
    ul.append(el('li', {},
      el('button', { class: 'fila-btn', type: 'button', onclick: () => ir(x.lib, x.c, x.v) },
        el('div', { class: 'cab' }, el('span', { text: refLarga(x.lib, x.c, x.v) }), el('small', { text: n.c ? `Resaltado ${n.c}` : 'Nota' })), cuerpoN),
      el('button', { class: 'btn btn-txt', type: 'button', onclick: () => borrarNota(k) }, icono('trash'), `Borrar nota de ${refCorta(x.lib, x.c, x.v)}`)));
  }
  caja.replaceChildren(...arriba, el('h2', { class: 'tema-est', text: 'Versículos marcados' }), ul);
}
const copiarTodo = (pasajes, concl, orden) => copiar(todoLoMio(pasajes, concl, orden), 'Copiado. Pégalo donde lo quieras guardar');
async function todoLoMio(pasajes, concl, orden) {
  const vv = await Promise.all(orden.map(async ([k, n]) => { const x = partirRef(k); return `${refLarga(x.lib, x.c, x.v)}: ${await verso(baseDe(x.lib), x.lib, x.c, x.v)}${n.n ? `\nMi nota: ${n.n}` : ''}`; }));
  const partes = [['POR DÓNDE VOY', MK.hay() ? [MK.enTexto().split('\n')[0]] : []], ['MIS ESTUDIOS', await Promise.all(pasajes.map((x) => MP.enTexto(x.k)))], ['MIS CONCLUSIONES', concl.map((x) => `${x.t}\n${x.pie}${x.x ? `\n${x.x}` : ''}`)], ['VERSÍCULOS MARCADOS', vv]].filter(([, l]) => l.length);
  return partes.map(([t, l]) => `${t}\n\n${l.join('\n\n')}`).join('\n\n\n');
}
// «que» puede ser una promesa: el portapapeles se pide dentro del toque (Safari lo exige) y el texto llega después.
async function copiar(que, dicho) {
  let ok = false, texto = ''; const listo = Promise.resolve(que);
  try { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': listo.then((t) => new Blob([t], { type: 'text/plain' })) })]); ok = true; } catch { /* sin esta forma: las otras dos */ }
  if (!ok) try { texto = await listo; } catch { aviso('No se pudieron traer los textos. Revisa la conexión.'); return; }
  if (!ok) try { await navigator.clipboard.writeText(texto); ok = true; } catch { // sin permiso de portapapeles: la forma vieja
    const a = el('textarea', { style: 'position:fixed;opacity:0', 'aria-hidden': 'true' }); a.value = texto; document.body.append(a); a.select();
    try { ok = document.execCommand('copy'); } catch { /* no deja */ } a.remove();
  }
  aviso(ok ? dicho : 'Este navegador no dejó copiar. Abre el estudio y copia el texto a mano.');
}
function borrarNota(k) {
  const copia = notas[k];
  delete notas[k]; guardarNotas(); pintarNotas(); pintarCapitulo();
  aviso('Nota borrada', 'Deshacer', () => { notas[k] = copia; guardarNotas(); pintarNotas(); pintarCapitulo(); });
}
function aviso(texto, accion, fn) {
  const a = $('#aviso');
  a.replaceChildren(...[el('span', { text: texto }), accion ? el('button', { type: 'button', text: accion, onclick: () => { fn(); a.hidden = true; } }) : null].filter(Boolean));
  a.hidden = false; clearTimeout(relojAviso); relojAviso = setTimeout(() => { a.hidden = true; }, 7000);
}

/* ---------- Buscar ---------- */
const sinTildes = (s) => { let o = ''; for (const ch of s) o += ch.normalize('NFD')[0].toLowerCase(); return o; };
let indice = null, cargandoIndice = null, hallados = [], mostrados = 0, qActual = '';
async function cargarIndice(alAvanzar) {
  if (indice) return indice;
  if (!cargandoIndice) cargandoIndice = (async () => {
    const filas = []; let hechos = 0;
    const libs = IDX.libros; // los libros que la traducción elegida no trae se buscan en la que sí
    await Promise.all(libs.map(async (l, orden) => {
      const ver = baseDe(l.id), T = await textoLibro(ver, l.id);
      const mias = [];
      T.forEach((cap, ci) => cap.forEach((t, vi) => { if (t) mias.push({ lib: l.id, c: ci + 1, v: vi + 1, t, n: sinTildes(t), ver }); }));
      filas[orden] = mias; alAvanzar?.(++hechos / libs.length);
    }));
    indice = filas.flat(); return indice;
  })().catch((e) => { cargandoIndice = null; throw e; });
  return cargandoIndice;
}
let relojQ;
$('#q').addEventListener('input', () => { $('#qBorrar').hidden = !$('#q').value; clearTimeout(relojQ); relojQ = setTimeout(buscar, 300); });
$('#qBorrar').addEventListener('click', () => { $('#q').value = ''; $('#qBorrar').hidden = true; buscar(); $('#q').focus(); });
$('#masResultados').addEventListener('click', () => pintarResultados(true));
async function buscar() {
  const q = sinTildes($('#q').value.trim());
  const est = $('#buscarEstado'), ol = $('#resultados');
  qActual = q; $('#masResultados').hidden = true;
  if (q.length < 3) { ol.replaceChildren(); est.textContent = q ? 'Escribe al menos 3 letras.' : ''; return; }
  if (!indice) {
    const barra = el('i');
    est.replaceChildren('Preparando todos los libros para buscar…', el('div', { class: 'progreso' }, barra));
    try { await cargarIndice((p) => barra.style.setProperty('--p', p)); }
    catch { est.replaceChildren(cajaError('No se pudo preparar la búsqueda. Revisa la conexión.', 'Reintentar', buscar)); return; }
    if (qActual !== q) return;
  }
  hallados = indice.filter((f) => f.n.includes(q));
  if (!hallados.length && q.includes(' ')) { const pp = q.split(/\s+/); hallados = indice.filter((f) => pp.every((p) => f.n.includes(p))); }
  mostrados = 0; ol.replaceChildren();
  if (!hallados.length) { est.replaceChildren(el('span', {}, 'Ningún versículo contiene ', el('strong', { text: `«${$('#q').value.trim()}»` }), '. Prueba con una sola palabra o sin la terminación.')); return; }
  est.replaceChildren(el('strong', { text: hallados.length.toLocaleString('es-CO') }), hallados.length === 1 ? ' versículo' : ' versículos', ((m) => (m ? `: ${(hallados.length - m).toLocaleString('es-CO')} en la ${version(S.base).n} y ${m.toLocaleString('es-CO')} en libros que ella no trae` : ` en la ${version(S.base).n}`))(hallados.filter((f) => f.ver !== S.base).length));
  pintarResultados();
}
function pintarResultados() {
  const ol = $('#resultados'), q = qActual;
  for (const f of hallados.slice(mostrados, mostrados + 40)) {
    const i = f.n.indexOf(q), cuerpoR = el('div', { class: 'cuerpo' });
    if (i >= 0) cuerpoR.append(f.t.slice(0, i), el('mark', { text: f.t.slice(i, i + q.length) }), f.t.slice(i + q.length)); else cuerpoR.textContent = f.t;
    ol.append(el('li', {}, el('button', { class: 'fila-btn', type: 'button', onclick: () => ir(f.lib, f.c, f.v) },
      el('div', { class: 'cab' }, el('span', { text: refLarga(f.lib, f.c, f.v) }), f.ver !== S.base ? el('small', { text: version(f.ver).n }) : null), cuerpoR)));
  }
  mostrados = Math.min(mostrados + 40, hallados.length);
  $('#masResultados').hidden = mostrados >= hallados.length;
}

/* ---------- Paneles ---------- */
let panelAbierto = null, focoPrevio = null, alElegir = null; // alElegir: qué hacer con el capítulo escogido si no es para leer
function abrirPanel(id) {
  cerrarPanel();
  focoPrevio = document.activeElement;
  dejarRastro(); panelAbierto = $(id); panelAbierto.hidden = false; $('#velo').hidden = false;
  $('[data-cerrar]', panelAbierto).focus();
}
function cerrarPanel() {
  if (!panelAbierto) return;
  panelAbierto.hidden = true; $('#velo').hidden = true; panelAbierto = null; alElegir = null;
  focoPrevio?.focus?.();
}
$('#velo').addEventListener('click', cerrarPanel);
document.addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]')) cerrarPanel(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (panelAbierto) cerrarPanel(); else cerrarEstudio(); } });

function abrirLugar() { abrirPanel('#panelLugar'); pasoLibro(); }
function elegirLugar(fn) { abrirLugar(); alElegir = fn; }
function irElegido(lib, c) { const fn = alElegir; cerrarPanel(); if (fn) fn(lib, c); else ir(lib, c); }
function pasoLibro() {
  $('#lugarPaso').textContent = 'Paso 1 de 2'; $('#lugarTit').textContent = 'Elige el libro'; $('#lugarAtras').hidden = true;
  const campo = el('input', { id: 'qLibro', type: 'search', placeholder: 'Ej.: Salmos', autocomplete: 'off', spellcheck: 'false' });
  const zona = el('div');
  const pintar = () => {
    const q = sinTildes(campo.value.trim());
    const grupos = [['Antiguo Testamento', 'AT'], ['Nuevo Testamento', 'NT'], ['Deuterocanónicos y apócrifos del Antiguo Testamento', 'dc'], ['Libros judíos antiguos', 'ps'], ['Libros judíos de la Edad Media o después', 'jm'], ['Padres apostólicos', 'pa'], ['Otros escritos cristianos antiguos', 'na']].map(([tit, t]) => {
      const ls = IDX.libros.filter((l) => (l.g || l.t) === t && (!q || sinTildes(l.n).includes(q)));
      return ls.length ? [el('h3', { class: 'sub', text: tit }), el('div', { class: 'rejilla' }, ls.map((l) => el('button', { type: 'button', class: l.id === S.libro ? 'actual' : '', text: l.n, onclick: () => pasoCapitulo(l) })))] : null;
    }).filter(Boolean);
    zona.replaceChildren(...(grupos.length ? grupos.flat() : [el('p', { class: 'estado', text: 'Ningún libro se llama así. Borra y prueba con otra parte del nombre.' })]));
  };
  campo.addEventListener('input', pintar);
  $('#lugarCuerpo').replaceChildren(el('label', { class: 'etq', for: 'qLibro', style: 'margin-top:0', text: 'Buscar libro' }),
    el('div', { class: 'campo-buscar' }, icono('magnifying-glass'), campo), zona);
  pintar(); $('#lugarCuerpo').scrollTop = 0;
}
function pasoCapitulo(l) {
  if (l.c === 1) { irElegido(l.id, 1); return; }
  $('#lugarPaso').textContent = 'Paso 2 de 2'; $('#lugarTit').textContent = `${l.n}: elige el capítulo`; $('#lugarAtras').hidden = false;
  $('#lugarCuerpo').replaceChildren(el('div', { class: 'rejilla rejilla-num' }, Array.from({ length: l.c }, (_, i) =>
    el('button', { type: 'button', class: `${l.id === S.libro && i + 1 === S.cap ? 'actual' : ''}${MK.leido(l.id, i + 1) ? ' leido' : ''}`, 'aria-label': `Capítulo ${i + 1}${MK.leido(l.id, i + 1) ? ', leído' : ''}`, onclick: () => irElegido(l.id, i + 1) }, String(i + 1), MK.leido(l.id, i + 1) ? icono('check') : null))));
  $('#lugarCuerpo').scrollTop = 0;
}
$('#btnLugar').addEventListener('click', abrirLugar);
$('#lugarAtras').addEventListener('click', pasoLibro);

function contarCapas() { $('#btnCapas').dataset.activas = Object.values(S.capas).filter(Boolean).length; }
function ponerBase(id) {
  S.base = id; $('#baseVal').textContent = version(id).n; indice = null; cargandoIndice = null; guardarPrefs();
  const r = $(`#radiosBase input[value="${id}"]`); if (r) r.checked = true;
  if (vistaActual === 'leer') pintarCapitulo().then(() => irAlPunto(S.donde?.v)); else pintada = '';
  if (S.vers) pintarEstudio();
  AP.guardar();
}
function prepararAjustes() {
  const otras = (lista, nombre, actual, alCambiar) => lista.replaceChildren(...porSeccion(IDX.versiones).flatMap(([tit, vv]) => [el('h4', { text: tit }), ...vv.map((v) => el('label', {},
    el('input', { type: 'radio', name: nombre, value: v.id, checked: v.id === actual, onchange: () => alCambiar(v.id) }),
    el('span', {}, v.n, el('small', { text: v.idiomaN + (v.testamento ? ` · solo ${{ AT: 'Antiguo Testamento', NT: 'Nuevo Testamento', DC: 'libros fuera del canon' }[v.testamento]}` : '') }))))]));
  $('#baseVal').textContent = version(S.base).n;
  otras($('#radiosBase'), 'base', S.base, (id) => { ponerBase(id); if (vistaActual === 'hoy') PL.pintar(); });
  otras($('#radiosComp'), 'comp', S.comp, (id) => { S.comp = id; guardarPrefs(); if (S.capas.comp) pintarCapitulo(); });
  for (const [id, k] of [['#swOrig', 'orig'], ['#swComp', 'comp'], ['#swRef', 'ref'], ['#swHilo', 'hilo']]) {
    $(id).checked = S.capas[k];
    $(id).addEventListener('change', (e) => { S.capas[k] = e.target.checked; guardarPrefs(); contarCapas(); pintarCapitulo(); });
  }
  contarCapas();
  const rr = $('#rngRef'); rr.value = S.nRef; $('#refVal').textContent = S.nRef;
  rr.addEventListener('input', () => { S.nRef = +rr.value; $('#refVal').textContent = S.nRef; guardarPrefs(); if (S.capas.ref) pintarCapitulo(); });
  const rng = $('#rngTam'); rng.value = S.tam; $('#tamVal').textContent = `${S.tam} px`;
  rng.addEventListener('input', () => { S.tam = +rng.value; $('#tamVal').textContent = `${S.tam} px`; aplicarAspecto(); guardarPrefs(); });
  for (const r of $$('input[name="letras"]')) { r.checked = r.value === S.letras; r.addEventListener('change', () => { S.letras = r.value; aplicarAspecto(); guardarPrefs(); pintarCapitulo(); if (S.vers) pintarEstudio(); }); }
  for (const r of $$('input[name="voz"]')) { r.checked = r.value === S.voz; r.addEventListener('change', () => { S.voz = r.value; guardarPrefs(); }); }
  for (const r of $$('input[name="tema"]')) { r.checked = r.value === S.tema; r.addEventListener('change', () => { S.tema = r.value; aplicarAspecto(); guardarPrefs(); }); }
  $('#fuentesTxt').replaceChildren(...IDX.fuentes.map((f) => el('p', { text: f })));
}
$('#btnCapas').addEventListener('click', () => abrirPanel('#panelCapas'));
function ayudaVoz() { // se mira al abrir: en el teléfono la lista de voces llega tarde
  const he = hayNativa('he'), gr = hayNativa('grc');
  $('#vozAyuda').textContent = !hayVoz() ? 'Este navegador no puede leer en voz alta.' : he && gr ? 'Este aparato tiene voz hebrea y voz griega.' : he ? 'Este aparato tiene voz hebrea, pero no griega.' : gr ? 'Este aparato tiene voz griega, pero no hebrea: el hebreo lo lee la voz en español.' : 'Este aparato no tiene voz hebrea ni griega: todo lo lee la voz en español. Puedes instalarlas en los ajustes de voz del teléfono.';
}
$('#btnLetra').addEventListener('click', () => { ayudaVoz(); setTimeout(ayudaVoz, 600); abrirPanel('#panelLetra'); });

/* ---------- Razonar y estudiar un pasaje ---------- */
const estudios = async () => (EST ||= await traer('estudios.json'));
const A = { $, el, icono, S, guardado, traer, estudios, libro, version, tieneLibro, baseDe, textoLibro, origLibro, refLibro, lexico, verso, pasaje, legibles, partirRef, refLarga, sinTildes, esqueleto, cajaError, aviso, callar, copiar,
  unicos, senal, marcado, turnoCaja, anunciar, pintarPasaje, irDesde, elegirLugar, mostrar: mostrarVista, vigilarFin: () => vigilarFin(), IDX: () => IDX,
  irPalabra: (txt, fn, lib, c, v, i) => { palabraPendiente = i; S.tab = 'orig'; irDesde(txt, fn, lib, c, v); },
  encenderHilo: (lib, c) => { S.capas.hilo = true; $('#swHilo').checked = true; contarCapas(); irDesde('El hilo del argumento', () => R.ver({ v: 'hilo' }), lib, c, null); },
  abrirEstudio: (id, desde, cita) => (cita || !desde?.txt ? abrirEstudioEn(id, desde, cita) : abrirEstudioEn(id, desde)), abrirPasaje: (o) => MP.abrir(o), abrirNotas: () => mostrarVista('notas'),
  abrirEstudios: () => { estActual = null; mostrarVista('estudios'); },
  botonLeer, asomar, abrirPanel, cerrarPanel, ponerBase, seguirLeyendo, escogerLugar: abrirLugar, donde: () => S.donde,
  compartir: (...x) => COMP.abrir(...x), enviarTexto: (t) => COMP.enviar(t), enlaceDe, marcador: () => MK, devocional: () => DV, animo: () => AN, recordatorio: () => RC,
  panelExtra(titulo, nodos) { $('#extraTit').textContent = titulo; $('#extraCuerpo').replaceChildren(...nodos.flat(Infinity).filter(Boolean)); abrirPanel('#panelExtra'); $('#extraCuerpo').scrollTop = 0; },
  bajar: (f) => COMP.bajar(f), entregar: (f) => COMP.entregar(f), repintarHoy: () => { if (vistaActual === 'hoy' && PL.enRaiz()) PL.pintar(); }, repintarNotas: () => $('#copiaFila').replaceChildren(RP.fila()),
  NOMBRE, volverA: (x) => { PL.en(x); mostrarVista('hoy'); },
  irA: (lib, c, v) => ir(lib, c).then(() => irAlPunto(v)),
  abrirPregunta: (id, volver) => R.abrir({ tipo: 'pregunta', id }, volver),
  preguntasDe: async (lib, c, a, b) => (await estudios()).hitos.filter((h) => h.e.startsWith('pregunta:')).map((h) => ({ id: h.e.slice(9), t: h.t, x: partirRef(h.r) })).filter(({ x }) => x.lib === lib && x.c === c && x.v >= a && x.v <= b),
  // Una distinta cada día, la misma para todos: sirve para conversarla.
  preguntaDelDia: async () => { const volver = { txt: 'Volver a Hoy', fn: () => mostrarVista('hoy') }; try { const q = (await estudios()).hitos.filter((h) => h.e.startsWith('pregunta:')); const hoy = new Date(); R.abrir({ tipo: 'pregunta', id: q[Math.floor(Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) / 864e5) * 31 % q.length].e.slice(9) }, volver); } catch { aviso('No se pudo abrir la pregunta. Revisa la conexión.'); } },
  filaInstalar: (hacer) => AP.fila(hacer), estadoSinInternet: () => AP.estado() };
const R = crearRazonar(A), MP = crearPasaje(A, R), MK = crearMarcador(A), DV = crearDevocional(A), AN = crearAnimo(A), RC = crearRecordatorio(A), RP = crearRespaldo(A), PL = crearPlan(A), COMP = crearCompartir(A), AP = crearAparato(A);
AP.alCambiar(() => { if (vistaActual === 'hoy' && PL.enRaiz()) PL.pintar(); });

/* ---------- Botón Atrás del teléfono: cierra lo abierto, retrocede y termina en Hoy ---------- */
let porAtras = 0;
try { if (!history.state) history.replaceState({ base: 1 }, ''); } catch { /* marco sin historial */ }
function dejarRastro() { try { if (!history.state?.dentro) history.pushState({ dentro: 1 }, ''); } catch { /* marco sin historial */ } }
function unoAtras() { // devuelve false si ya estaba en Hoy y no había nada que cerrar
  if (panelAbierto) { cerrarPanel(); return true; }
  if (!estudio.hidden && vistaActual === 'leer') { if (pila.length) $('#volver button').click(); else cerrarEstudio(); return true; }
  if (vistaActual === 'leer' && pila.length) { $('#volver button').click(); return true; }
  if (vistaActual === 'hoy') return PL.atras();
  if (vistaActual === 'estudios' || vistaActual === 'razonar') { const b = $(`#vista-${vistaActual} .hoja > .btn-txt:first-child`); if (b) { b.click(); return true; } }
  PL.hoy(); mostrarVista('hoy'); return true;
}
addEventListener('popstate', (e) => { 
  if (!e.state) return; // un enlace nuevo: lo atiende hashchange
  if (e.state.dentro) { // Atrás entre enlaces: si hay algo abierto, solo se cierra
    if (!panelAbierto && estudio.hidden) return;
    porAtras = Date.now(); unoAtras(); try { history.pushState({ dentro: 1 }, ''); } catch { /* marco sin historial */ } if (vistaActual === 'leer') ponerHash(); return;
  }
  porAtras = Date.now(); if (unoAtras() && !(vistaActual === 'hoy' && PL.enRaiz())) dejarRastro(); });

/* ---------- Arranque ---------- */
async function arrancar() {
  aplicarAspecto();
  const deEnlace = /^#[A-Z0-9]{3}-\d/.test(location.hash);
  if (deEnlace) hoja.replaceChildren(esqueleto()); else { vistaActual = 'hoy'; $('#vista-leer').hidden = true; $('#vista-hoy').hidden = false; $('#hoyCaja').replaceChildren(esqueleto(6)); }
  const marcas = () => traer('estudios.json').then((x) => { const antes = EST; EST = x; if (!antes && IDX && !$('#vista-leer').hidden && x.hitos.some((h) => h.r.startsWith(`${S.libro}.${S.cap}.`))) pintarCapitulo({ enfocar: !!S.vers }); }).catch(() => { /* se reintenta al abrir Estudios */ });
  if (deEnlace) marcas();
  try { IDX = await traer('indice.json'); }
  catch { $(deEnlace ? '#hoja' : '#hoyCaja').replaceChildren(cajaError('No se pudo abrir la Biblia. Revisa la conexión.', 'Reintentar', arrancar)); return; }
  const es = IDX.versiones.filter((v) => v.idioma === 'es');
  if (!version(S.base || '')) S.base = 'bes'; // quien ya la usaba conserva la suya
  if (!version(S.comp || '')) S.comp = (IDX.versiones.find((v) => v.idioma === 'en') || es[1] || es[0]).id;
  if (!libro(S.libro)) { S.libro = 'MRK'; S.cap = 1; }
  if (S.donde && !libro(S.donde.lib)) S.donde = null;
  if (new URLSearchParams(location.search).has('leer') && S.donde) { S.libro = S.donde.lib; S.cap = S.donde.c; }
  prepararAjustes();
  // Un enlace compartido abre el capítulo con el versículo señalado; el panel de estudio se abre solo si lo tocan.
  const abrirEnlace = async () => { const v = S.vers; cerrarPanel(); cerrarEstudio(); S.vers = v; mostrarVista('leer'); await pintarCapitulo({ enfocar: !!v }); S.vers = null; };
  if (deEnlace && leerHash()) await abrirEnlace();
  else { mostrarVista('hoy'); setTimeout(marcas, 1500); }
  RP.saludo();
  addEventListener('hashchange', () => { if (Date.now() - porAtras < 500) return; try { if (!history.state) history.replaceState({ dentro: 1 }, ''); } catch { /* marco sin historial */ } if (leerHash()) abrirEnlace(); else if (vistaActual !== 'hoy') { PL.hoy(); mostrarVista('hoy'); } });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) { navigator.serviceWorker.register('sw.js').catch(() => {}); setTimeout(() => AP.guardar(), 4000); }
}
arrancar();
