// Historias y temas del buscador: revisa buscar/lugares.txt contra los textos y lo pasa a app/data/lugares.json.
// Uso: node herramientas/armar-lugares.mjs [--probar | --ver]
import { readFileSync, writeFileSync } from 'node:fs';
const de = (r) => new URL(`../${r}`, import.meta.url), lee = (r) => JSON.parse(readFileSync(de(r), 'utf8')), guardados = {};
const cap = (ver, l, c) => (guardados[ver + l] ||= lee(`app/data/v/${ver}/${l}.json`))[c - 1] || [];
const mal = [], sal = { historias: [], temas: [] }, plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); let en = null;
const cita = (r, q) => {
  const m = /^([A-Z0-9]{3})\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(r); if (!m) { mal.push(`${q}: cita mal escrita ${r}`); return r; }
  const [, l, c, a, b = a] = m; for (const v of [a, b]) for (const ver of ['bes', 'rv1909', 'blm']) if (!cap(ver, l, +c)[v - 1]) mal.push(`${q}: ${r}, ${ver} no trae el ${v}`);
  return a === b ? `${l}.${c}.${a}` : r;
};
for (const x of readFileSync(de('buscar/lugares.txt'), 'utf8').split(/\r?\n/)) {
  if (!x.trim() || x.startsWith('#')) continue; const s = /^\[(\w+)\]$/.exec(x); if (s) { en = s[1]; continue; }
  const [t, r, k] = x.split('|').map((y) => y.trim()), o = { t, k: plano(k || '').split(',').map((y) => y.trim()).filter(Boolean) };
  if (!t || !r || !k) { mal.push(`línea incompleta: ${x}`); continue; }
  if (sal[en].some((y) => y.t === t)) mal.push(`${t}: repetido`);
  const rr = r.split(/\s+/).map((y) => cita(y, t)); if (en === 'temas') { o.r = rr; if (rr.length < 3) mal.push(`${t}: van 3 pasajes o más`); } else o.r = rr[0]; sal[en].push(o);
  if (process.argv.includes('--ver')) for (const y of rr) { const [l, c, v] = y.split('.'), [a, b = a] = v.split('-'); console.log(`${t} · ${y} · ${en === 'temas' ? cap('bes', l, +c).slice(a - 1, b).join(' ').slice(0, 230) : cap('bes', l, +c)[a - 1].slice(0, 90)}`); }
}
if (process.argv.includes('--probar') && JSON.stringify(lee('app/data/lugares.json')) !== JSON.stringify(sal)) mal.push('app/data/lugares.json no está al día: corre node herramientas/armar-lugares.mjs');
console.log(`${sal.historias.length} historias, ${sal.temas.length} temas, ${mal.length} errores`);
if (mal.length) { console.log(mal.join('\n')); process.exitCode = 1; } else if (!process.argv.includes('--probar')) writeFileSync(de('app/data/lugares.json'), JSON.stringify(sal));
