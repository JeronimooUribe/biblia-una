// Razonar: preguntas con botones donde cada respuesta lleva a su consecuencia y al texto que le aprieta,
// textos que parecen chocar, un mismo hecho en varios evangelios y el hilo de un argumento.
// La app no escoge por nadie: todo lo que se ve sale de razonar/*.json y de los textos.
import { PARA_VER } from './hilo.js';
import { soloAqui } from './comparar.js';

const GUARDA = 'una:razonar', EVANGELIOS = ['MAT', 'MRK', 'LUK', 'JHN'];
export function crearRazonar(A) {
  const { el, icono, S } = A;
  let D = null, en = { v: 'inicio' }, desde = null;
  const mio = Object.assign({ caminos: {}, choques: {}, preguntas: {}, marcar: true }, A.guardado.leer(GUARDA, {}));
  mio.preguntas ||= {};
  const guardar = () => A.guardado.poner(GUARDA, mio);
  const datos = async () => { D ||= await A.traer('razonar.json'); D.preguntas ||= []; return D; }; // { caminos, choques, paralelos, preguntas }
  const dondeEs = (r) => { const x = A.partirRef(r); return `${A.libro(x.lib).n} ${x.c}:${x.v}`; };

  /* ---------- Piezas ---------- */
  const boton = (txt, fn, clase = 'btn btn-pri', ic) => el('button', { class: clase, type: 'button', onclick: fn }, ic === 'arrow-left' ? icono(ic) : null, el('span', { text: txt }), ic && ic !== 'arrow-left' ? icono(ic) : null);
  const titulo = (t) => el('h1', { class: 'titulo', text: t });
  const parrafo = (t, clase = 'parrafo') => el('p', { class: clase, text: t });
  const atras = (txt, fn) => el('button', { class: 'btn btn-txt', type: 'button', onclick: fn }, icono('arrow-left'), txt);
  const salida = (txt, v) => (desde ? atras(desde.txt, () => { const d = desde; desde = null; en = { v: 'inicio' }; d.fn(); }) : atras(txt, () => ver({ v })));
  function fila({ t, d, pie, ic, fn }) {
    return el('li', {}, el('button', { class: `fila-btn${ic ? ' con-icono' : ''}`, type: 'button', onclick: fn }, ic ? icono(ic) : null,
      el('span', { class: 'fila-txt' }, el('strong', { text: t }), d ? el('span', { class: 'ayuda', text: d }) : null, pie ? el('small', { text: pie }) : null), ic ? icono('caret-right') : null));
  }
  // Una elegida a la vez, marcada con borde, peso y chulo (no solo color).
  function opciones(nombre, lista, elegida, alTocar) {
    const g = el('div', { class: lista.length < 4 && lista.every(([, x]) => x.length < 16) ? 'opciones cortas' : 'opciones', role: 'group', 'aria-label': nombre });
    const pon = (k) => { for (const b of g.children) b.setAttribute('aria-pressed', String(b.dataset.k === String(k))); };
    for (const [k, txt] of lista) g.append(el('button', { class: 'opcion', type: 'button', dataset: { k }, onclick: () => { pon(k); alTocar(k); } }, icono('check-circle'), el('span', { text: txt })));
    pon(elegida);
    return g;
  }
  function escribir(id, etiqueta, valor, alGuardar) {
    const area = el('textarea', { id, rows: '4', placeholder: 'Escribe lo que entiendes tú' }), estado = el('p', { class: 'ayuda', role: 'status', text: 'Se guarda sola en este aparato.' });
    area.value = valor || ''; let reloj, ultimo = area.value;
    const ya = () => { clearTimeout(reloj); if (area.value === ultimo) return; ultimo = area.value; alGuardar(area.value.trim()); estado.textContent = guardar() ? 'Guardado en este aparato.' : 'No se pudo guardar en este aparato.'; };
    area.addEventListener('input', () => { clearTimeout(reloj); reloj = setTimeout(ya, 400); });
    area.addEventListener('blur', ya);
    return [el('label', { class: 'etq', for: id, text: etiqueta }), area, estado];
  }
  const T = A.turnoCaja; // compartido con «Estudia un pasaje»: pintan en la misma caja
  async function ver(destino) {
    en = destino; A.callar(); A.mostrar('razonar');
    const t = ++T.n, c = A.$('#razonarCaja'), espera = setTimeout(() => { if (t === T.n) c.replaceChildren(A.esqueleto(6)); }, 300);
    let nodos;
    try { await datos(); nodos = await PANTALLAS[en.v](en); }
    catch (e) { console.error(e); nodos = [A.cajaError('No se pudo abrir esta parte. Revisa la conexión.', 'Reintentar', () => ver(destino))]; }
    clearTimeout(espera);
    if (t !== T.n) return;
    c.replaceChildren(...nodos.flat(Infinity).filter(Boolean), el('div', { class: 'fin-vista' }));
    window.scrollTo({ top: 0 });
    A.vigilarFin(); A.anunciar(c);
  }
  const pasajes = (pp) => { const aqui = en; return Promise.all((pp || []).map((p) => A.pintarPasaje(p, () => ver(aqui)))); };

  /* ---------- Inicio ---------- */
  const buscar = (tipo, id) => D[tipo].find((x) => x.id === id);
  function inicio() {
    desde = null;
    const nc = Object.values(mio.caminos).filter((x) => x.vistas?.length).length, nq = Object.values(mio.choques).filter((x) => x.v).length, np = D.preguntas.filter((p) => mio.preguntas[p.id]?.v != null).length;
    return [titulo('Estudiar'), parrafo('La app muestra los textos y todas las lecturas. Ninguna viene marcada como la correcta: la conclusión es tuya.', 'ayuda'),
      el('ul', { class: 'lista lista-est' },
        D.preguntas.length ? fila({ ic: 'question', t: 'Preguntas que salen al leer', d: 'Un detalle del texto que no cuadra. Lo lees, miras las pistas en otros textos y das tu respuesta.', pie: `${D.preguntas.length} pregunta${D.preguntas.length > 1 ? 's' : ''}${np ? ` · ${np} respondida${np > 1 ? 's' : ''}` : ''}`, fn: () => ver({ v: 'preguntas' }) }) : null,
        fila({ ic: 'book-open-text', t: 'Estudios guiados', d: 'Una pregunta, los versículos lado a lado y las lecturas que existen.', pie: '47 estudios', fn: () => A.abrirEstudios() }),
        fila({ ic: 'signpost', t: 'Si respondes esto, ¿qué sigue?', d: 'Escoges una respuesta y la pregunta siguiente la pone a prueba con otro texto.', pie: `${D.caminos.length} preguntas${nc ? ` · ${nc} recorrida${nc > 1 ? 's' : ''}` : ''}`, fn: () => ver({ v: 'caminos' }) }),
        fila({ ic: 'scales', t: '¿Se contradicen?', d: 'Dos textos que parecen decir lo contrario, tres preguntas para probarlo y tu veredicto.', pie: `${D.choques.length} casos${nq ? ` · ${nq} con tu veredicto` : ''}`, fn: () => ver({ v: 'choques' }) }),
        fila({ ic: 'columns', t: 'Un hecho, varios evangelios', d: 'El mismo momento en Mateo, Marcos, Lucas y Juan, con lo que solo cuenta cada uno marcado.', pie: `${D.paralelos.length} hechos`, fn: () => ver({ v: 'hechos' }) }),
        fila({ ic: 'path', t: 'El hilo del argumento', d: 'Los «porque», «por tanto» y «para que» del original, que unen un versículo con otro.', pie: 'En los 66 libros que traen hebreo o griego', fn: () => ver({ v: 'hilo' }) }),
        fila({ ic: 'list-checks', t: 'Estudia un pasaje tú', d: 'Escoges unos versículos y vas paso a paso hasta escribir tu conclusión.', pie: '7 pasos', fn: () => A.abrirPasaje() }))];
  }

  /* ---------- Caminos ---------- */
  const ruta = (c) => { // se descarta lo guardado que ya no case con el contenido
    const g = (mio.caminos[c.id] ||= { ruta: [], vistas: [] }), o = []; let k = c.inicio;
    for (const x of g.ruta || []) { if (x.n !== k || !c.nodos[k]?.op[x.op]) break; o.push(x); k = c.nodos[k].op[x.op].va; }
    g.ruta = o; g.vistas = (g.vistas || []).filter((l) => c.llegadas[l]);
    return { g, k };
  };
  const faltan = (c, k) => (c.llegadas[k] ? 0 : 1 + Math.max(...c.nodos[k].op.map((o) => faltan(c, o.va))));
  function caminos() {
    return [atras('Estudiar', () => ver({ v: 'inicio' })), titulo('Si respondes esto, ¿qué sigue?'), parrafo('Escoge una pregunta. Puedes devolverte y probar la respuesta contraria cuantas veces quieras.', 'ayuda'),
      el('ul', { class: 'lista lista-est' }, D.caminos.map((c) => {
        const { g, k } = ruta(c), n = Object.keys(c.llegadas).length;
        const pie = c.llegadas[k] ? `Llegaste a: ${c.llegadas[k].t}` : g.ruta.length ? `Vas en la pregunta ${g.ruta.length + 1}` : `${n} llegadas posibles`;
        return fila({ t: c.t, d: c.d, pie, fn: () => ver({ v: 'camino', id: c.id }) });
      }))];
  }
  function resumenRuta(c, g, abierto = false) {
    if (!g.ruta.length) return null;
    return el('details', { class: 'plegable ruta', open: abierto }, el('summary', {}, el('span', {}, el('strong', { text: 'Lo que has respondido' }), el('small', { text: `${g.ruta.length} respuesta${g.ruta.length > 1 ? 's' : ''}. Toca una para cambiarla.` })), icono('caret-down')),
      el('ol', { class: 'lista' }, g.ruta.map((x, i) => el('li', {}, el('button', { class: 'fila-btn', type: 'button', onclick: () => { const previa = x.op; g.ruta = g.ruta.slice(0, i); guardar(); ver({ v: 'camino', id: c.id, previa }); } },
        el('span', { class: 'ayuda', text: c.nodos[x.n].q }), el('strong', { text: c.nodos[x.n].op[x.op].b }), el('small', { text: 'Cambiar' }))))));
  }
  async function camino({ id, previa, llegada }) {
    const c = buscar('caminos', id), { g, k } = ruta(c);
    if (llegada || c.llegadas[k]) return pantallaLlegada(c, g, llegada || k, !!llegada && llegada !== k);
    const n = c.nodos[k], van = g.ruta.slice(), total = van.length + faltan(c, k);
    const despues = el('div', { class: 'despues', 'aria-live': 'polite' });
    const elegir = (i, mover = true) => {
      const o = n.op[i];
      const seguir = boton(c.llegadas[o.va] ? 'Ver a dónde llegué' : 'Seguir con esta respuesta', () => { g.ruta = [...van, { n: k, op: +i }]; g.t = Date.now(); guardar(); ver({ v: 'camino', id }); }, 'btn btn-pri btn-ancho', 'arrow-right');
      despues.replaceChildren(el('p', { class: 'consecuencia' }, el('b', { text: 'Qué sigue de ahí' }), o.s), seguir);
      if (mover) seguir.scrollIntoView({ block: 'nearest' });
    };
    const ya = previa != null && n.op[previa];
    if (ya) elegir(previa, false);
    return [salida('Todas las preguntas', 'caminos'), parrafo(`Pregunta ${g.ruta.length + 1} de ${total}`, 'paso'),
      g.ruta.length ? null : [titulo(c.t), parrafo(c.d, 'ayuda')],
      parrafo(n.x), await pasajes(n.p),
      el('h2', { class: 'pregunta', text: n.q }), parrafo('Toca una y mira qué sigue. Puedes tocar otra antes de avanzar.', 'ayuda'),
      opciones(n.q, n.op.map((o, i) => [i, o.b]), ya ? previa : '', elegir), despues,
      g.ruta.length ? el('div', { class: 'pie-cap' }, boton('Atrás', () => { g.ruta = van.slice(0, -1); guardar(); ver({ v: 'camino', id, previa: van.at(-1).op }); }, 'btn btn-sec', 'arrow-left')) : null,
      resumenRuta(c, g)];
  }
  async function pantallaLlegada(c, g, k, soloMirar) {
    const l = c.llegadas[k], todas = Object.keys(c.llegadas), aqui = en;
    if (!soloMirar && !g.vistas.includes(k)) { g.vistas.push(k); guardar(); }
    const conv = ((g.conv ||= {})[k] ||= {}), cuenta = el('p', { class: 'ayuda', role: 'status' });
    const contar = () => { const v = Object.values(conv); cuenta.textContent = v.length ? `${v.filter((x) => x === 'si').length} de ${l.pend.length} explicaciones te convencen.` : 'Mira cómo los explican y di si te convence.'; };
    const textos = await Promise.all(l.pend.map(async (p, i) => {
      const resp = el('div', { class: 'explica', tabindex: '-1', hidden: conv[i] == null }, el('p', { class: 'consecuencia' }, el('b', { text: 'Cómo lo explican' }), p.c),
        opciones('¿Te convence?', [['si', 'Me convence'], ['no', 'No me convence']], conv[i] ?? '', (v) => { conv[i] = v; guardar(); contar(); }));
      const b = boton('¿Cómo lo explican?', () => { resp.hidden = false; resp.focus({ preventScroll: true }); b.hidden = true; resp.scrollIntoView({ block: 'nearest' }); }, 'btn btn-sec btn-ancho');
      b.hidden = !resp.hidden;
      return el('div', { class: 'pendiente' }, await A.pintarPasaje(p, () => ver(aqui)), parrafo(p.x), b, resp);
    }));
    contar();
    return [soloMirar ? (c.llegadas[ruta(c).k] ? atras('Volver a mi llegada', () => ver({ v: 'camino', id: c.id })) : atras('Volver a la pregunta', () => ver({ v: 'camino', id: c.id }))) : salida('Todas las preguntas', 'caminos'),
      parrafo(soloMirar ? 'Otra llegada' : 'A donde llevan tus respuestas', 'paso'), titulo(l.t), parrafo(l.a, 'quien-dice'), parrafo(l.x),
      el('h2', { class: 'sub-est', text: 'En qué se apoya' }), parrafo(l.f), el('h2', { class: 'sub-est', text: 'Lo que otros le objetan' }), parrafo(l.c),
      el('h2', { class: 'sub-est', text: 'Textos que quedan por explicar' }), cuenta, ...textos,
      soloMirar ? null : resumenRuta(c, g, true),
      el('h2', { class: 'sub-est', text: 'Las otras llegadas' }), parrafo(`Con tus respuestas has llegado a ${g.vistas.length} de ${todas.length}.`, 'ayuda'),
      el('ul', { class: 'lista lista-est' }, todas.filter((x) => x !== k).map((x) => fila({ t: c.llegadas[x].t, d: c.llegadas[x].a, pie: g.vistas.includes(x) ? 'Ya llegaste ahí' : 'Ver qué dice', fn: () => ver({ v: 'camino', id: c.id, llegada: x }) }))),
      soloMirar ? null : [
        el('h2', { class: 'sub-est', text: 'Tu conclusión' }), ...escribir('conclusionCamino', c.t, g.texto, (t) => { g.texto = t; g.t = Date.now(); }),
        el('div', { class: 'pie-cap' }, boton('Empezar otra vez', () => { const r = g.ruta; g.ruta = []; guardar(); ver({ v: 'camino', id: c.id }); A.aviso('Empezaste de nuevo', 'Deshacer', () => { g.ruta = r; guardar(); ver({ v: 'camino', id: c.id }); }); }, 'btn btn-sec'),
          boton('Terminar', () => { desde = null; ver({ v: 'caminos' }); })), sigueCon('camino', c.id)]];
  }

  /* ---------- Choques ---------- */
  const VEREDICTO = [['choca', 'Se contradicen'], ['explica', 'Se pueden explicar'], ['falta', 'Falta información para decirlo']], SINO = [['si', 'Sí'], ['no', 'No'], ['nose', 'No se sabe']];
  const veredicto = (k) => VEREDICTO.find(([x]) => x === k)?.[1].toLowerCase();
  const DICE = { si: 'Hasta donde deja ver el texto: sí', no: 'Hasta donde deja ver el texto: no', nose: 'El texto no alcanza para saberlo' };
  function choques() {
    return [atras('Estudiar', () => ver({ v: 'inicio' })), titulo('¿Se contradicen?'), parrafo('Para que dos frases se contradigan tienen que hablar de lo mismo, del mismo momento y en el mismo sentido. Eso es lo que se prueba en cada caso.', 'ayuda'),
      el('ul', { class: 'lista lista-est' }, D.choques.map((q) => { const g = mio.choques[q.id]; return fila({ t: q.t, d: q.d, pie: g?.v ? `Tu veredicto: ${veredicto(g.v)}` : g?.paso ? `Vas en el paso ${g.paso + 1} de 4` : '4 pasos', fn: () => ver({ v: 'choque', id: q.id }) }); }))];
  }
  async function choque({ id, paso: pedido }) {
    const q = buscar('choques', id), g = (mio.choques[id] ||= { paso: 0, r: [] }), paso = g.paso = pedido ?? (g.v ? 0 : g.paso || 0);
    guardar();
    const mover = (d) => ver({ v: 'choque', id, paso: paso + d });
    const pie = (txt, listo = true) => { const b = boton(txt, () => mover(1), 'btn btn-pri', 'arrow-right'); b.disabled = !listo; return el('div', { class: 'pie-cap' }, paso ? boton('Atrás', () => mover(-1), 'btn btn-sec', 'arrow-left') : null, b); };
    en = { v: 'choque', id, paso }; // al volver de leer un pasaje se cae en el mismo paso
    const cab = [salida('Todos los casos', 'choques'), parrafo(`Paso ${paso + 1} de 4`, 'paso')];
    if (paso === 0) return [cab, titulo(q.t), parrafo(q.d), await pasajes(q.p), el('h2', { class: 'sub-est', text: 'Dónde chocan' }), parrafo(q.choca), pie('Ponerlo a prueba')];
    if (paso === 1) {
      const zona = el('div'), abajo = el('div');
      const pintar = () => {
        const falta = q.prueba.findIndex((_, i) => !g.r[i]), hasta = falta < 0 ? q.prueba.length : falta + 1;
        while (zona.children.length < hasta) {
          const i = zona.children.length, p = q.prueba[i], sale = el('p', { class: 'consecuencia', 'aria-live': 'polite', hidden: !g.r[i] }, el('b', { text: DICE[p.r] }), p.x);
          zona.append(el('section', { class: 'prueba' }, el('h2', { class: 'pregunta', text: `${i + 1}. ${p.q}` }), opciones(p.q, SINO, g.r[i] || '', (k) => { g.r[i] = k; guardar(); sale.hidden = false; pintar(); }), sale));
        }
        abajo.replaceChildren(...[falta < 0 ? null : parrafo(`Responde ${q.prueba.length === 3 ? 'las tres' : 'todas'} para seguir.`, 'ayuda'), pie('Ver las explicaciones', falta < 0)].filter(Boolean));
      };
      pintar();
      return [cab, titulo('¿Es una contradicción?'), parrafo('Responde tú primero. Después ves hasta dónde deja llegar el texto.', 'ayuda'), zona, abajo];
    }
    if (paso === 2) return [cab, titulo('Cómo se explica'), parrafo('Cada explicación va con su punto débil.', 'ayuda'),
      el('div', { class: 'lecturas' }, q.salidas.map((s) => el('section', { class: 'lectura' }, el('h2', { text: s.q }), parrafo(s.a, 'quien-dice'), parrafo(s.x, ''), el('p', { class: 'ayuda' }, el('b', { text: 'Su punto débil: ' }), s.c)))),
      pie('Dar mi veredicto')];
    const fin = boton('Terminar', () => { desde = null; ver({ v: 'choques' }); }); fin.disabled = !g.v;
    return [cab, titulo('Tu veredicto'), parrafo(q.pregunta), opciones('Tu veredicto', VEREDICTO, g.v || '', (k) => { g.v = k; g.t = Date.now(); guardar(); fin.disabled = false; }),
      ...escribir('porqueChoque', 'Por qué (opcional)', g.texto, (t) => { g.texto = t; }),
      el('div', { class: 'pie-cap' }, boton('Atrás', () => mover(-1), 'btn btn-sec', 'arrow-left'), fin), sigueCon('choque', id)];
  }

  /* ---------- Preguntas que salen al leer ---------- */
  let filtroP = '';
  const RESPUESTA_NINGUNA = 'ninguna';
  const tuRespuesta = (q, v) => (v === RESPUESTA_NINGUNA ? 'ninguna te convence del todo' : q.salidas[v] ? `«${q.salidas[v].q}»` : null);
  function preguntas() {
    const zona = el('div'), campo = el('input', { id: 'qPregunta', type: 'search', placeholder: 'Ej.: Pilato', autocomplete: 'off', spellcheck: 'false' });
    campo.value = filtroP;
    const pintar = () => {
      filtroP = campo.value; const q = A.sinTildes(filtroP.trim());
      const l = D.preguntas.filter((p) => !q || A.sinTildes(`${p.t} ${p.d} ${dondeEs(p.r)}`).includes(q));
      zona.replaceChildren(...(l.length ? [...new Set(l.map((p) => p.e))].flatMap((e) => [el('h2', { class: 'tema-est', text: e }), el('ul', { class: 'lista lista-est' }, l.filter((p) => p.e === e).map((p) => {
        const g = mio.preguntas[p.id], r = g && tuRespuesta(p, g.v);
        return fila({ t: p.t, pie: `${dondeEs(p.r)}${r ? ' · Ya respondiste' : g?.paso ? ` · Vas en el paso ${g.paso + 1} de 4` : ''}`, fn: () => ver({ v: 'pregunta', id: p.id }) });
      }))]) : [parrafo('Ninguna pregunta lleva esa palabra. Prueba con un nombre: «Pilato», «Moisés», «Pedro».', 'estado')]));
    };
    campo.addEventListener('input', pintar); pintar();
    return [atras('Estudiar', () => ver({ v: 'inicio' })), titulo('Preguntas que salen al leer'),
      parrafo('Cada una nace de un versículo que, leído con cuidado, no cuadra. También aparecen en la hoja, encima de ese versículo.', 'ayuda'),
      el('label', { class: 'etq', for: 'qPregunta', text: 'Buscar una pregunta' }), el('div', { class: 'campo-buscar' }, icono('magnifying-glass'), campo), zona];
  }
  async function pregunta({ id, paso: pedido }) {
    const q = buscar('preguntas', id), g = (mio.preguntas[id] ||= { paso: 0, pi: 1 });
    if (g.v != null && !tuRespuesta(q, g.v)) delete g.v; // el contenido cambió y esa respuesta ya no está
    g.pi = Math.min(Math.max(g.pi || 1, 1), q.pistas.length);
    const paso = g.paso = Math.min(pedido ?? (g.v != null ? 0 : g.paso || 0), 3);
    guardar();
    const mover = (d) => ver({ v: 'pregunta', id, paso: paso + d });
    const pie = (txt, listo = true) => { const b = boton(txt, () => mover(1), 'btn btn-pri', 'arrow-right'); b.disabled = !listo; return el('div', { class: 'pie-cap' }, paso ? boton('Atrás', () => mover(-1), 'btn btn-sec', 'arrow-left') : null, b); };
    en = { v: 'pregunta', id, paso }; const aqui = en, x = A.partirRef(q.r);
    const cab = [salida('Todas las preguntas', 'preguntas'), parrafo(`Paso ${paso + 1} de 4`, 'paso')];
    if (paso === 0) return [cab, titulo(q.t), parrafo(q.d), await pasajes(q.p),
      el('button', { class: 'btn btn-txt', type: 'button', onclick: () => A.irDesde(q.t, () => ver(aqui), x.lib, x.c, x.v) }, `Leer ${dondeEs(q.r)} en su capítulo`, icono('arrow-right')),
      pie('Buscar pistas en otros textos')];
    if (paso === 1) {
      const n = q.pistas.length, zona = el('div'), abajo = el('div');
      const pista = async (i) => el('section', { class: 'prueba', tabindex: '-1' }, el('h2', { class: 'pregunta', text: `Pista ${i + 1} de ${n}` }), parrafo(q.pistas[i].x), await pasajes(q.pistas[i].p));
      const pintarPie = () => {
        const otra = g.pi < n ? boton(`Ver la pista ${g.pi + 1} de ${n}`, async () => { g.pi++; guardar(); const s = await pista(g.pi - 1); zona.append(s); pintarPie(); s.focus({ preventScroll: true }); s.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 'btn btn-pri btn-ancho', 'arrow-down') : null;
        abajo.replaceChildren(...(otra ? [otra, el('div', { class: 'pie-cap' }, boton('Atrás', () => mover(-1), 'btn btn-sec', 'arrow-left'))] : [pie('Ver lo que se responde')]));
      };
      zona.append(...await Promise.all(Array.from({ length: g.pi }, (_, i) => pista(i))));
      pintarPie();
      return [cab, titulo('Pistas'), parrafo('Datos de otros textos que ayudan a pensar. Ninguna da la respuesta sola.', 'ayuda'), zona, abajo];
    }
    if (paso === 2) return [cab, titulo('Lo que se responde'), parrafo('Cada respuesta va con su punto débil.', 'ayuda'),
      q.no ? el('p', { class: 'aviso-no' }, el('b', { text: 'Lo que el texto no dice. ' }), q.no) : null,
      el('div', { class: 'lecturas' }, q.salidas.map((s) => el('section', { class: 'lectura' }, el('h2', { text: s.q }), parrafo(s.a, 'quien-dice'), parrafo(s.x, ''), el('p', { class: 'ayuda' }, el('b', { text: 'Su punto débil: ' }), s.c)))),
      pie('Dar mi respuesta')];
    const fin = boton('Terminar', () => { desde = null; ver({ v: 'preguntas' }); }); fin.disabled = g.v == null;
    return [cab, titulo('Tu respuesta'), parrafo(q.t, 'ayuda'), el('h2', { class: 'pregunta', text: q.pregunta }), parrafo('Escoge la que más te convence. Puedes cambiarla cuando quieras.', 'ayuda'),
      opciones('Tu respuesta', [...q.salidas.map((s, i) => [i, s.q]), [RESPUESTA_NINGUNA, 'Ninguna me convence del todo']], g.v ?? '', (k) => { g.v = k; g.t = Date.now(); guardar(); fin.disabled = false; }),
      ...escribir('porquePregunta', 'Por qué (opcional)', g.texto, (t) => { g.texto = t; g.t = Date.now(); }),
      el('div', { class: 'pie-cap' }, boton('Atrás', () => mover(-1), 'btn btn-sec', 'arrow-left'), fin), sigueCon('pregunta', id)];
  }

  /* ---------- Un hecho, varios evangelios ---------- */
  let filtro = '';
  const evs = (h) => EVANGELIOS.filter((x) => h.p.some((r) => r.startsWith(x)));
  function hechos() {
    const zona = el('div'), campo = el('input', { id: 'qHecho', type: 'search', placeholder: 'Ej.: bautismo', autocomplete: 'off', spellcheck: 'false' });
    campo.value = filtro;
    const pintar = () => {
      filtro = campo.value; const q = A.sinTildes(filtro.trim()), l = D.paralelos.filter((h) => !q || A.sinTildes(h.t).includes(q));
      zona.replaceChildren(...(l.length ? [...new Set(l.map((h) => h.e))].flatMap((e) => [el('h2', { class: 'tema-est', text: e }), el('ul', { class: 'lista lista-est' }, l.filter((h) => h.e === e).map((h) =>
        fila({ t: h.t, pie: evs(h).map((x) => A.libro(x).n).join(' · '), fn: () => ver({ v: 'hecho', id: h.id }) })))]) : [parrafo('Ningún hecho se llama así. Prueba con otra palabra: «cena», «ciego», «semilla».', 'estado')]));
    };
    campo.addEventListener('input', pintar); pintar();
    return [atras('Estudiar', () => ver({ v: 'inicio' })), titulo('Un hecho, varios evangelios'), parrafo('En el orden en que suelen ponerlos quienes los comparan. Cada evangelio a veces trae otro.', 'ayuda'),
      el('label', { class: 'etq', for: 'qHecho', text: 'Buscar un hecho' }), el('div', { class: 'campo-buscar' }, icono('magnifying-glass'), campo), zona];
  }
  async function textoRango(r) {
    const x = A.partirRef(r), base = A.baseDe(x.lib), o = [];
    await A.textoLibro(base, x.lib); // si no llega, la pantalla lo dice y ofrece reintentar
    for (let v = x.v; v <= (x.hasta || x.v); v++) { const t = await A.verso(base, x.lib, x.c, v); if (t) o.push([v, t]); }
    return { x, vv: (await A.legibles(o.map(([, t]) => t), base)).map((t, i) => [o[i][0], t]) };
  }
  async function hecho({ id }) {
    const h = buscar('paralelos', id), i = D.paralelos.indexOf(h), hay = evs(h), partes = await Promise.all(h.p.map(textoRango)), aqui = en;
    const junto = Object.fromEntries(hay.map((e) => [e, partes.filter((p) => p.x.lib === e).flatMap((p) => p.vv.map(([, t]) => t)).join(' ')]));
    const visibles = new Set(hay), zona = el('div');
    const pintar = () => zona.replaceChildren(...hay.filter((e) => visibles.has(e)).map((e) => el('section', { class: 'pasaje relato' }, partes.filter((p) => p.x.lib === e).flatMap((p) => [
      el('h2', {}, el('button', { class: 'enlace', type: 'button', onclick: () => A.irDesde(h.t, () => ver(aqui), p.x.lib, p.x.c, p.x.v) }, `${A.libro(e).n} ${p.x.c}:${p.x.v}${p.x.hasta ? '-' + p.x.hasta : ''}`, icono('arrow-right'))),
      el('p', { class: 'relato-txt' }, p.vv.map(([v, t]) => [el('sup', { text: v }), mio.marcar && hay.length > 1 ? soloAqui(t, hay.filter((x) => x !== e).map((x) => junto[x])).map(([s, m]) => (m ? el('mark', { class: 'cambia', text: s }) : s)) : t, ' ']))]))));
    pintar();
    const chip = (e) => el('button', { class: 'opcion', type: 'button', 'aria-pressed': 'true', onclick: (ev) => { if (visibles.has(e) && visibles.size === 1) return; visibles[visibles.has(e) ? 'delete' : 'add'](e); ev.currentTarget.setAttribute('aria-pressed', String(visibles.has(e))); pintar(); } }, icono('check-circle'), el('span', { text: A.libro(e).n }));
    const ant = D.paralelos[i - 1], sig = D.paralelos[i + 1];
    return [salida('Todos los hechos', 'hechos'), parrafo(h.e, 'paso'), titulo(h.t), h.n ? parrafo(h.n) : null,
      h.ojo ? [parrafo(h.ojo, 'ayuda'), boton('Por qué faltan', () => A.abrirEstudio('anadidos', { txt: h.t, fn: () => ver(aqui) }, 'MRK.16.'), 'btn btn-txt', 'arrow-right')] : null,
      hay.length > 1 ? [parrafo('Toca un evangelio para quitarlo o ponerlo.', 'ayuda'), el('div', { class: 'opciones en-fila', role: 'group', 'aria-label': 'Evangelios a la vista' }, hay.map(chip)),
        el('label', { class: 'fila-sw' }, el('span', {}, el('strong', { text: 'Marcar lo que solo cuenta cada uno' }), el('small', { text: 'Palabras que los otros relatos no usan en esta traducción' })), el('input', { type: 'checkbox', role: 'switch', checked: mio.marcar, onchange: (e) => { mio.marcar = e.target.checked; guardar(); pintar(); } }))] : parrafo('Solo lo cuenta un evangelio.', 'ayuda'),
      zona, el('div', { class: 'pie-cap pie-largo' }, ant ? boton(`Antes: ${ant.t}`, () => ver({ v: 'hecho', id: ant.id }), 'btn btn-sec', 'arrow-left') : null, sig ? boton(`Después: ${sig.t}`, () => ver({ v: 'hecho', id: sig.id }), 'btn btn-pri', 'arrow-right') : null)];
  }

  /* ---------- El hilo ---------- */
  function hilo() {
    return [atras('Estudiar', () => ver({ v: 'inicio' })), titulo('El hilo del argumento'),
      parrafo('En la hoja aparece, antes de cada versículo, cómo se une con el anterior: da la razón, saca la conclusión, contrasta. Sale de las palabras hebreas y griegas del texto.'),
      parrafo('Al tocar una de las que van antes del versículo ves las dos partes juntas. Las que dicen «Dentro» unen ideas del mismo versículo.'),
      A.libro(S.libro).t === 'DC' ? parrafo(`${A.libro(S.libro).n} todavía no trae el original palabra por palabra. Escoge uno de estos capítulos.`, 'ayuda') : boton(`Encenderlo en ${A.libro(S.libro).n} ${S.cap}`, () => A.encenderHilo(S.libro, S.cap), 'btn btn-pri btn-ancho', 'arrow-right'),
      el('h2', { class: 'sub-est', text: 'Capítulos donde se nota' }),
      el('ul', { class: 'lista lista-est' }, PARA_VER.map(([l, c, d]) => fila({ t: `${A.libro(l).n} ${c}`, d, fn: () => A.encenderHilo(l, c) })))];
  }

  /* ---------- Qué más hay sobre esto ---------- */
  const citasDe = (o) => [...JSON.stringify(o).matchAll(/"r":"([A-Z0-9]{3})\.(\d+)\.(\d+)(?:-(\d+))?"/g)].map((m) => ({ lib: m[1], c: +m[2], v: +m[3], h: +(m[4] || m[3]) }));
  let citas = null;
  async function indice() {
    if (citas) return citas;
    await datos(); const E = (await A.estudios()).estudios;
    return (citas = [...E.map((e) => ({ tipo: 'estudio', id: e.id, t: e.t, r: citasDe(e) })), ...D.preguntas.map((c) => ({ tipo: 'pregunta', id: c.id, t: c.t, r: citasDe(c) })), ...D.caminos.map((c) => ({ tipo: 'camino', id: c.id, t: c.t, r: citasDe(c) })), ...D.choques.map((c) => ({ tipo: 'choque', id: c.id, t: c.t, r: citasDe(c) })),
      ...D.paralelos.map((h) => ({ tipo: 'hecho', id: h.id, t: h.t, r: h.p.map(A.partirRef).map((x) => ({ ...x, h: x.hasta || x.v })) }))]);
  }
  const NOMBRE = { estudio: 'Estudio', pregunta: 'Pregunta que sale al leer', camino: 'Si respondes esto, ¿qué sigue?', choque: '¿Se contradicen?', hecho: 'Un hecho, varios evangelios' }, ICONO = { estudio: 'book-open-text', pregunta: 'question', camino: 'signpost', choque: 'scales', hecho: 'columns' };
  const abrir = (x, regreso) => { desde = x.tipo === 'estudio' ? null : regreso || null; if (x.tipo === 'estudio') A.abrirEstudio(x.id, regreso); else ver({ v: x.tipo, id: x.id }); };
  const filaDe = (x, regreso) => fila({ ic: ICONO[x.tipo], t: x.t, d: NOMBRE[x.tipo], fn: () => abrir(x, regreso) });
  // Estudios, preguntas, choques y relatos que citan este versículo (o alguno del rango).
  async function delVersiculo(lib, c, v, hasta = v) { return (await indice()).filter((x) => x.r.some((r) => r.lib === lib && r.c === c && r.v <= hasta && r.h >= v)); }
  function sigueCon(tipo, id) { // lo que más textos comparte con lo que se acaba de ver
    const zona = el('div');
    indice().then((l) => {
      const yo = l.find((x) => x.tipo === tipo && x.id === id); if (!yo) return;
      const toca = (x) => x.r.filter((r) => yo.r.some((y) => y.lib === r.lib && y.c === r.c && y.v <= r.h && y.h >= r.v)).length;
      const p = l.filter((x) => x !== yo && x.tipo !== 'hecho').map((x) => [x, toca(x)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 3);
      if (p.length) zona.replaceChildren(el('h2', { class: 'sub-est', text: 'Comparte textos con' }), el('ul', { class: 'lista lista-est' }, p.map(([x]) => filaDe(x))));
    }).catch(() => { /* sin sugerencias */ });
    return zona;
  }

  /* ---------- Para Mis notas ---------- */
  async function conclusiones() {
    await datos();
    return [...Object.entries(mio.caminos).filter(([k, g]) => buscar('caminos', k) && (g.texto || g.vistas?.length)).map(([k, g]) => { const c = buscar('caminos', k), donde = ruta(c).k; return { t: c.t, pie: c.llegadas[donde] ? `Llegaste a: ${c.llegadas[donde].t}` : 'Sin terminar', x: g.texto || '', f: g.t || 0, fn: () => { desde = null; ver({ v: 'camino', id: k }); } }; }),
      ...Object.entries(mio.choques).filter(([k, g]) => buscar('choques', k) && (g.v || g.texto)).map(([k, g]) => ({ t: buscar('choques', k).t, pie: g.v ? `Tu veredicto: ${veredicto(g.v)}` : 'Sin veredicto todavía', x: g.texto || '', f: g.t || 0, fn: () => { desde = null; ver({ v: 'choque', id: k, paso: 3 }); } })),
      ...Object.entries(mio.preguntas).filter(([k, g]) => buscar('preguntas', k) && (g.v != null || g.texto)).map(([k, g]) => { const q = buscar('preguntas', k), r = tuRespuesta(q, g.v); return { t: q.t, pie: r ? `Tu respuesta: ${r}` : 'Sin respuesta todavía', x: g.texto || '', f: g.t || 0, fn: () => { desde = null; ver({ v: 'pregunta', id: k, paso: 3 }); } }; })];
  }
  const PANTALLAS = { inicio, caminos, camino, choques, choque, preguntas, pregunta, hechos, hecho, hilo };
  return { ver, abrir, filaDe, fila, delVersiculo, sigueCon, conclusiones, opciones, boton, escribir, inicio: () => ver({ v: 'inicio' }) };
}
