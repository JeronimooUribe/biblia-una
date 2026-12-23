// Planes de lectura: revisa planes/planes.json contra los textos y lo pasa a app/data/planes.json.
// Uso: node herramientas/armar-planes.mjs          arma
//      node herramientas/armar-planes.mjs --probar  solo revisa, y que lo publicado sea lo mismo
import { readFileSync, writeFileSync } from 'node:fs';
const de = (r) => new URL(`../${r}`, import.meta.url), lee = (r) => JSON.parse(readFileSync(de(r), 'utf8'));
const P = lee('planes/planes.json'), est = new Set(lee('app/data/estudios.json').estudios.map((e) => e.id)), mal = [];
const partes = (r) => { const [l, c, v] = r.split('.'), [a, b = a] = v.split('-').map(Number); return { l, c: +c, a, b }; };
const libros = {}; const texto = (ver, l) => (libros[ver + l] ||= lee(`app/data/v/${ver}/${l}.json`));
let dias = 0; const ids = new Set();
for (const p of P) {
  if (ids.has(p.id)) mal.push(`${p.id} repetido`); ids.add(p.id);
  if (!p.t || !p.d || !p.ico) mal.push(`${p.id}: falta título, descripción o ícono`);
  p.dias.forEach((d, i) => {
    dias++; const q = `${p.id} día ${i + 1}`, R = partes(d.r);
    for (const k of ['t', 'mira', 'piensa']) if (!d[k] || d[k].length > 190) mal.push(`${q}: ${k} falta o es muy largo`);
    if (!d.mira.includes('?') && !d.mira.includes('.')) mal.push(`${q}: «mira» sin pregunta`);
    if (d.est && !est.has(d.est)) mal.push(`${q}: el estudio ${d.est} no existe`);
    for (const [k, r] of [['lectura', d.r], ['versículo', d.m], ['pista', d.pista]]) {
      const x = partes(r);
      if (x.l !== R.l || x.c !== R.c || x.a < R.a || x.b > R.b) mal.push(`${q}: ${k} ${r} se sale de ${d.r}`);
      for (const ver of ['bes', 'rv1909', 'blm']) for (let v = x.a; v <= x.b; v++) if (!texto(ver, x.l)[x.c - 1]?.[v - 1] && k !== 'lectura') mal.push(`${q}: ${k} ${r}, ${ver} no trae el ${v}`);
    }
    const fin = texto('rv1909', R.l)[R.c - 1].length; if (R.b > fin) mal.push(`${q}: el capítulo termina en ${fin}`);
  });
}
if (process.argv.includes('--probar') && JSON.stringify(lee('app/data/planes.json')) !== JSON.stringify(P)) mal.push('app/data/planes.json no está al día: corre node herramientas/armar-planes.mjs');
console.log(`${P.length} planes, ${dias} días, ${mal.length} errores`);
if (mal.length) { console.log(mal.join('\n')); process.exitCode = 1; } else if (!process.argv.includes('--probar')) writeFileSync(de('app/data/planes.json'), JSON.stringify(P));
