// Compartir un versículo: como imagen, como texto con enlace, o copiado. El texto va tal cual, sin cambiarle nada.
import { NOMBRE, enlaceDe } from './nombre.js';

const W = 1080, H = 1350;
const ESTILOS = { papel: { n: 'Claro', fondo: '#ffffff', tinta: '#1d1c1a', apoyo: '#5c5a56', marca: '#c8352c' }, noche: { n: 'Oscuro', fondo: '#1f1e1c', tinta: '#f1eee7', apoyo: '#b8b4aa', marca: '#e0786e' } };
function dibujar(lienzo, { texto, cita, version, estilo }) {
  const c = lienzo.getContext('2d'), E = ESTILOS[estilo], izq = 112, ancho = W - izq * 2;
  lienzo.width = W; lienzo.height = H;
  c.fillStyle = E.fondo; c.fillRect(0, 0, W, H);
  c.fillStyle = E.marca; for (let i = 0; i < 6; i++) c.fillRect(W - 28, 176 + i * 104, 28, 64); // las pestañas de la Biblia, como en la app
  c.textBaseline = 'alphabetic';
  let tam = 104, lineas;
  for (;; tam -= 4) { // la letra más grande con la que cabe entero
    c.font = `400 ${tam}px Literata, Georgia, serif`; lineas = []; let l = '';
    for (const p of texto.split(/\s+/)) { const x = l ? `${l} ${p}` : p; if (c.measureText(x).width > ancho && l) { lineas.push(l); l = p; } else l = x; }
    lineas.push(l); if (lineas.length * tam * 1.38 <= H - 580 || tam <= 28) break;
  }
  const alto = lineas.length * tam * 1.38; let y = Math.max(176, (H - 200 - alto) / 2) + tam;
  c.fillStyle = E.tinta; for (const l of lineas) { c.fillText(l, izq, y); y += tam * 1.38; }
  c.fillStyle = E.marca; c.font = '600 48px Figtree, sans-serif'; c.fillText(cita, izq, y + 40);
  c.fillStyle = E.apoyo; c.font = '400 32px Figtree, sans-serif'; c.fillText(version, izq, y + 92);
  c.fillText(`${NOMBRE} · Biblia de estudio, gratis`, izq, H - 124); c.fillText(enlaceDe().replace(/^https:\/\/|\/$/g, ''), izq, H - 80);
}
export function crearCompartir(A) {
  const { el, icono, $ } = A, cuerpo = $('#compartirCuerpo');
  let estilo = A.guardado.leer('una:tarjeta', 'papel'); if (!ESTILOS[estilo]) estilo = 'papel';
  // El menú de compartir del teléfono; si no hay, WhatsApp.
  async function enviar(que) {
    const txt = await Promise.resolve(que).catch(() => null); if (!txt) { A.aviso('No se pudo traer el texto. Revisa la conexión.'); return; }
    if (navigator.share) { try { await navigator.share({ text: txt }); A.cerrarPanel(); return; } catch (e) { if (e.name === 'AbortError') return; } }
    window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
  }
  function bajar(f) { const a = el('a', { href: URL.createObjectURL(f), download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }
  async function entregar(f) { // «enviado», «bajado» o null si la persona lo cerró
    try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return 'enviado'; } } catch (e) { if (e.name === 'AbortError') return null; }
    bajar(f); return 'bajado';
  }
  async function abrir(lib, c, v) {
    const ver = A.baseDe(lib), T = await A.textoLibro(ver, lib).catch(() => null);
    if (!T) { A.aviso('No se pudo traer el versículo. Revisa la conexión.'); return; }
    const cap = await A.legibles(T[c - 1] || [], ver); let hasta = v, archivo = null, turno = 0;
    const datos = () => ({ texto: cap.slice(v - 1, hasta).filter(Boolean).join(' '), cita: `${A.libro(lib).n} ${c}:${v}${hasta > v ? '-' + hasta : ''}`, version: A.version(ver).n, estilo });
    const enTexto = () => { const d = datos(); return `${d.texto}\n${d.cita} (${d.version})\n\nLéelo aquí: ${enlaceDe(lib, c, v)}`; };
    const lienzo = el('canvas', { class: 'tarjeta', role: 'img' }), num = el('output', {}), menos = el('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Un versículo menos', onclick: () => { hasta--; pon(); } }, icono('minus')), mas = el('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Un versículo más', onclick: () => { hasta++; pon(); } }, icono('plus'));
    const tonos = el('div', { class: 'opciones en-fila', role: 'group', 'aria-label': 'Color de la imagen' }, Object.entries(ESTILOS).map(([k, e]) => el('button', { class: 'opcion', type: 'button', dataset: { k }, onclick: () => { estilo = k; A.guardado.poner('una:tarjeta', k); pon(); } }, icono('check-circle'), el('span', { text: e.n }))));
    const pon = async () => {
      const t = ++turno; archivo = null; num.textContent = hasta - v + 1; menos.disabled = hasta <= v; mas.disabled = hasta >= Math.min(cap.length, v + 5);
      for (const b of tonos.children) b.setAttribute('aria-pressed', String(b.dataset.k === estilo));
      await Promise.all([document.fonts.load('400 60px Literata'), document.fonts.load('600 40px Figtree'), document.fonts.load('400 40px Figtree')]).catch(() => {});
      if (t !== turno) return;
      const d = datos(); dibujar(lienzo, d); lienzo.setAttribute('aria-label', `Imagen con ${d.cita}`);
      lienzo.toBlob((b) => { if (b && t === turno) archivo = new File([b], `${d.cita.replace(/[^\p{L}\d]+/gu, '-')}.png`, { type: 'image/png' }); }, 'image/png');
    };
    const imagen = async () => {
      if (!archivo) { A.aviso('La imagen se está armando. Toca otra vez.'); return; }
      try {
        if (navigator.canShare?.({ files: [archivo] })) { await navigator.share({ files: [archivo], text: enTexto() }); A.cerrarPanel(); return; }
      } catch (e) { if (e.name === 'AbortError') return; }
      bajar(archivo);
      A.aviso('Imagen guardada en Descargas.');
    };
    const texto = () => enviar(enTexto());
    const puede = !!navigator.canShare;
    cuerpo.replaceChildren(lienzo, el('div', { class: 'perilla' }, el('span', { text: 'Versículos' }), menos, num, mas), tonos,
      el('div', { class: 'pila' }, el('button', { class: 'btn btn-pri btn-ancho', type: 'button', onclick: imagen }, icono(puede ? 'share-network' : 'download-simple'), puede ? 'Enviar imagen' : 'Descargar imagen'),
        el('button', { class: 'btn btn-sec btn-ancho', type: 'button', onclick: texto }, icono('whatsapp-logo'), 'Enviar texto con enlace'),
        el('button', { class: 'btn btn-txt', type: 'button', onclick: () => A.copiar(enTexto(), 'Versículo copiado') }, icono('copy'), 'Copiar')));
    A.abrirPanel('#panelCompartir'); cuerpo.scrollTop = 0; pon();
  }
  return { abrir, enviar, bajar, entregar };
}
