// Devocionales y «¿Cómo estás hoy?»: revisa devocionales/*.json contra los textos y los pasa a app/data/.
// Uso: node herramientas/armar-devocionales.mjs            arma
//      node herramientas/armar-devocionales.mjs --probar   solo revisa, y que lo publicado sea lo mismo
//      node herramientas/armar-devocionales.mjs --videos   además pregunta a YouTube si cada video sigue en pie (necesita internet)
import { readFileSync, writeFileSync } from 'node:fs';
const de = (r) => new URL(`../${r}`, import.meta.url), lee = (r) => JSON.parse(readFileSync(de(r), 'utf8'));
const D = lee('devocionales/devocionales.json'), I = lee('app/data/indice.json').libros, mal = [], ya = new Set();
const hay = (l, c, v) => ['bes', 'rv1909', 'blm'].every((ver) => lee(`app/data/v/${ver}/${l}.json`)[c - 1]?.[v - 1]);
D.forEach((d, i) => {
  const q = `${i + 1} «${d.t}»`, [l, c, v] = d.r.split('.'), [a, b = a] = v.split('-').map(Number);
  for (let k = a; k <= b; k++) if (!hay(l, +c, k)) mal.push(`${q}: ${d.r} no está en las tres traducciones`);
  for (const k of ['t', 'hoy', 'ora']) if (!d[k] || d[k].length > 190) mal.push(`${q}: ${k} falta o es muy largo`);
  if (d.x?.length !== 2 || d.x.some((x) => x.length > 340)) mal.push(`${q}: van dos párrafos cortos`);
  if (!/^[\w-]{11}$/.test(d.v) || !(d.s > 0)) mal.push(`${q}: video sin código o duración`);
  for (const k of [d.v, d.r, d.t]) { if (ya.has(k)) mal.push(`${q}: ${k} repetido`); ya.add(k); }
  for (const [, n, cc, vv, ww] of [d.x.join(' '), d.hoy].join(' ').matchAll(/((?:\d )?[A-ZÉ][a-zé]+) (\d+):(\d+)(?:-(\d+))?/g)) { const x = I.find((y) => y.n === n); if (!x || !hay(x.id, +cc, +vv) || (ww && !hay(x.id, +cc, +ww))) mal.push(`${q}: la cita ${n} ${cc}:${vv} no existe`); }
});
const M = lee('devocionales/animo.json');
for (const m of M) {
  if (ya.has(m.id) || !m.n || !m.ora || m.ora.length > 190) mal.push(`ánimo ${m.id}: repetido, sin nombre o sin oración`); ya.add(m.id);
  if (m.p?.length !== 3) mal.push(`ánimo ${m.id}: van tres pasajes`);
  for (const { r, x } of m.p) { const [l, c, v] = r.split('.'), [a, b = a] = v.split('-').map(Number); for (let k = a; k <= b; k++) if (!hay(l, +c, k)) mal.push(`ánimo ${m.id}: ${r} no está en las tres traducciones`); if (!x || x.length > 190) mal.push(`ánimo ${m.id}: ${r} sin nota o muy larga`); }
}
if (process.argv.includes('--videos')) await Promise.all(D.map(async (d) => { const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${d.v}`, { signal: AbortSignal.timeout(15000) }).catch(() => null), j = r?.ok && await r.json(); if (!j || j.author_name !== 'Ministerios Nuestro Pan Diario') mal.push(`«${d.t}»: el video ${d.v} no responde o no es de Nuestro Pan Diario`); }));
if (process.argv.includes('--probar') && JSON.stringify(lee('app/data/devocionales.json')) !== JSON.stringify(D)) mal.push('app/data/devocionales.json no está al día: corre node herramientas/armar-devocionales.mjs');
if (process.argv.includes('--probar') && JSON.stringify(lee('app/data/animo.json')) !== JSON.stringify(M)) mal.push('app/data/animo.json no está al día');
console.log(`${D.length} devocionales, ${M.length} estados de ánimo, ${mal.length} errores`);
if (mal.length) { console.log(mal.join('\n')); process.exitCode = 1; } else if (!process.argv.includes('--probar')) { writeFileSync(de('app/data/devocionales.json'), JSON.stringify(D)); writeFileSync(de('app/data/animo.json'), JSON.stringify(M)); }
