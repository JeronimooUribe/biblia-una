// Estudia un pasaje tú: siete pasos, una cosa por pantalla. Todo lo que muestra sale de los textos;
// lo que escribe la persona se guarda solo en este aparato.
import { conectores, TIPOS } from './hilo.js';

const GUARDA = 'una:pasajes', MAX = 12;
// Cómo suele leerse cada clase de texto. Son reglas de lectura compartidas, no doctrina.
const CLASES = [
  ['relato', 'Un relato', 'Cuenta lo que pasó. Que alguien haga algo no quiere decir que el texto lo apruebe. Mira si el propio relato lo juzga.'],
  ['ley', 'Una ley o un mandato', 'Le manda algo a alguien. Mira a quién le habla, en qué momento y si el texto da el motivo.'],
  ['poesia', 'Poesía o canto', 'Habla con imágenes y repite la idea con otras palabras. La segunda línea suele aclarar la primera.'],
  ['dicho', 'Un proverbio o dicho', 'Dice en corto lo que suele pasar. Mira si el libro trae otro dicho que lo equilibre.'],
  ['profecia', 'Profecía', 'Habla a una época concreta. Mira a quién, y si el texto dice cuándo o cómo se cumple.'],
  ['parabola', 'Una parábola', 'Compara con una historia. Busca qué pregunta responde y qué dice quien la cuenta al final.'],
  ['carta', 'Una carta o enseñanza', 'Responde a gente y problemas concretos. Sigue el argumento: qué afirma y qué razón da.'],
  ['vision', 'Una visión', 'Habla con símbolos. Mira si el propio pasaje, u otro libro anterior, explica alguno.'],
];
const PASOS = ['Elige los versículos', 'Léelo en dos traducciones', 'Qué clase de texto es', 'Cómo se une una cosa con otra', 'Las palabras que cargan el peso', 'Dónde más se habla de esto', 'Tu conclusión'];
export function crearPasaje(A, R) {
  const { el, icono, S } = A;
  const mios = A.guardado.leer(GUARDA, {});
  let id = null, regreso = null;
  const guardar = () => A.guardado.poner(GUARDA, mios);
  const P = (t, c = 'parrafo') => el('p', { class: c, text: t });
  const nombre = (e) => `${A.libro(e.lib).n} ${e.c}:${e.d}${e.h > e.d ? '-' + e.h : ''}`;
  const versos = (e) => Array.from({ length: e.h - e.d + 1 }, (_, i) => e.d + i);
  const leer = async (ver, e) => { await A.textoLibro(ver, e.lib); return A.legibles(await Promise.all(versos(e).map((v) => A.verso(ver, e.lib, e.c, v))), ver); }; // si el texto no llega, el paso lo dice
  const hoja = (e, tt) => el('p', { class: 'relato-txt' }, tt.map((t, i) => (t ? [el('sup', { text: e.d + i }), t, ' '] : null)));
  const escribir = (e, campo, etiqueta, pista) => {
    const area = el('textarea', { id: `mp-${campo}`, rows: '4', placeholder: pista || 'Con tus palabras' }), estado = P('Se guarda sola en este aparato.', 'ayuda');
    estado.setAttribute('role', 'status');
    area.value = e.r[campo] || ''; let reloj, ultimo = area.value;
    const ya = () => { clearTimeout(reloj); if (area.value === ultimo) return; ultimo = area.value; e.r[campo] = area.value.trim(); e.t = Date.now(); estado.textContent = guardar() ? 'Guardado en este aparato.' : 'No se pudo guardar en este aparato.'; };
    area.addEventListener('input', () => { clearTimeout(reloj); reloj = setTimeout(ya, 400); }); area.addEventListener('blur', ya);
    return [el('label', { class: 'etq', for: area.id, text: etiqueta }), area, estado];
  };

  // Sin pasaje: el capítulo abierto. Con pasaje guardado: se retoma donde iba.
  function abrir(o = {}) {
    regreso = o.regreso || null;
    if (o.id && mios[o.id]) { id = o.id; return pintar(); }
    const lib = o.lib || S.libro, c = o.c || S.cap, d = o.v || 1;
    id = null; borrador = { lib, c, d, h: d + 4, paso: 0, r: {} };
    return pintar();
  }
  let borrador = null; const T = A.turnoCaja;
  const actual = () => (id ? mios[id] : borrador);
  async function pintar() {
    const e = actual(), t = (A.callar(), A.mostrar('razonar'), ++T.n);
    const caja = A.$('#razonarCaja'), espera = setTimeout(() => { if (t === T.n) caja.replaceChildren(A.esqueleto(6)); }, 300);
    let nodos; try { nodos = await [elegir, dosVeces, clase, hilo, palabras, otros, concluir][e.paso](e); }
    catch (x) { console.error(x); nodos = [A.cajaError('No se pudo abrir este paso. Revisa la conexión.', 'Reintentar', pintar)]; }
    clearTimeout(espera); if (t !== T.n) return;
    const salir = () => { const f = regreso; regreso = null; if (f) f.fn(); else R.inicio(); };
    caja.replaceChildren(...[el('button', { class: 'btn btn-txt', type: 'button', onclick: salir }, icono('arrow-left'), regreso?.txt || 'Estudiar'),
      el('p', { class: 'paso', text: `Paso ${e.paso + 1} de ${PASOS.length}${e.paso ? ` · ${nombre(e)}` : ''}` }), el('h1', { class: 'titulo', text: e.paso === 1 && !enEspanol(e).length ? 'Léelo dos veces' : PASOS[e.paso] }), ...nodos, el('div', { class: 'fin-vista' })].flat(Infinity).filter(Boolean));
    window.scrollTo({ top: 0 }); A.vigilarFin(); A.anunciar(caja);
  }
  const ir = (e, n) => { e.paso = n; e.t = Date.now(); if (id) guardar(); pintar(); };
  const pie = (e, txt = 'Seguir', fn = null, listo = true) => { const n = e.paso; fn ||= () => ir(e, n + 1); const b = R.boton(txt, fn, 'btn btn-pri', 'arrow-right'); b.disabled = !listo; return el('div', { class: 'pie-cap' }, n ? R.boton('Atrás', () => ir(e, n - 1), 'btn btn-sec', 'arrow-left') : null, b); };

  const conAlgo = (e) => !!e.clase || Object.values(e.r).some(Boolean);
  // Otro pasaje es otro estudio: lo escrito sobre el primero se queda con él.
  const otroEstudio = (lib, c, d, h) => { const e = mios[id]; e.paso = 1; guardar(); A.aviso(`Es otro pasaje: empieza un estudio nuevo. El de ${nombre(e)} sigue en Mis notas.`); id = null; borrador = { lib, c, d, h, paso: 0, r: {} }; };
  async function elegir(guardada) {
    const e = { ...guardada }; // se trabaja sobre una copia: nada cambia hasta tocar «Empezar»
    const T = await A.textoLibro(A.baseDe(e.lib), e.lib), total = (T[e.c - 1] || []).length || 1;
    e.d = Math.min(e.d, total); e.h = Math.min(Math.max(e.h, e.d), total, e.d + MAX - 1);
    const zona = el('div', { class: 'pasaje' }), num = {}, aviso = P('', 'ayuda'); aviso.setAttribute('role', 'status');
    const pon = async () => { num.d.textContent = e.d; num.h.textContent = e.h; const n = e.h - e.d + 1; aviso.textContent = `${n} versículo${n > 1 ? 's' : ''}. Máximo ${MAX}; entre 3 y 8 se trabaja mejor.`; const de = `${e.d}-${e.h}`, tt = await leer(A.baseDe(e.lib), e); if (de === `${e.d}-${e.h}`) zona.replaceChildren(hoja(e, tt)); };
    const mover = (k, n) => {
      if (k === 'd') { e.d = Math.min(Math.max(1, e.d + n), total); e.h = Math.min(Math.max(e.h, e.d), e.d + MAX - 1); } else { e.h = Math.min(Math.max(1, e.h + n), total); e.d = Math.max(Math.min(e.d, e.h), e.h - MAX + 1); }
      pon();
    };
    const perilla = (k, txt) => el('div', { class: 'perilla' }, el('span', { text: txt }), el('button', { class: 'btn-icono', type: 'button', 'aria-label': `${txt}: uno menos`, onclick: () => mover(k, -1) }, icono('minus')), (num[k] = el('output', { text: e[k] })), el('button', { class: 'btn-icono', type: 'button', 'aria-label': `${txt}: uno más`, onclick: () => mover(k, 1) }, icono('plus')));
    const sinCerrar = Object.entries(mios).filter(([, m]) => m.paso < PASOS.length - 1).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, 3);
    const nodos = [el('div', { class: 'elegido' }, el('strong', { text: `${A.libro(e.lib).n} ${e.c}` }), R.boton('Cambiar', () => A.elegirLugar((lib, c) => { if (id && conAlgo(e)) otroEstudio(lib, c, 1, 5); else Object.assign(guardada, { lib, c, d: 1, h: 5 }); pintar(); }), 'btn btn-sec')),
      perilla('d', 'Desde el versículo'), perilla('h', 'Hasta el versículo'), aviso, zona,
      pie(e, 'Empezar', () => {
        if (id && conAlgo(e) && (e.h < guardada.d || e.d > guardada.h)) { otroEstudio(e.lib, e.c, e.d, e.h); guardada = borrador; }
        Object.assign(guardada, { d: e.d, h: e.h }); if (!id) { id = `p${Date.now()}`; mios[id] = guardada; } ir(guardada, 1);
      }),
      !id && sinCerrar.length ? [el('h2', { class: 'sub-est', text: 'Los que dejaste a medias' }), el('ul', { class: 'lista lista-est' }, sinCerrar.map(([k, m]) => R.fila({ t: nombre(m), pie: `Vas en el paso ${m.paso + 1} de ${PASOS.length}`, fn: () => { id = k; pintar(); } })))] : null];
    await pon(); return nodos;
  }
  // La primera siempre en español si la hay: marcar diferencias solo sirve en la misma lengua.
  const primera = (e) => { const b = A.baseDe(e.lib); return A.version(b).idioma === 'es' ? b : A.IDX().versiones.find((v) => v.idioma === 'es' && A.tieneLibro(v.id, e.lib))?.id || b; };
  const enEspanol = (e) => { const base = primera(e); return A.IDX().versiones.filter((v) => v.idioma === 'es' && v.id !== base && A.tieneLibro(v.id, e.lib)); };
  async function dosVeces(e) {
    const base = primera(e), otras = enEspanol(e), tt = await leer(base, e);
    const zona = el('div', { class: 'pasaje' }); e.otra = otras.some((v) => v.id === e.otra) ? e.otra : otras[0]?.id;
    const pon = async () => { const v = e.otra, t2 = await leer(v, e).catch(() => null); if (v !== e.otra) return; if (!t2) { zona.replaceChildren(A.cajaError('No se pudo traer esta traducción. Revisa la conexión.', 'Reintentar', pon)); return; } zona.replaceChildren(el('h3', { class: 'rotulo', text: A.version(v).n }), el('p', { class: 'relato-txt' }, t2.map((t, i) => (t ? [el('sup', { text: e.d + i }), tt[i] ? A.marcado(tt[i], t) : t, ' '] : null)))); };
    if (e.otra) await pon();
    return [P(otras.length ? 'Marcado va lo que la segunda dice distinto; entre corchetes, lo que la primera trae y ella no. Donde cambian, suele haber algo que mirar en el original.' : 'Este libro solo está en una traducción al español. La primera vez, de corrido; la segunda, fijándote en quién hace qué.', 'ayuda'),
      el('div', { class: 'pasaje' }, el('h3', { class: 'rotulo', text: A.version(base).n }), hoja(e, tt)),
      otras.length ? [el('h2', { class: 'pregunta', text: 'Comparar con' }), R.opciones('Segunda traducción', otras.map((v) => [v.id, v.corto || v.n]), e.otra, (v) => { e.otra = v; guardar(); pon(); }), zona] : null,
      ...escribir(e, 'que', '¿Qué dice el pasaje? Cuéntalo sin explicarlo todavía (opcional)'), pie(e)];
  }
  async function clase(e) {
    const sale = el('p', { class: 'consecuencia', 'aria-live': 'polite', hidden: !e.clase }), decir = () => { sale.replaceChildren(el('b', { text: 'Entonces, al leerlo' }), CLASES.find(([k]) => k === e.clase)[2]); sale.hidden = false; };
    if (e.clase) decir();
    return [el('div', { class: 'pasaje' }, hoja(e, await leer(A.baseDe(e.lib), e))), P('Escoge la que más se le parezca. Cambia lo que le puedes pedir al texto.', 'ayuda'),
      R.opciones('Clase de texto', CLASES.map(([k, t]) => [k, t]), e.clase || '', (k) => { e.clase = k; guardar(); decir(); }), sale,
      ...escribir(e, 'quien', '¿Quién habla y a quién? (opcional)', 'Ej.: Pablo, a la iglesia de Roma'), pie(e)];
  }
  async function hilo(e) {
    const O = A.libro(e.lib).t === 'DC' ? null : await A.origLibro(e.lib), tt = await leer(A.baseDe(e.lib), e);
    const hay = O ? versos(e).flatMap((v) => A.unicos(conectores(O[e.c - 1]?.[v - 1])).map((k) => [v, k])) : [];
    // Cada clase de unión se explica una vez, con los versículos donde está.
    const grupos = [...new Set(hay.map(([, k]) => k.t))].map((t) => [t, hay.filter(([, k]) => k.t === t)]);
    return [P(hay.length ? 'Estas son las palabras del original que unen una idea con otra.' : 'Aquí no hay palabras como «porque» o «por tanto» que la app pueda marcar con seguridad. Une las ideas tú: ¿qué frase sostiene a las demás?', 'ayuda'),
      el('div', { class: 'pasaje' }, hoja(e, tt)),
      hay.length ? el('ul', { class: 'lista' }, grupos.map(([t, l]) => { const vv = [...new Set(l.map(([v]) => v))]; return el('li', { class: 'nexo' }, A.senal(l[0][1]), el('div', {}, el('strong', { text: `${TIPOS[t].n}: ${vv.length > 1 ? 'versículos' : 'versículo'} ${vv.join(', ').replace(/, (\d+)$/, ' y $1')}` }), P(TIPOS[t].q, 'ayuda'))); })) : null,
      ...escribir(e, 'hilo', '¿Cuál es la idea y cuál la razón? (opcional)'), pie(e)];
  }
  async function palabras(e) {
    const O = A.libro(e.lib).t === 'DC' ? null : await A.origLibro(e.lib), m = new Map();
    if (O) for (const v of versos(e)) (O[e.c - 1]?.[v - 1] || []).forEach((w, i) => { if (!w[2] || !/Sustantivo|Verbo|Adjetivo/.test(w[4] || '') || ['G1510', 'H1961', 'G3004', 'H0559'].includes(w[2])) return; const x = m.get(w[2]) || { st: w[2], w, v, i, n: 0 }; x.n++; m.set(w[2], x); });
    const todas = [...m.values()]; await Promise.all(todas.map(async (x) => { try { x.total = (await A.traer(`conc/${x.st.slice(0, 2)}.json`))[x.st]?.r.length || 0; } catch { x.total = null; } }));
    const sinCuenta = todas.some((x) => x.total == null), repetidas = todas.filter((x) => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 5), raras = todas.filter((x) => !repetidas.includes(x) && x.total).sort((a, b) => a.total - b.total).slice(0, 8 - repetidas.length), aqui = () => { mostrarOtraVez(e); };
    const una = (x) => {
      const det = el('div', { class: 'explica', hidden: true });
      const b = el('button', { class: 'opcion', type: 'button', 'aria-expanded': 'false', onclick: async () => {
        det.hidden = !det.hidden; b.setAttribute('aria-expanded', String(!det.hidden));
        if (!det.children.length) { const l = await A.lexico(x.st[0]).catch(() => ({})); det.replaceChildren(P(l[x.st]?.[2] || x.w[3] || 'Sin definición en la fuente.'), R.boton('Ver la palabra en el versículo', () => A.irPalabra(`Mi estudio: ${nombre(e)}`, aqui, e.lib, e.c, x.v, x.i), 'btn btn-sec', 'arrow-right')); }
      } }, icono('caret-down'), el('span', {}, el('strong', { text: S.letras === 'orig' ? x.w[0] : x.w[1] }), ` ${x.w[3] || ''}`, el('small', { text: [x.n > 1 ? `${x.n} veces aquí` : '', x.total ? `${x.total.toLocaleString('es-CO')} en la Biblia` : ''].filter(Boolean).join(', ') })));
      return el('div', {}, b, det);
    };
    return [P(todas.length ? 'Toca una para ver qué significa.' : 'Este libro todavía no tiene el original palabra por palabra. Busca tú las que se repiten.', 'ayuda'), el('div', { class: 'pasaje' }, hoja(e, await leer(A.baseDe(e.lib), e))),
      sinCuenta ? P('No se pudo contar cuántas veces sale cada una en la Biblia. Revisa la conexión y vuelve a abrir este paso.', 'ayuda') : null,
      repetidas.length ? [el('h2', { class: 'pregunta', text: 'Las que se repiten en el pasaje' }), el('div', { class: 'opciones' }, repetidas.map(una))] : null,
      raras.length ? [el('h2', { class: 'pregunta', text: 'Las menos comunes en la Biblia' }), el('div', { class: 'opciones' }, raras.map(una))] : null,
      ...escribir(e, 'pal', '¿Alguna cambia cómo lo entiendes? (opcional)'), pie(e)];
  }
  const mostrarOtraVez = (e) => { id = Object.keys(mios).find((k) => mios[k] === e) || null; if (!id && e.paso) { id = `p${Date.now()}`; mios[id] = e; guardar(); } else if (!id) borrador = e; pintar(); }; // si lo borró y vuelve a él, se guarda de nuevo
  async function otros(e) {
    let fallo = false; const Rf = A.libro(e.lib).t === 'DC' ? {} : await A.refLibro(e.lib).catch(() => { fallo = true; return {}; }), vistos = new Set(), rr = [];
    for (let i = 0; i < 8 && rr.length < 8; i++) for (const v of versos(e)) { const r = Rf[`${e.c}:${v}`]?.[i]; if (!r || vistos.has(r) || rr.length >= 8) continue; const x = A.partirRef(r); if (x.lib === e.lib && x.c === e.c && x.v <= e.h && x.v >= e.d) continue; vistos.add(r); rr.push([v, x]); }
    const tt = await Promise.all(rr.map(([, x]) => A.pasaje(A.baseDe(x.lib), x))), cerca = (await R.delVersiculo(e.lib, e.c, e.d, e.h)).slice(0, 5), vuelta = { txt: `Mi estudio: ${nombre(e)}`, fn: () => mostrarOtraVez(e) };
    return [P(rr.length ? 'Pasajes que tratan lo mismo. Toca uno para leerlo en su capítulo; arriba queda el botón para volver.' : fallo ? 'No se pudieron traer las referencias. Revisa la conexión y vuelve a abrir este paso.' : 'La fuente no trae referencias para estos versículos.', 'ayuda'),
      rr.length ? el('ul', { class: 'lista' }, rr.map(([v, x], i) => el('li', {}, el('button', { class: 'fila-btn', type: 'button', onclick: () => A.irDesde(vuelta.txt, vuelta.fn, x.lib, x.c, x.v) },
        el('span', { class: 'cab' }, el('span', { text: `${A.refLarga(x.lib, x.c, x.v)}${x.hasta ? '-' + x.hasta : ''}` }), el('small', { text: `con el ${v}` })), el('span', { class: 'cuerpo', text: tt[i] }))))) : null,
      cerca.length ? [el('h2', { class: 'pregunta', text: 'En esta app también sale en' }), el('ul', { class: 'lista lista-est' }, cerca.map((x) => R.filaDe(x, vuelta)))] : null,
      ...escribir(e, 'otros', '¿Qué te aclaran o qué te complican? (opcional)'), pie(e)];
  }
  async function concluir(e) {
    return [P('Separa las tres cosas: así sabes qué es del texto y qué es tuyo.', 'ayuda'), el('div', { class: 'pasaje' }, hoja(e, await leer(A.baseDe(e.lib), e))),
      ...escribir(e, 'dice', 'Lo que dice el texto', 'Lo que cualquiera podría señalar con el dedo'), ...escribir(e, 'entiendo', 'Lo que yo entiendo', 'Tu lectura'), ...escribir(e, 'nose', 'Lo que todavía no sé (opcional)', 'Lo que quieres seguir mirando'),
      el('div', { class: 'pie-cap' }, R.boton('Atrás', () => ir(e, PASOS.length - 2), 'btn btn-sec', 'arrow-left'), R.boton('Terminar', () => { e.t = Date.now(); guardar(); id = null; regreso = null; A.abrirNotas(); })),
      R.boton('Copiar mi estudio', () => A.copiar(enTexto(e), 'Estudio copiado'), 'btn btn-txt')];
  }
  async function enTexto(e) {
    const tt = await leer(A.baseDe(e.lib), e), c = CLASES.find(([k]) => k === e.clase);
    const campos = [['Qué dice', 'que'], ['Quién habla y a quién', 'quien'], ['Idea y razón', 'hilo'], ['Palabras', 'pal'], ['Otros textos', 'otros'], ['Lo que dice el texto', 'dice'], ['Lo que yo entiendo', 'entiendo'], ['Lo que todavía no sé', 'nose']];
    return [`${nombre(e)} (${A.version(A.baseDe(e.lib)).n})`, tt.map((t, i) => `${e.d + i} ${t}`).join('\n'), c ? `Clase de texto: ${c[1].toLowerCase()}` : '', ...campos.filter(([, k]) => e.r[k]).map(([t, k]) => `${t}:\n${e.r[k]}`)].filter(Boolean).join('\n\n');
  }
  // Para Mis notas.
  const lista = () => Object.entries(mios).map(([k, e]) => ({ k, t: nombre(e), pie: e.paso < PASOS.length - 1 ? `Vas en el paso ${e.paso + 1} de ${PASOS.length}` : 'Terminado', x: e.r.entiendo || e.r.dice || e.r.que || '', f: e.t || 0, fn: () => abrir({ id: k }) }));
  function borrar(k) { const copia = mios[k]; delete mios[k]; guardar(); return () => { mios[k] = copia; guardar(); }; }
  return { abrir, lista, borrar, enTexto: (k) => enTexto(mios[k]) };
}
