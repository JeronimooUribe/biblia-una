// Revisa una traducción al español de un libro fuera del canon contra su texto en inglés.
// Uso: node herramientas/revisar-libro.mjs ENO            (fuentes/extra/libros/ENO.es.json)
//      node herramientas/revisar-libro.mjs ENO 1 54 tramos/ENO.1.json
import { readFileSync } from 'node:fs';
const D = new URL('../fuentes/extra/libros/', import.meta.url), lee = (f) => JSON.parse(readFileSync(new URL(f, D), 'utf8'));
const [, , id, desde = 1, hasta, archivo = `${id}.es.json`] = process.argv;
const en = lee(`${id}.en.json`).slice(desde - 1, hasta || undefined), es = lee(archivo), malas = [];
if (en.length !== es.length) malas.push(`capítulos: inglés ${en.length}, español ${es.length}`);
const n = (t) => (t || '').split(/\s+/).filter(Boolean).length;
en.forEach((c, i) => {
  const cap = +desde + i, e = es[i] || [];
  if (c.length !== e.length) malas.push(`${cap}: ${c.length} versículos en inglés, ${e.length} en español`);
  c.forEach((t, j) => {
    const x = e[j] || '', r = n(x) / Math.max(1, n(t));
    if (t && !x.trim()) malas.push(`${cap}:${j + 1} vacío`);
    else if (n(t) > 8 && (r < 0.6 || r > 1.7)) malas.push(`${cap}:${j + 1} largo raro (${n(t)} → ${n(x)} palabras)`);
    if (/\b(the|and|which|shall|unto|with|from)\b/i.test(x)) malas.push(`${cap}:${j + 1} quedó inglés`);
  });
});
console.log(malas.length ? malas.join('\n') : `${id}: traducción completa, ${es.flat().length} versículos`);
process.exitCode = malas.length ? 1 : 0;
