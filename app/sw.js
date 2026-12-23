// Deja la app y lo ya leído disponibles sin conexión.
// Cambiar VERSION al publicar cualquier cambio: el código y los índices salen de esa caché, completos y de la misma versión.
// Cambiar TEXTOS solo si cambió algo en data/v, orig, conc, lex o ref: borra lo leído y lo vuelve a bajar.
const VERSION = 'una-v27', TEXTOS = 'una-textos-1';
const BASE = ['./', 'index.html', 'css/app.css', 'css/letras.css', 'fuentes/iconos.woff2', 'fuentes/figtree-latin.woff2', 'fuentes/literata-latin.woff2', 'js/nombre.js', 'js/plan.js', 'js/marcador.js', 'js/devocional.js', 'js/animo.js', 'js/recordatorio.js', 'js/respaldo.js', 'js/buscar.js', 'js/buscador.js', 'js/compartir.js', 'js/aparato.js', 'js/app.js', 'js/ia.js', 'js/reglas-ia.js', 'js/voz.js', 'js/hilo.js', 'js/comparar.js', 'js/razonar.js', 'js/pasaje.js', 'js/pron-hebreo.js', 'js/pron-griego.js', 'manifest.webmanifest', 'icono.svg', 'icono-192.png', 'data/indice.json', 'data/planes.json', 'data/devocionales.json', 'data/animo.json', 'data/lugares.json', 'data/estudios.json', 'data/razonar.json'];
const RUTAS = new Set(BASE.map((u) => new URL(u, self.registration.scope).pathname));
// Textos bíblicos, letras e íconos: no cambian entre versiones.
const esTexto = (url) => url.origin !== location.origin || (url.pathname.includes('/data/') && !RUTAS.has(url.pathname));
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const textos = await caches.open(TEXTOS);
    for (const k of await caches.keys()) {
      if (k === VERSION || k === TEXTOS || !k.startsWith('una-')) continue;
      if (/^una-v\d+$/.test(k)) { // lo que la persona ya había leído pasa a la versión nueva
        const vieja = await caches.open(k);
        for (const q of await vieja.keys()) if (esTexto(new URL(q.url)) && !(await textos.match(q))) { const r = await vieja.match(q); if (r) await textos.put(q, r); }
      }
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const texto = esTexto(new URL(e.request.url));
  e.respondWith((async () => {
    const cache = await caches.open(texto ? TEXTOS : VERSION), guardado = await cache.match(e.request, { ignoreSearch: !texto });
    if (guardado) return guardado;
    const r = await fetch(e.request);
    if (r.ok || r.type === 'opaque') cache.put(e.request, r.clone()).catch(() => { /* sin espacio: se sigue leyendo en línea */ });
    return r;
  })());
});
