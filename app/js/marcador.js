// Por dónde va cada persona: un marcador fijo (como la cinta de una Biblia) y los capítulos que ya leyó. Solo se guarda en su aparato.
const GUARDA = 'una:marcador', TOTAL = 1189; // capítulos de los 66 libros
export function crearMarcador(A) {
  const { el, icono, S, $ } = A;
  let M = Object.assign({ en: null, leidos: {}, vistos: {} }, A.guardado.leer(GUARDA, {}));
  const guardar = () => A.guardado.poner(GUARDA, M);
  const libros = () => A.IDX().libros.filter((l) => l.t !== 'DC');
  const en = () => (M.en && A.libro(M.en.lib) ? M.en : null);
  const leido = (lib, c) => M.leidos[lib]?.[c] || 0;
  const cuantos = (l) => { let n = 0; for (let c = 1; c <= l.c; c++) if (leido(l.id, c)) n++; return n; };
  const total = () => libros().reduce((s, l) => s + cuantos(l), 0);
  const esAqui = (lib, c, v) => { const m = en(); return !!m && m.lib === lib && m.c === c && m.v === v; };
  const cita = (m) => A.refLarga(m.lib, m.c, m.v);
  const cuenta = (n) => `${n.toLocaleString('es-CO')} de ${TOTAL.toLocaleString('es-CO')} capítulos`;
  const parte = (n) => { const p = n / TOTAL * 100; return n && p < 1 ? 'menos del 1 %' : `${Math.floor(p)} %`; };
  const conDeshacer = (fn, alVolver) => { const antes = JSON.stringify(M); fn(); const bien = guardar(); return [bien, () => { M = JSON.parse(antes); guardar(); alVolver?.(); }]; };
  const decir = (bien, txt, deshacer) => (bien ? A.aviso(txt, 'Deshacer', deshacer) : A.aviso('No se pudo guardar en este aparato.'));
  const marcar = (lib, c, si = true) => { M.leidos[lib] ||= {}; if (si) M.leidos[lib][c] ||= Date.now(); else delete M.leidos[lib][c]; };

  /* ---------- En la hoja ---------- */
  function pintarCinta() {
    const hoja = $('#hoja'); hoja.querySelector('.cinta')?.remove();
    const m = en(); if (!m || m.lib !== S.libro || m.c !== S.cap) return;
    hoja.querySelector(`#v${m.v}`)?.before(el('p', { class: 'cinta' }, icono('bookmark-simple'), 'Tu marcador'));
  }
  function alternar(lib, c, v, alCambiar) {
    const quita = esAqui(lib, c, v), repinta = () => { pintarCinta(); alCambiar(); };
    const [bien, des] = conDeshacer(() => { M.en = quita ? null : { lib, c, v, f: Date.now() }; }, repinta);
    repinta(); decir(bien, quita ? 'Marcador quitado.' : `Marcador en ${A.refLarga(lib, c, v)}. Lo encuentras en Hoy.`, des);
  }
  // Al final del capítulo. El marcador pasa solo al siguiente si estaba en este capítulo o si aún no había.
  function botonLeido(lib, c, sig) {
    if (A.libro(lib).t === 'DC') return null;
    const caja = el('div', { class: 'cap-leido' });
    const pon = () => {
      const f = leido(lib, c);
      caja.replaceChildren(el('button', { class: 'btn btn-sec btn-ancho', type: 'button', 'aria-pressed': String(!!f), onclick: () => {
        let paso = false;
        const [bien, des] = conDeshacer(() => { marcar(lib, c, !f); const m = en(); if (!f && sig && A.libro(sig.lib).t !== 'DC' && (!m || (m.lib === lib && m.c === c))) { M.en = { lib: sig.lib, c: sig.c, v: 1, f: Date.now() }; paso = true; } }, () => { pon(); pintarCinta(); });
        pon(); pintarCinta(); caja.firstChild.focus({ preventScroll: true });
        const n = `${A.libro(lib).n} ${c}`;
        decir(bien, f ? `${n} ya no cuenta como leído.` : paso ? `${n} leído. Tu marcador pasó a ${A.libro(sig.lib).n} ${sig.c}.` : `${n} leído. Llevas ${cuenta(total())}.`, des);
      } }, icono(f ? 'check-circle' : 'check'), f ? `Leído el ${new Date(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}` : `Ya leí ${A.libro(lib).n} ${c}`));
    };
    pon(); return caja;
  }

  /* ---------- Lo leído en los planes también cuenta, si el día traía el capítulo entero ---------- */
  async function sumarPlanes(hechos) { // [[llave, cita, fecha]]
    let cambio = false;
    for (const [k, r, f] of hechos) {
      if (M.vistos[k]) continue;
      try {
        const x = A.partirRef(r), T = await A.textoLibro(A.baseDe(x.lib), x.lib), largo = T[x.c - 1]?.length || Infinity;
        if (x.v === 1 && (x.hasta || x.v) >= largo) { M.leidos[x.lib] ||= {}; M.leidos[x.lib][x.c] ||= f; }
        M.vistos[k] = 1; cambio = true;
      } catch { /* sin conexión: se suma la próxima vez */ }
    }
    if (cambio) guardar();
  }

  /* ---------- Pantalla «Dónde voy» ---------- */
  const barra = (n, t, dicho) => el('div', { class: 'avance', role: 'img', 'aria-label': dicho }, el('i', { style: `--p:${n / t}` }));
  const abrir = () => { const m = en(); return A.irA(m.lib, m.c, m.v); };
  const volver = (txt, fn) => el('button', { class: 'btn btn-txt', type: 'button', onclick: fn }, icono('arrow-left'), txt);
  const enTexto = () => { const m = en(), n = total(); return `${m ? `Voy en ${cita(m)}.` : 'Estoy leyendo la Biblia.'}${n ? ` Llevo ${cuenta(n)}.` : ''}\n¿Tú por dónde vas?\n\n${A.enlaceDe(...(m ? [m.lib, m.c, m.v] : []))}`; };
  async function mapa(ir) {
    const m = en(), n = total();
    const t = m ? await A.verso(A.baseDe(m.lib), m.lib, m.c, m.v).catch(() => '') : '';
    const grupo = (tit, k) => [el('h2', { class: 'tema-est', text: tit }), el('div', { class: 'rejilla libros-leidos' }, libros().filter((l) => l.t === k).map((l) => { const x = cuantos(l);
      return el('button', { type: 'button', class: x === l.c ? 'completo' : '', onclick: () => ir(l.id) }, el('span', { text: l.n }), el('small', {}, x === l.c ? icono('check') : null, x === l.c ? 'Completo' : `${x} de ${l.c}`), el('i', { class: 'raya', style: `--p:${x / l.c}`, 'aria-hidden': 'true' })); }))];
    return [volver('Hoy', () => ir(null)), el('h1', { class: 'titulo', text: 'Dónde voy' }),
      m ? [t ? el('figure', { class: 'lema-dia' }, el('blockquote', { text: t }), el('figcaption', { text: `Tu marcador: ${cita(m)}` })) : el('p', { class: 'parrafo', text: `Tu marcador: ${cita(m)}` }), el('button', { class: 'btn btn-pri btn-ancho', type: 'button', onclick: abrir }, `Seguir en ${cita(m)}`, icono('arrow-right'))]
        : el('p', { class: 'parrafo', text: 'Aún no tienes marcador. Toca un versículo mientras lees y luego «Marcador»: la app te guarda el lugar.' }),
      m ? null : el('button', { class: 'btn btn-pri btn-ancho', type: 'button', onclick: () => A.seguirLeyendo() }, 'Ir a leer', icono('arrow-right')),
      el('button', { class: 'btn btn-sec btn-ancho', type: 'button', onclick: () => A.enviarTexto(enTexto()) }, icono('share-network'), 'Contar por dónde voy'),
      el('p', { class: 'cuenta-leida' }, el('strong', { text: cuenta(n) }), ` leídos · ${parte(n)}`), barra(n, TOTAL, `${cuenta(n)} leídos`),
      el('p', { class: 'ayuda', text: 'Toca un libro para marcar los capítulos que ya leíste. Se guarda solo en este aparato.' }),
      grupo('Antiguo Testamento', 'AT'), grupo('Nuevo Testamento', 'NT')];
  }
  async function delLibro(lib, ir, repinta) {
    const l = A.libro(lib), n = cuantos(l), todo = n === l.c;
    return [volver('Dónde voy', () => ir('mapa')), el('h1', { class: 'titulo', text: l.n }), el('p', { class: 'cuenta-leida' }, el('strong', { text: `${n} de ${l.c}` }), l.c === 1 ? ' capítulo leído' : ' capítulos leídos'), barra(n, l.c, `${n} de ${l.c} capítulos leídos`),
      el('p', { class: 'ayuda', text: 'Toca un capítulo para marcarlo como leído. Otro toque lo quita.' }),
      el('div', { class: 'rejilla rejilla-num' }, Array.from({ length: l.c }, (_, i) => { const c = i + 1, si = !!leido(lib, c);
        return el('button', { type: 'button', class: si ? 'leido' : '', dataset: { c }, 'aria-pressed': String(si), 'aria-label': `Capítulo ${c}${si ? ', leído' : ''}`, onclick: () => { $('#aviso').hidden = true; marcar(lib, c, !si); if (!guardar()) A.aviso('No se pudo guardar en este aparato.'); repinta(`[data-c="${c}"]`); } }, String(c), si ? icono('check') : null); })),
      l.c > 1 ? el('button', { class: 'btn btn-sec btn-ancho todo-libro', type: 'button', onclick: () => { const [bien, des] = conDeshacer(() => { for (let c = 1; c <= l.c; c++) marcar(lib, c, !todo); }, () => repinta()); repinta(); decir(bien, todo ? `${l.n} quedó sin capítulos leídos.` : `${l.n} completo.`, des); } }, icono(todo ? 'x' : 'check'), todo ? 'Quitar lo leído de este libro' : 'Ya leí todo el libro') : null];
  }
  return { en, leido, total, cita, cuenta, esAqui, alternar, pintarCinta, botonLeido, sumarPlanes, mapa, delLibro, abrir, enTexto, hay: () => !!en() || total() > 0 };
}
