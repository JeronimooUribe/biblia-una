// Lo que depende del teléfono: instalar la app y dejar la Biblia guardada para leer sin internet.
import { NOMBRE, enlaceDe } from './nombre.js';

export function crearAparato(A) {
  const { el, icono, $ } = A;
  let pedir = null, alCambiar = () => {};
  const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const dentroDeOtra = /FBAN|FBAV|Instagram|Line\/|; wv\)/.test(navigator.userAgent); // abierta dentro de otra app: ahí no se puede instalar
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedir = e; alCambiar(); });
  addEventListener('appinstalled', () => { pedir = null; A.aviso('Instalada. Ya está en la pantalla de tu celular.'); alCambiar(); });
  const pasos = () => (dentroDeOtra ? ['Toca los tres puntos o el botón de compartir de esta ventana.', `Escoge «Abrir en ${ios ? 'Safari' : 'Chrome'}».`, 'Ahí vuelve a tocar «Instalar en el celular».']
    : ios ? ['Abre esta página en Safari y toca Compartir, el cuadro con la flecha hacia arriba. Si no lo ves, toca primero los tres puntos.', 'Baja y toca «Agregar a inicio».', 'Toca «Agregar». Desde ahí la abres como cualquier app.']
      : ['Toca los tres puntos del navegador, arriba o abajo a la derecha.', 'Toca «Instalar app» o «Agregar a la pantalla principal».', 'Confirma con «Instalar».']);
  async function instalar() {
    if (pedir) { const p = pedir; pedir = null; await p.prompt(); await p.userChoice.catch(() => {}); alCambiar(); return; }
    $('#instalarCuerpo').replaceChildren(...[el('ol', { class: 'pasos' }, pasos().map((t) => el('li', { text: t }))), el('p', { class: 'ayuda', text: 'Es gratis, no pide cuenta y casi no ocupa espacio. Instálala antes de escribir notas: en iPhone, lo escrito en Safari no pasa solo a la app instalada. Si ya escribiste, guarda una copia en «Mis notas» y recupérala allá.' }),
      dentroDeOtra ? el('button', { class: 'btn btn-sec btn-ancho', type: 'button', onclick: () => A.copiar(enlaceDe(), 'Enlace copiado') }, icono('copy'), 'Copiar el enlace') : null].filter(Boolean));
    if (!ios) $('#instalarCuerpo .ayuda').textContent = 'Es gratis, no pide cuenta y casi no ocupa espacio.';
    A.abrirPanel('#panelInstalar');
  }
  const fila = (hacer) => (instalada() ? null : hacer('device-mobile', 'Instalar en el celular', `${NOMBRE} queda como una app, con su ícono`, instalar));

  /* Sin internet: baja los 66 libros de la traducción que la persona usa (cerca de 1,5 MB) a la misma caché de la app. */
  const est = { v: 'nada', p: 0, ver: null }; let caja = null;
  const decir = () => {
    if (!caja) return;
    const [ic, t] = { lista: ['cloud-check', `Lista para leer sin internet: ${A.version(est.ver)?.n}.`], va: ['download-simple', `Guardando la Biblia para leer sin internet… ${Math.round(est.p * 100)} %`], falla: ['wifi-slash', 'Falta guardar una parte para leer sin internet.'], pide: ['download-simple', 'Guarda la Biblia para leer sin internet (cerca de 1,5 MB).'] }[est.v] || [];
    caja.hidden = !t; if (!t) return;
    const deja = est.v === 'falla' || est.v === 'pide';
    caja.replaceChildren(...[icono(ic), el('span', { text: t }), deja ? el('button', { class: 'btn btn-txt', type: 'button', text: est.v === 'pide' ? 'Guardar' : 'Reintentar', onclick: () => guardar(true) }) : null].filter(Boolean));
  };
  let andando = null;
  async function guardar(ya = false) {
    if (!('serviceWorker' in navigator) || !('caches' in window) || !navigator.serviceWorker.controller && !(await registrado())) return;
    const v = A.version(A.S.base), ver = v && !v.grupo ? v.id : 'bes'; // las demás vienen en archivos grandes: se guardan a medida que se leen
    if (andando === ver) return; andando = ver;
    try {
      const nombre = (await caches.keys()).find((k) => k.startsWith('una-textos')), c = await caches.open(nombre || 'una-textos-1');
      const rutas = A.IDX().libros.filter((l) => l.t !== 'DC').map((l) => `data/v/${ver}/${l.id}.json`), faltan = [];
      for (const r of rutas) if (!(await c.match(r))) faltan.push(r);
      Object.assign(est, { ver, v: 'lista', p: 1 });
      if (faltan.length) {
        if (!ya && navigator.connection?.saveData) { est.v = 'pide'; decir(); return; }
        let hechos = rutas.length - faltan.length, mal = 0; est.v = 'va'; est.p = hechos / rutas.length; decir();
        await Promise.all(Array.from({ length: 4 }, async () => { while (faltan.length) { const r = faltan.shift(); try { await c.add(r); est.p = ++hechos / rutas.length; } catch { mal++; } if (andando === ver) decir(); } }));
        est.v = mal ? 'falla' : 'lista';
      }
      decir(); navigator.storage?.persist?.().catch(() => {}); // que el teléfono no borre las notas para hacer espacio
    } catch { est.v = 'falla'; decir(); } finally { andando = null; }
  }
  const registrado = () => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 15000))]);
  return { fila, instalar, guardar, alCambiar: (fn) => { alCambiar = fn; }, estado: () => { caja = el('p', { class: 'sin-red', role: 'status' }); decir(); return caja; } };
}
