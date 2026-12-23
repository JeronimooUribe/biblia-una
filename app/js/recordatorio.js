// Recordatorio diario: lo pone la persona en el calendario de su teléfono. La app no manda avisos ni guarda datos de nadie.
const GUARDA = 'una:recordar', z = (n) => String(n).padStart(2, '0');
export function crearRecordatorio(A) {
  const { el, icono } = A;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const leer = () => { const h = A.guardado.leer(GUARDA, {})?.h; return /^\d\d:\d\d$/.test(h) ? h : null; };
  const bonita = (h) => { const [a, b] = h.split(':').map(Number); return `${a % 12 || 12}:${z(b)} ${a < 12 ? 'a. m.' : 'p. m.'}`; };
  function cuando(h) { // la próxima vez que sea esa hora, y diez minutos después
    const [a, b] = h.split(':').map(Number), d = new Date(); d.setHours(a, b, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1);
    const f = (x) => `${x.getFullYear()}${z(x.getMonth() + 1)}${z(x.getDate())}T${z(x.getHours())}${z(x.getMinutes())}00`;
    return [f(d), f(new Date(+d + 6e5))];
  }
  const TITULO = `Leer en ${A.NOMBRE}`, google = (h) => { const u = new URL('https://calendar.google.com/calendar/render'); for (const [k, v] of Object.entries({ action: 'TEMPLATE', text: TITULO, dates: cuando(h).join('/'), recur: 'RRULE:FREQ=DAILY', details: `Abrir: ${A.enlaceDe()}` })) u.searchParams.set(k, v); return u.href; };
  const ics = (h) => { const [a, b] = cuando(h); return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Neri//ES', 'BEGIN:VEVENT', `UID:neri-diario-${Date.now()}@neri`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${a}`, `DTEND:${b}`, 'RRULE:FREQ=DAILY', `SUMMARY:${TITULO}`, `DESCRIPTION:Abrir: ${A.enlaceDe()}`, `URL:${A.enlaceDe()}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${TITULO}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'); };
  function abrir() {
    const antes = leer(), hora = el('input', { type: 'time', id: 'horaAviso', required: '' }); hora.value = antes || '07:00';
    const poner = (fn) => () => { if (!hora.value) { A.aviso('Escoge una hora.'); hora.focus(); return; } fn(hora.value); A.guardado.poner(GUARDA, { h: hora.value }); A.cerrarPanel(); A.aviso('Falta un paso: toca «Guardar» en tu calendario.'); A.repintarHoy(); };
    const conGoogle = poner((h) => window.open(google(h), '_blank', 'noopener')), conOtro = poner((h) => A.bajar(new File([ics(h)], 'recordatorio-neri.ics', { type: 'text/calendar' })));
    A.panelExtra('Recordatorio diario', [el('label', { class: 'etq', for: 'horaAviso', text: '¿A qué hora quieres leer?' }), hora,
      el('p', { class: 'ayuda', text: `Queda en el calendario de tu ${ios ? 'iPhone' : 'celular'}, todos los días. Para quitarlo, bórralo allá.${antes ? ' Si ya lo habías puesto, borra primero el anterior.' : ''}` }),
      el('div', { class: 'pila' }, el('button', { class: 'btn btn-pri btn-ancho', type: 'button', onclick: ios ? conOtro : conGoogle }, icono('bell'), ios ? 'Ponerlo en mi calendario' : 'Ponerlo en Google Calendar'),
        el('button', { class: 'btn btn-txt', type: 'button', text: ios ? 'Uso Google Calendar' : 'Uso otro calendario', onclick: ios ? conGoogle : conOtro }))]);
  }
  const fila = (hacer) => { const h = leer(); return hacer('bell', 'Recordatorio diario', h ? `Escogiste las ${bonita(h)} Toca para cambiarlo` : 'Que tu calendario te avise a la hora que quieras', abrir); };
  return { fila, abrir, hay: () => !!leer(), ics, google };
}
