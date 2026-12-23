// Devocional de hoy: el mismo para todos según la fecha. Tres pasos cortos: leer, ver el video y orar. Son 31 y vuelven a empezar.
import { hayVoz } from './voz.js';
const GUARDA = 'una:devocional', PASOS = ['Lee', 'Mira', 'Ora'];
export function crearDevocional(A) {
  const { el, icono } = A;
  const mio = Object.assign({ hechos: {}, i: null, paso: 0, f: '' }, A.guardado.leer(GUARDA, {}));
  const guardar = () => A.guardado.poner(GUARDA, mio);
  let D = null; const traer = async () => (D ||= await A.traer('devocionales.json'));
  const fecha = () => { const h = new Date(); return `${h.getFullYear()}-${h.getMonth() + 1}-${h.getDate()}`; };
  const deHoy = () => { const h = new Date(); return Math.floor(Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()) / 864e5) % D.length; };
  const partes = (r) => { const x = A.partirRef(r); return { ...x, hasta: x.hasta || x.v }; };
  const cita = (r) => { const x = partes(r); return `${A.refLarga(x.lib, x.c, x.v)}${x.hasta > x.v ? '-' + x.hasta : ''}`; };
  const texto = async (r) => { const x = partes(r), ver = A.baseDe(x.lib); return (await A.legibles(await Promise.all(Array.from({ length: x.hasta - x.v + 1 }, (_, k) => A.verso(ver, x.lib, x.c, x.v + k))), ver)).filter(Boolean).join(' '); };
  const boton = (txt, fn, clase, antes, despues) => el('button', { class: clase, type: 'button', onclick: fn }, antes ? icono(antes) : null, txt, despues ? icono(despues) : null);
  const minutos = (s) => (s < 90 ? '1 minuto y medio' : `${Math.round(s / 60)} minutos`);
  const listo = (i) => mio.hechos[i] === fecha();

  async function fila(hacer, ir) { // la entrada en Hoy
    await traer(); const i = deHoy(), d = D[i];
    return hacer('sun', 'Devocional de hoy', listo(i) ? `${d.t} · Ya lo hiciste` : `${d.t}. Un texto corto y un video de ${minutos(d.s)}`, () => { abrir(i); ir('devo'); });
  }
  function abrir(i) { if (mio.i !== i || mio.f !== fecha()) mio.paso = 0; mio.i = i; mio.f = fecha(); guardar(); }
  const video = (d) => {
    const caja = el('div', { class: 'video' });
    const poner = () => {
      if (!navigator.onLine) { A.aviso('El video necesita internet. Puedes seguir sin verlo.'); return; }
      A.callar();
      caja.replaceChildren(el('iframe', { src: `https://www.youtube-nocookie.com/embed/${d.v}?autoplay=1&rel=0&playsinline=1&hl=es`, title: `Video: ${cita(d.r)}`, allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', referrerpolicy: 'strict-origin-when-cross-origin' }));
      caja.firstChild.focus();
    };
    caja.append(el('button', { class: 'video-poner', type: 'button', onclick: poner }, icono('play'), el('strong', { text: 'Ver el video' }), el('small', { text: `${cita(d.r)} · ${minutos(d.s)}` })));
    return caja;
  };
  async function pantalla(ir) {
    await traer(); if (mio.i == null || !D[mio.i]) abrir(deHoy());
    const i = mio.i, d = D[i], x = partes(d.r), p = mio.paso, mover = (n) => { mio.paso = n; guardar(); return ir('devo'); };
    const cab = [boton('Hoy', () => ir('hoy'), 'btn btn-txt', 'arrow-left'), el('p', { class: 'paso', text: `Devocional · Paso ${Math.min(p, 2) + 1} de 3 · ${PASOS[Math.min(p, 2)]}` })];
    const pie = (txt, fn, ic = 'arrow-right') => el('div', { class: 'pie-cap' }, p ? boton('Atrás', () => mover(p - 1), 'btn btn-sec', 'arrow-left') : null, boton(txt, fn, 'btn btn-pri', null, ic));
    if (p === 0) {
      const t = await texto(d.r);
      return [cab, el('h1', { class: 'titulo', text: d.t }), el('figure', { class: 'lema-dia' }, el('blockquote', { text: t }), el('figcaption', { text: cita(d.r) })),
        hayVoz() ? el('div', { class: 'fila-voz' }, A.botonLeer('Escuchar', [t, ...d.x], () => {})) : null,
        d.x.map((y) => el('p', { class: 'parrafo', text: y })),
        el('p', { class: 'ayuda', text: 'Escrito con IA a partir del versículo. No lo ha revisado un pastor ni un experto: compáralo con el texto.' }),
        boton('Leer el capítulo completo', () => A.irDesde('el devocional', () => A.volverA('devo'), x.lib, x.c, null), 'btn btn-sec btn-ancho', 'book-open'), pie('Seguir', () => mover(1))];
    }
    if (p === 1) return [cab, el('h1', { class: 'titulo', text: 'Un video sobre el mismo versículo' }), video(d),
      el('p', { class: 'ayuda', text: 'Es de Ministerios Nuestro Pan Diario y se ve desde YouTube. Dice lo que piensan ellos, no la app. Si sale la marca «IA», es que usaron inteligencia artificial en el video. Gasta datos.' }),
      el('a', { class: 'btn btn-txt', href: `https://www.youtube.com/watch?v=${d.v}`, target: '_blank', rel: 'noopener' }, icono('export'), 'Abrirlo en YouTube'), pie('Seguir', () => mover(2))];
    return [cab, el('h1', { class: 'titulo', text: 'Para hoy' }), el('p', { class: 'parrafo', text: d.hoy }), el('h2', { class: 'tema-est', text: 'Una oración, si quieres' }), el('p', { class: 'lectura-dia oracion', text: d.ora }),
      boton('Compartir el devocional', () => A.enviarTexto(texto(d.r).then((t) => `*${d.t}*\n\n${t}\n${cita(d.r)}\n\n${d.x.join('\n\n')}\n\nPara hoy: ${d.hoy}\n\nMás en ${A.NOMBRE}: ${A.enlaceDe(x.lib, x.c, x.v)}`)), 'btn btn-sec btn-ancho', 'share-network'),
      pie('Terminar', () => { mio.hechos[i] = fecha(); mio.paso = 0; guardar(); ir('hoy').then(() => (A.recordatorio().hay() ? A.aviso('Devocional terminado. Mañana hay otro.', 'Ver los demás', () => ir('devos')) : A.aviso('Devocional terminado. Mañana hay otro.', 'Recordármelo', () => A.recordatorio().abrir()))); }, 'check')];
  }
  async function lista(ir) {
    await traer(); const h = deHoy();
    return [boton('Hoy', () => ir('hoy'), 'btn btn-txt', 'arrow-left'), el('h1', { class: 'titulo', text: 'Devocionales' }), el('p', { class: 'ayuda', text: `Son ${D.length}, uno por día. Al terminar vuelven a empezar.` }),
      el('ul', { class: 'lista lista-est' }, D.map((_, k) => (h - k + D.length) % D.length).map((i, k) => el('li', {}, el('button', { class: 'fila-btn con-icono', type: 'button', onclick: () => { abrir(i); ir('devo'); } }, el('span', { class: 'fila-txt' }, el('strong', { text: D[i].t }), el('small', { text: `${k ? '' : 'Hoy · '}${cita(D[i].r)}${mio.hechos[i] ? ' · Leído' : ''}` })), icono('caret-right')))))];
  }
  const atras = () => { if (!mio.paso) return false; mio.paso--; guardar(); return true; };
  return { fila, hoyListo: async () => { await traer(); return listo(deHoy()); }, pantalla, lista, atras };
}
