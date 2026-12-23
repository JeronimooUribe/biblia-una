// Audio de las palabras. Usa las voces que trae el aparato: no descarga nada y funciona sin conexión.
// Dos maneras de oír:
//   nativa: una voz hebrea o griega lee las letras originales (si el aparato la tiene);
//   es:     una voz en español lee la palabra tal como está escrita en la app.
// El griego de la Biblia no sonaba como el de hoy; por eso en «auto» el griego va con voz en español.
const sint = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
let voces = [];
const cargar = () => { try { voces = sint?.getVoices() || []; } catch { voces = []; } };
cargar();
try { sint?.addEventListener?.('voiceschanged', cargar); } catch { /* navegador viejo */ }

const de = (...pref) => { for (const p of pref) { const v = voces.find((x) => x.lang.toLowerCase().replace('_', '-').startsWith(p)); if (v) return v; } return null; };
const vozEs = () => de('es-co', 'es-us', 'es-mx', 'es-419', 'es-es', 'es');
const vozHe = () => de('he', 'iw');
const vozGr = () => de('el');

export const hayVoz = () => !!sint && typeof SpeechSynthesisUtterance !== 'undefined';
export const hayNativa = (idioma) => { cargar(); return !!(idioma === 'he' ? vozHe() : vozGr()); };

// Lo escrito para leer con los ojos no siempre lo lee bien una voz en español.
export function paraVozEs(t, espana = false) {
  return t.replace(/YHVH/g, 'yod, he, vav, he') // el Nombre se deletrea: la app no escoge una pronunciación
    .replace(/(^|[\s-])h/gi, '$1').replace(/th/gi, espana ? 'z' : 't').replace(/-/g, ' ')
    .trim();
}
const sinCantilacion = (t) => t.replace(/[֑-ֽ֯׀׃׆‍⁠]/g, '').replace(/־/g, ' ');

let turno = 0;
export function callar() { turno++; try { sint?.cancel(); } catch { /* sin voz */ } }

// piezas: [{ o: letras originales, s: como suena }]. alIr(i) avisa cuál está sonando; -1 al terminar.
export function decir(piezas, { idioma, modo = 'auto', lento = false, alIr = () => {}, tal = false }) {
  if (!hayVoz()) return Promise.reject(new Error('sin voz'));
  callar(); cargar();
  const mio = turno;
  const nativa = modo === 'es' ? null : idioma === 'he' ? vozHe() : modo === 'nativa' ? vozGr() : null;
  return new Promise((bien, mal) => {
    let i = 0;
    const sigue = () => {
      if (mio !== turno) { alIr(-1); bien(false); return; }
      if (i >= piezas.length) { alIr(-1); bien(true); return; }
      const k = i++, p = piezas[k];
      const texto = nativa && p.o && !/YHVH/.test(p.s || '') ? sinCantilacion(p.o) : tal ? p.s : paraVozEs(p.s || '', /^es.es/i.test(vozEs()?.lang || ''));
      if (!texto) { sigue(); return; }
      const u = new SpeechSynthesisUtterance(texto);
      const v = nativa && !/YHVH/.test(p.s || '') ? nativa : vozEs();
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-CO';
      u.rate = lento ? 0.5 : tal ? 0.95 : 0.85;
      u.onstart = () => { if (mio === turno) alIr(k); };
      u.onend = sigue;
      u.onerror = (e) => { if (mio !== turno || e.error === 'canceled' || e.error === 'interrupted') { alIr(-1); bien(false); } else { alIr(-1); mal(new Error(e.error || 'voz')); } };
      sint.speak(u);
    };
    sigue();
  });
}
