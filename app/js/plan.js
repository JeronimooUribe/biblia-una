// Hoy: un plan de lectura guiado. Cada día tiene cuatro pasos cortos: leer, mirar, pensar y llevarse un versículo.
// No hay rachas ni castigos: el día siguiente espera hasta que la persona vuelva.
import { hayVoz } from './voz.js';

const INICIO = 'una:inicio', GUARDA = 'una:plan', PASOS = ['Lee', 'Mira', 'Piensa', 'Llévate un versículo'];
export function crearPlan(A) {
  const { el, icono, S, $ } = A;
  const mio = Object.assign({ plan: 'luz', hechos: {}, resp: {}, dia: null, paso: 0 }, A.guardado.leer(GUARDA, {}));
  const guardar = () => A.guardado.poner(GUARDA, mio);
  let P = null, en = 'hoy', turno = 0, masAbierto = false;
  const planes = async () => (P ||= await A.traer('planes.json'));
  const plan = () => P.find((p) => p.id === mio.plan) || P[0];
  const hechos = (p = plan()) => (mio.hechos[p.id] ||= {});
  const sigue = (p = plan()) => { const i = p.dias.findIndex((_, k) => !hechos(p)[k]); return i < 0 ? null : i; };
  const hoyEs = (t) => new Date(t).toDateString() === new Date().toDateString();
  const llave = (i) => `${plan().id}.${i}`;
  const partes = (r) => { const x = A.partirRef(r); return { ...x, hasta: x.hasta || x.v }; };
  const cita = (r) => { const x = partes(r); return `${A.libro(x.lib).n} ${x.c}:${x.v}${x.hasta > x.v ? '-' + x.hasta : ''}`; };
  const numeros = (x) => Array.from({ length: x.hasta - x.v + 1 }, (_, i) => x.v + i);
  const textos = async (r) => { // [[número, texto]] en la traducción de la persona
    const x = partes(r), ver = A.baseDe(x.lib); await A.textoLibro(ver, x.lib);
    const tt = await A.legibles(await Promise.all(numeros(x).map((v) => A.verso(ver, x.lib, x.c, v))), ver);
    return numeros(x).map((v, i) => [v, tt[i]]).filter(([, t]) => t);
  };
  const boton = (txt, fn, clase = 'btn btn-pri', antes, despues) => el('button', { class: clase, type: 'button', onclick: fn }, antes ? icono(antes) : null, txt, despues ? icono(despues) : null);
  const fila = (ic, t, d, fn, extra) => el('li', {}, el('button', { class: 'fila-btn con-icono', type: 'button', onclick: fn }, icono(ic), el('span', { class: 'fila-txt' }, el('strong', { text: t }), d ? el('span', { class: 'ayuda', text: d }) : null, extra || null), icono('caret-right')));
  const cuadro = (r, tt) => el('figure', { class: 'lema-dia' }, el('blockquote', { text: tt.map(([, t]) => t).join(' ') }), el('figcaption', { text: cita(r) }));

  async function pintar() {
    const t = ++turno, caja = $('#hoyCaja');
    const espera = setTimeout(() => { if (t === turno) caja.replaceChildren(A.esqueleto(6)); }, 300);
    let nodos;
    try { await planes(); nodos = await (en === 'planes' ? listaPlanes() : en === 'dia' ? dia() : en === 'fin' ? fin() : en === 'mapa' ? mapa() : en === 'devo' ? A.devocional().pantalla(ir) : en === 'devos' ? A.devocional().lista(ir) : en === 'animo' ? A.animo().elegir(ir) : en === 'animoVer' ? A.animo().ver(ir) : en === 'libro' ? A.marcador().delLibro(libroVisto, irMapa, async (foco) => { const y = scrollY; if (await pintar()) { window.scrollTo(0, y); if (foco) $(`#hoyCaja ${foco}`)?.focus({ preventScroll: true }); } }) : hoy()); }
    catch (e) { console.error(e); nodos = [A.cajaError('No se pudo abrir la lectura. Revisa la conexión.', 'Reintentar', pintar)]; }
    clearTimeout(espera); if (t !== turno) return false;
    caja.replaceChildren(...nodos.flat(Infinity).filter(Boolean), el('div', { class: 'fin-vista' }));
    A.vigilarFin(); return true;
  }
  const ir = (a) => { A.callar(); en = a; return pintar().then((si) => { if (si) { window.scrollTo({ top: 0 }); A.anunciar($('#hoyCaja')); } }); };
  let libroVisto = null;
  const hechosPlanes = () => P.flatMap((p) => Object.entries(hechos(p)).filter(([i]) => p.dias[i]).map(([i, f]) => [`${p.id}.${i}`, p.dias[i].r, f]));
  const irMapa = (a) => { if (a && a !== 'mapa') { libroVisto = a; return ir('libro'); } return ir(a || 'hoy'); };
  const mapa = async () => { await A.marcador().sumarPlanes(hechosPlanes()); return A.marcador().mapa(irMapa); };
  const abrirDia = (i, paso) => { if (mio.dia !== i) mio.paso = 0; mio.dia = i; if (paso != null) mio.paso = paso; guardar(); return ir('dia'); };
  const abrirPlan = (id) => { if (id !== mio.plan) { mio.plan = id; mio.dia = null; mio.paso = 0; guardar(); } return ir('hoy'); };

  /* ---------- Hoy ---------- */
  async function hoy() {
    if (A.estreno() && A.guardado.leer(INICIO, null) === null && mio.dia === null) return bienvenida();
    const p = plan(), i = sigue(p), n = Object.keys(hechos(p)).length, total = p.dias.length;
    const ultimo = Object.entries(hechos(p)).sort((a, b) => b[1] - a[1])[0], yaHoy = ultimo && hoyEs(ultimo[1]) && !(mio.dia === i && mio.paso);
    const avance = el('div', { class: 'avance', role: 'img', 'aria-label': `${n} de ${total} días leídos` }, el('i', { style: `--p:${n / total}` }));
    const arriba = [];
    if (i === null) {
      arriba.push(el('p', { class: 'paso', text: p.t }), el('h1', { class: 'titulo', text: 'Terminaste el plan' }), avance,
        el('p', { class: 'parrafo', text: `Leíste los ${total} días. Escoge con cuál sigues.` }), boton('Escoger otro plan', () => ir('planes'), 'btn btn-pri btn-ancho', null, 'arrow-right'));
    } else {
      const k = yaHoy ? +ultimo[0] : i, d = p.dias[k], [tt, todo] = await Promise.all([textos(d.m), textos(d.r)]);
      const min = Math.max(1, Math.round(todo.reduce((s, [, t]) => s + t.split(/\s+/).length, 0) / 180)), sigueAhi = mio.dia === i && mio.paso > 0;
      arriba.push(el('p', { class: 'paso', text: `${p.t} · Día ${k + 1} de ${total}` }), el('h1', { class: 'titulo', text: yaHoy ? 'Listo por hoy' : d.t }), avance, cuadro(d.m, tt),
        yaHoy ? [boton('Compartir este versículo', () => compartir(d), 'btn btn-pri btn-ancho', 'share-network'), boton(`Seguir con el día ${i + 1}: ${p.dias[i].t}`, () => abrirDia(i, 0), 'btn btn-sec btn-ancho')]
          : [boton(sigueAhi ? `Seguir en el paso ${mio.paso + 1} de 4` : 'Empezar la lectura', () => abrirDia(i), 'btn btn-pri btn-ancho', null, 'arrow-right'),
            el('p', { class: 'ayuda dato', text: `${cita(d.r)} · ${min} ${min === 1 ? 'minuto' : 'minutos'} de lectura` })]);
    }
    const donde = A.donde(), MK = A.marcador(), m = MK.en(), sola = arribaSola(p);
    await MK.sumarPlanes(hechosPlanes()); const n66 = MK.total(), devo = await A.devocional().fila(fila, ir).catch(() => null);
    const propio = sola && await sigueLeyendo(m, donde), visto = await A.devocional().hoyListo().catch(() => false);
    // Tres a la vista: lo que dejó empezado y lo que vino a buscar. Lo demás, a un toque.
    const quiere = A.guardado.leer(INICIO, null), filas = [
      [propio ? 0 : m || leyo(donde) ? 90 : 45, m ? fila('bookmark-simple', `Seguir en ${MK.cita(m)}`, 'Ahí dejaste tu marcador', () => MK.abrir())
        : donde ? fila('book-open', `Seguir en ${A.refLarga(donde.lib, donde.c, donde.v)}`, 'Donde ibas leyendo por tu cuenta', () => A.seguirLeyendo())
        : fila('book-open', 'Leer por tu cuenta', 'Escoge un libro y un capítulo', () => A.escogerLugar())],
      [propio ? 70 : 0, fila('sun-horizon', 'Leer con un plan', `${p.t}: día 1 de ${total}, unos minutos`, () => ir('planes'))],
      [visto ? 30 : 80, devo], [quiere === 'animo' ? 85 : 60, fila('heart', '¿Cómo estás hoy?', 'Tres pasajes según lo que estés viviendo', () => ir('animo'))],
      [quiere === 'estudio' ? 85 : 50, fila('question', 'Una pregunta para pensar', 'Un detalle del texto que no cuadra a primera vista', () => A.preguntaDelDia())],
      [40, fila('chart-bar', 'Dónde voy en la Biblia', n66 ? `${MK.cuenta(n66)} leídos` : 'Tu marcador y los capítulos que ya leíste', () => ir('mapa'))],
      [i === null || propio ? 0 : 20, fila('list', 'Cambiar de plan', `${P.length} planes, de 5 a 16 días`, () => ir('planes'))],
      [15, A.recordatorio().fila(fila)], [10, A.filaInstalar(fila)]].filter(([n, f]) => n && f).sort((a, b) => b[0] - a[0]).map(([, f]) => f);
    const resto = el('details', { class: 'plegable mas-hoy', open: masAbierto, ontoggle: (e) => { masAbierto = e.target.open; A.vigilarFin(); } }, el('summary', {}, el('span', {}, el('strong', { text: 'Más para hacer' }), el('small', { text: 'Tu avance, los planes y el recordatorio' })), icono('caret-down')), el('ul', { class: 'lista lista-est' }, filas.slice(3)));
    return [propio || arriba, el('h2', { class: 'tema-est', text: 'También puedes' }), el('ul', { class: 'lista lista-est' }, filas.slice(0, 3)), resto, A.estadoSinInternet()];
  }
  // Quien nunca ha tocado un plan pero ya va leyendo por su cuenta ve primero su lectura.
  const arribaSola = (p) => mio.dia === null && !Object.values(mio.hechos).some((h) => Object.keys(h).length) && p.id === 'luz';
  const leyo = (d) => !!d && (d.lib !== 'MRK' || d.c > 1 || d.v > 3); // Marcos 1 es donde abre la app: asomarse no cuenta
  async function sigueLeyendo(m, donde) {
    const x = m || (leyo(donde) ? donde : null); if (!x) return null;
    const ver = A.baseDe(x.lib), l = A.libro(x.lib), t = (await A.legibles([await A.verso(ver, x.lib, x.c, x.v)], ver))[0]; if (!t) return null;
    return [el('p', { class: 'paso', text: m ? 'Tu marcador' : 'Donde ibas' }), el('h1', { class: 'titulo', text: l.c > 1 ? `${l.n} ${x.c}` : l.n }),
      l.c > 1 ? el('div', { class: 'avance', role: 'img', 'aria-label': `Capítulo ${x.c} de ${l.c}` }, el('i', { style: `--p:${x.c / l.c}` })) : null,
      el('figure', { class: 'lema-dia' }, el('blockquote', { text: t }), el('figcaption', { text: A.refLarga(x.lib, x.c, x.v) })),
      boton('Seguir leyendo', () => (m ? A.marcador().abrir() : A.seguirLeyendo()), 'btn btn-pri btn-ancho', null, 'arrow-right')];
  }
  // Primera vez: una sola pregunta. Lo que responda ordena la pantalla de Hoy y se puede saltar.
  function bienvenida() {
    const va = (k, fn) => () => { A.guardado.poner(INICIO, k); fn(); };
    return [el('h1', { class: 'titulo', text: '¿Qué quieres hacer primero?' }), el('p', { class: 'parrafo', text: `${A.NOMBRE} es una Biblia para leer y estudiar, gratis y sin cuenta.` }),
      el('ul', { class: 'lista lista-est' }, fila('sun-horizon', 'Leer un poquito cada día', 'Una lectura corta, paso a paso', va('plan', () => abrirDia(0, 0))),
        fila('heart', 'Buscar ánimo para lo que vivo', 'Tres pasajes según cómo estés', va('animo', () => ir('animo'))),
        fila('book-open', 'Leer un libro de la Biblia', 'Escoges el libro y el capítulo', va('leer', () => { ir('hoy'); A.escogerLugar(); })),
        fila('magnifying-glass', 'Encontrar un pasaje', 'Por cita, historia, tema o palabra', va('buscar', () => A.irVista('buscar'))),
        fila('signpost', 'Estudiar a fondo', 'Preguntas, originales y versiones lado a lado', va('estudio', () => A.irVista('razonar')))),
      boton('Ver todo', va('todo', () => ir('hoy')), 'btn btn-txt')];
  }
  function listaPlanes() {
    return [el('button', { class: 'btn btn-txt', type: 'button', onclick: () => ir('hoy') }, icono('arrow-left'), 'Hoy'), el('h1', { class: 'titulo', text: 'Escoge un plan' }),
      el('p', { class: 'ayuda', text: 'Lo que llevas en cada uno se conserva. Puedes cambiar cuando quieras.' }),
      el('ul', { class: 'lista lista-est' }, P.map((p) => { const n = Object.keys(hechos(p)).length, t = p.dias.length;
        return fila(p.ico, p.t, p.d, () => abrirPlan(p.id), el('small', { text: `${n ? (n === t ? 'Terminado · ' : `Vas en ${n} de `) : ''}${t} días${p.id === mio.plan ? ' · Es el que tienes' : ''}` })); }))];
  }

  /* ---------- El día: cuatro pasos, una cosa por pantalla ---------- */
  const mover = (n) => { mio.paso = n; guardar(); return ir('dia'); };
  async function dia() {
    const p = plan(), i = mio.dia ?? sigue(p) ?? 0, d = p.dias[i], paso = mio.paso;
    const cab = [el('button', { class: 'btn btn-txt', type: 'button', onclick: () => ir('hoy') }, icono('arrow-left'), 'Hoy'),
      el('p', { class: 'paso', text: `Paso ${paso + 1} de 4 · ${PASOS[paso]}` })];
    const pie = (txt, fn, ic = 'arrow-right') => el('div', { class: 'pie-cap' }, paso ? boton('Atrás', () => mover(paso - 1), 'btn btn-sec', 'arrow-left') : null, boton(txt, fn, 'btn btn-pri', null, ic));
    if (paso === 0) {
      const tt = await textos(d.r), x = partes(d.r);
      const vv = tt.map(([v, t]) => el('span', { class: 'vp', role: 'button', tabindex: '0', dataset: { v }, onclick: () => estudiar(x, v), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); estudiar(x, v); } } }, el('sup', { text: v }), t, ' '));
      return [cab, el('h1', { class: 'titulo', text: d.t }), el('p', { class: 'ayuda', text: cita(d.r) }), versiones(x.lib),
        hayVoz() ? el('div', { class: 'fila-voz' }, A.botonLeer('Escuchar', tt.map(([, t]) => t), (k) => { vv.forEach((n, j) => n.classList.toggle('sonando', j === k)); if (k >= 0) A.asomar(vv[k]); })) : null,
        el('p', { class: 'relato-txt lectura-dia' }, vv), el('p', { class: 'ayuda', text: 'Toca un versículo si quieres estudiarlo.' }), pie('Ya lo leí', () => mover(1))];
    }
    if (paso === 1) {
      const zona = el('div', { 'aria-live': 'polite' }), ver = boton('Ver dónde lo dice', async () => {
        ver.disabled = true;
        try { zona.replaceChildren(cuadro(d.pista, await textos(d.pista))); ver.remove(); } catch { ver.disabled = false; A.aviso('No se pudo traer el texto. Revisa la conexión.'); }
      }, 'btn btn-sec', 'magnifying-glass');
      return [cab, el('h1', { class: 'titulo pregunta-dia', text: d.mira }), el('p', { class: 'ayuda', text: `La respuesta está en ${cita(d.r)}. Piénsala y luego compárala.` }), ver, zona, pie('Seguir', () => mover(2))];
    }
    if (paso === 2) {
      const area = el('textarea', { id: 'planResp', rows: '5', placeholder: 'Con tus palabras' }), estado = el('p', { class: 'ayuda', role: 'status', text: 'Solo se guarda en este aparato. Nadie más lo ve.' }); area.value = mio.resp[llave(i)]?.x || '';
      let reloj; const ya = () => { clearTimeout(reloj); const x = area.value.trim(); if (x === (mio.resp[llave(i)]?.x || '')) return; if (x) mio.resp[llave(i)] = { x, f: Date.now() }; else delete mio.resp[llave(i)]; estado.textContent = guardar() ? 'Guardado en este aparato.' : 'No se pudo guardar en este aparato.'; };
      area.addEventListener('input', () => { clearTimeout(reloj); reloj = setTimeout(ya, 400); }); area.addEventListener('blur', ya);
      return [cab, el('h1', { class: 'titulo pregunta-dia', text: d.piensa }), el('label', { class: 'etq', for: 'planResp', text: 'Tu respuesta (opcional)' }), area, estado, pie('Seguir', () => { ya(); mover(3); })];
    }
    return [cab, el('h1', { class: 'titulo', text: 'El versículo de hoy' }), cuadro(d.m, await textos(d.m)), el('p', { class: 'ayuda', text: 'Léelo dos veces, despacio. Después cierra los ojos y dilo como te acuerdes.' }),
      boton('Compartirlo', () => compartir(d), 'btn btn-sec btn-ancho', 'share-network'),
      pie('Terminar', () => { hechos(p)[i] = Date.now(); mio.dia = i; mio.paso = 0; guardar(); ir('fin'); }, 'check')];
  }
  async function fin() {
    const p = plan(), i = mio.dia ?? 0, d = p.dias[i], s = sigue(p), n = Object.keys(hechos(p)).length, x = partes(d.r);
    const mas = await A.preguntasDe(x.lib, x.c, x.v, x.hasta).catch(() => []);
    const volver = { txt: 'Volver a Hoy', fn: () => { en = 'fin'; A.mostrar('hoy'); } };
    return [el('p', { class: 'paso', text: `${p.t} · ${n} de ${p.dias.length} días` }), el('h1', { class: 'titulo', text: s === null ? 'Terminaste el plan' : `Día ${i + 1} terminado` }),
      el('div', { class: 'avance', role: 'img', 'aria-label': `${n} de ${p.dias.length} días leídos` }, el('i', { style: `--p:${n / p.dias.length}` })),
      el('p', { class: 'parrafo', text: s === null ? 'Llegaste hasta el final. Puedes escoger otro plan cuando quieras.' : `El día ${s + 1} te espera: ${p.dias[s].t}.` }),
      s === null ? boton('Escoger otro plan', () => ir('planes'), 'btn btn-pri btn-ancho', null, 'arrow-right') : boton('Volver a Hoy', () => ir('hoy'), 'btn btn-pri btn-ancho'),
      s === null ? null : boton(`Seguir con el día ${s + 1}`, () => abrirDia(s, 0), 'btn btn-sec btn-ancho', null, 'arrow-right'),
      A.recordatorio().hay() ? A.filaInstalar((...x) => el('ul', { class: 'lista lista-est' }, fila(...x))) : s === null ? null : el('ul', { class: 'lista lista-est' }, fila('bell', '¿Te avisamos mañana?', 'Lo pone tu calendario, a la hora que quieras', () => A.recordatorio().abrir())),
      mas.length || d.est ? [el('h2', { class: 'tema-est', text: 'Si quieres ir más hondo' }), el('ul', { class: 'lista lista-est' },
        d.est ? fila('book-open-text', d.estT, 'Estudio guiado', () => A.abrirEstudio(d.est, volver)) : null,
        mas.slice(0, 3).map((q) => fila('question', q.t, null, () => A.abrirPregunta(q.id, volver))))] : null];
  }
  const compartir = (d) => { const x = partes(d.m); A.compartir(x.lib, x.c, x.v); };
  const estudiar = (x, v) => A.irDesde('la lectura de hoy', () => { en = 'dia'; A.mostrar('hoy'); }, x.lib, x.c, v);
  // Las dos traducciones con que casi todos leen, a un toque; las demás están en «Letra».
  function versiones(lib) {
    const l = [['bes', 'Español sencillo'], ['rv1909', 'Reina-Valera']], otra = l.some(([id]) => id === S.base) ? null : A.version(A.baseDe(lib));
    return el('div', { class: 'opciones cortas dos-textos', role: 'group', 'aria-label': 'Traducción' }, [...l, ...(otra ? [[otra.id, otra.n]] : [])].map(([id, n]) => el('button', { class: 'opcion', type: 'button', 'aria-pressed': String(S.base === id), onclick: () => { A.callar(); A.ponerBase(id); pintar(); } }, el('span', { text: n }))));
  }
  return {
    pintar, hoy: () => { en = 'hoy'; }, en: (x) => { en = x; },
    enRaiz: () => en === 'hoy',
    // El botón Atrás del teléfono: un paso atrás dentro del día, y luego a Hoy.
    atras() { if (en === 'hoy') return false; if (en === 'dia' && mio.paso) mover(mio.paso - 1); else if (en === 'libro') ir('mapa'); else if (en === 'devo' && A.devocional().atras()) ir('devo'); else if (en === 'animoVer') ir(A.animo().atras() ? 'animoVer' : 'animo'); else ir('hoy'); return true; },
    respuestas: async () => { if (!Object.keys(mio.resp).length) return []; await planes(); return Object.entries(mio.resp).map(([k, r]) => { const [id, i] = k.split('.'), p = P.find((y) => y.id === id), d = p?.dias[i]; return d ? { t: d.piensa, pie: `${p.t}, día ${+i + 1}`, x: r.x, f: r.f, fn: () => { mio.plan = id; mio.dia = +i; mio.paso = 2; guardar(); en = 'dia'; A.mostrar('hoy'); } } : null; }).filter(Boolean); },
  };
}
