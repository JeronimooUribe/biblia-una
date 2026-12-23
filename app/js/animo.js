// «¿Cómo estás hoy?»: la persona escoge, y salen tres pasajes de a uno y una oración. Lo que escoge no se guarda en ninguna parte.
import { hayVoz } from './voz.js';
export function crearAnimo(A) {
  const { el, icono } = A;
  let D = null, cual = null, paso = 0;
  const partes = (r) => { const x = A.partirRef(r); return { ...x, hasta: x.hasta || x.v }; };
  const boton = (txt, fn, clase, antes, despues) => el('button', { class: clase, type: 'button', onclick: fn }, antes ? icono(antes) : null, txt, despues ? icono(despues) : null);
  const ayuda = () => el('div', { class: 'cuida' }, el('p', { text: 'Leer acompaña, pero no reemplaza hablar con alguien. Si piensas en hacerte daño o estás en peligro, llama ya a emergencias. En Colombia es el 123.' }),
    el('p', {}, 'Para hablar con alguien en Colombia, gratis y a toda hora: ', el('a', { href: 'tel:106', text: 'línea 106' }), '. En otro país: ', el('a', { href: 'https://findahelpline.com/es', target: '_blank', rel: 'noopener', text: 'findahelpline.com' }), '.'));
  async function elegir(ir) {
    D ||= await A.traer('animo.json');
    return [boton('Hoy', () => ir('hoy'), 'btn btn-txt', 'arrow-left'), el('h1', { class: 'titulo', text: '¿Cómo estás hoy?' }), el('p', { class: 'ayuda', text: 'Escoge lo que más se parezca. No se guarda ni lo ve nadie.' }),
      el('div', { class: 'animos' }, D.map((m) => boton(m.n, () => { cual = m; paso = 0; ir('animoVer'); }, 'btn btn-sec')))];
  }
  async function ver(ir) {
    if (!cual) return elegir(ir);
    const m = cual, n = m.p.length, fin = paso === n, mover = (k) => { paso = k; return ir('animoVer'); };
    const cab = [boton('Escoger otra', () => ir('animo'), 'btn btn-txt', 'arrow-left'), el('p', { class: 'paso', text: `${m.n} · Paso ${paso + 1} de ${n + 1}` })];
    const pie = (txt, fn, ic = 'arrow-right') => el('div', { class: 'pie-cap' }, paso ? boton('Atrás', () => mover(paso - 1), 'btn btn-sec', 'arrow-left') : null, boton(txt, fn, 'btn btn-pri', null, ic));
    if (fin) return [cab, el('h1', { class: 'titulo', text: 'Una oración, si quieres' }), el('p', { class: 'lectura-dia oracion', text: m.ora }), m.cuida ? ayuda() : null, pie('Terminar', () => { cual = null; ir('hoy'); }, 'check')];
    const { r, x } = m.p[paso], y = partes(r), v = A.baseDe(y.lib);
    const t = (await A.legibles(await Promise.all(Array.from({ length: y.hasta - y.v + 1 }, (_, k) => A.verso(v, y.lib, y.c, y.v + k))), v)).filter(Boolean).join(' ');
    const cita = `${A.refLarga(y.lib, y.c, y.v)}${y.hasta > y.v ? '-' + y.hasta : ''}`;
    return [cab, el('h1', { class: 'titulo', text: cita }), el('figure', { class: 'lema-dia' }, el('blockquote', { text: t })), hayVoz() ? el('div', { class: 'fila-voz' }, A.botonLeer('Escuchar', [t, x], () => {})) : null,
      el('p', { class: 'parrafo', text: x }), paso ? null : el('p', { class: 'ayuda', text: 'Las notas se escribieron con IA a partir del texto. No las ha revisado un pastor ni un psicólogo.' }), !paso && m.cuida ? ayuda() : null,
      el('div', { class: 'pila' }, boton('Leer el capítulo completo', () => A.irDesde('¿Cómo estás hoy?', () => A.volverA('animoVer'), y.lib, y.c, y.v), 'btn btn-sec btn-ancho', 'book-open'), boton('Compartir', () => A.compartir(y.lib, y.c, y.v), 'btn btn-sec btn-ancho', 'share-network')),
      pie('Seguir', () => mover(paso + 1))];
  }
  return { elegir, ver, ayuda, atras: () => { if (!paso) return false; paso--; return true; } };
}
