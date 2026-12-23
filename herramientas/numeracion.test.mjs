// Vigila que ninguna versión quede corrida: el versículo N de cada una debe hablar de lo mismo.
import { readFileSync, readdirSync } from 'node:fs';
const lee = (r) => JSON.parse(readFileSync(new URL(`../app/data/${r}`, import.meta.url), 'utf8'));
const llano = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const raices = (t) => new Set((llano(t).match(/[a-zñ]{4,}/g) || []).map((x) => x.slice(0, 4)));
const comunes = (a, b) => { const x = raices(a), y = raices(b); let n = 0; for (const w of x) if (y.has(w)) n++; return n; };
const fallas = [];
const medir = (nombre, lib, A, testigos) => A.forEach((c, i) => {
  let racha = 0, peor = 0;
  c.forEach((t, j) => {
    const v = (d) => testigos.reduce((s, T) => s + comunes(t, T[i]?.[j + d]), 0);
    const q = v(0), p = Math.max(v(-1), v(1)); racha = p > q ? racha + 1 : q > p ? 0 : racha; peor = Math.max(peor, racha);
  });
  if (peor >= 5) fallas.push(`${nombre} ${lib} ${i + 1} (${peor} seguidos)`);
});
for (const f of readdirSync(new URL('../app/data/orig/', import.meta.url))) {
  const lib = f.slice(0, -5), O = { ...lee(`v/otros/${f}`), bes: lee(`v/bes/${f}`) }, A = lee(`v/antiguas/${f}`), R = lee(`v/rv1909/${f}`), B = lee(`v/blm/${f}`);
  medir('rv1909', lib, R, [A.rv1865, B]); medir('rv1865', lib, A.rv1865, [R, B]); medir('sev', lib, A.sev, [A.rv1865, B]); medir('ta1884', lib, A.ta1884, [A.rv1865, B]);
  medir('bes', lib, O.bes, [B, R]); medir('ylt', lib, A.ylt, [O.kjv, O.bsb]); medir('bsb', lib, O.bsb, [O.kjv, A.ylt]);
  if (O.vul) medir('vul', lib, O.vul, [A.rv1865, A.ta1884]);
  for (const x of ['scio1797', 'rv1858']) if (A[x]) medir(x, lib, A[x], [A.rv1865, R]);
  for (const x of ['murdock', 'etheridge']) if (A[x]) medir(x, lib, A[x], [O.kjv, A.ylt]);
}
// Versículos ancla: capítulos donde el latín o el griego traen otra numeración u otro orden.
const ANCLAS = [['vul', 'JHN', 6, 71, 'Judam'], ['vul', 'JON', 1, 17, 'piscem'], ['vul', 'MRK', 9, 1, 'regnum'], ['vul', 'PSA', 44, 22, 'occisionis'], ['vul', 'GEN', 50, 26, 'Mortuus'],
  ['lxx', '1KI', 21, 1, 'ναβουθ'], ['lxx', 'NUM', 26, 15, 'γαδ'], ['lxx', 'NUM', 1, 24, 'γαδ'], ['lxx', 'PRO', 31, 1, 'βασιλε'], ['lxx', 'JER', 31, 31, 'διαθηκην'], ['lxx', 'ISA', 8, 14, 'λιθου'], ['lxx', 'PRO', 30, 19, 'οδ']];
for (const [ver, lib, c, v, w] of ANCLAS) { const t = lee(`v/otros/${lib}.json`)[ver]?.[c - 1]?.[v - 1]; if (!llano(t).includes(llano(w))) fallas.push(`${ver} ${lib} ${c}:${v} no trae «${w}»: ${(t || '').slice(0, 60)}`); }
if (fallas.length) { console.log(fallas.join('\n')); process.exitCode = 1; } else console.log('numeración: todas las versiones cuadran');
