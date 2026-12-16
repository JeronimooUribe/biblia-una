// Revisa un estudio contra los datos de la app. Uso: node herramientas/revisar-estudio.mjs estudios/borrador/x.json
//   node herramientas/revisar-estudio.mjs --ver JHN.3.3      muestra el versículo en todas las versiones y palabra por palabra
//   node herramientas/revisar-estudio.mjs --strong G0509     dónde sale esa palabra y cómo la tradujeron al inglés
import { readFileSync, existsSync } from 'node:fs';
const D = new URL('../app/data/', import.meta.url);
const lee = (r) => { const u = new URL(r, D); return existsSync(u) ? JSON.parse(readFileSync(u, 'utf8')) : null; };
const IDX = lee('indice.json'), V = IDX.versiones;
const partir = (r) => { const m = /^([A-Z0-9]{3})\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(r); if (!m) return null; return { l: m[1], c: +m[2], v: +m[3] }; };
const texto = (ver, x) => { const v = V.find((y) => y.id === ver); if (!v) return null; const T = v.grupo ? lee(`v/${v.grupo}/${x.l}.json`)?.[ver] : lee(`v/${ver}/${x.l}.json`); return T?.[x.c - 1]?.[x.v - 1] || ''; };
const palabras = (x) => lee(`orig/${x.l}.json`)?.[x.c - 1]?.[x.v - 1] || [];
const [a, b] = process.argv.slice(2);
if (a === '--ver') {
  const x = partir(b); if (!x) throw new Error('cita así: JHN.3.3');
  for (const v of V) { const t = texto(v.id, x); if (t) console.log(`${v.id.padEnd(10)} ${t}`); }
  for (const w of palabras(x)) console.log('   ', w[0], '|', w[1], '|', w[2], '|', w[3], '|', w[5]);
} else if (a === '--strong') {
  const d = lee(`conc/${b.slice(0, 2)}.json`)?.[b], e = lee(`lex/${b[0]}.json`)?.[b]; console.log(b, e?.slice(0, 3).join(' | '));
  if (d) { console.log(d.r.length, 'veces:', d.t.map(([g, n]) => `${g} (${n})`).join(', ')); let p = 0; console.log(d.r.slice(0, 400).map((x, i) => { p += x; return `${IDX.libros[Math.floor(p / 1e6) - 1].id}.${Math.floor(p / 1e3) % 1e3}.${p % 1e3}=${d.t[d.k[i]][0]}`; }).join('; ')); }
} else {
  const e = JSON.parse(readFileSync(a, 'utf8')), m = [];
  for (const k of ['id', 't', 'd', 'pasos', 'lecturas', 'chocan', 'pregunta']) if (!e[k]) m.push(`falta ${k}`);
  if (!(e.pasos?.length >= 3 && e.pasos.length <= 6)) m.push('debe tener de 3 a 6 pasos');
  if (!(e.lecturas?.length >= 2 && e.lecturas.length <= 5)) m.push('debe tener de 2 a 5 lecturas');
  for (const [i, p] of (e.pasos || []).entries()) {
    if (!p.t || !Array.isArray(p.x) || !p.x.length) m.push(`paso ${i + 1}: falta t o x`);
    if (p.x?.join(' ').length > 620) m.push(`paso ${i + 1}: texto de ${p.x.join(' ').length} letras, máximo 620`);
    for (const c of p.p || []) {
      const x = partir(c.r); if (!x) { m.push(`cita mal escrita ${c.r}`); continue; }
      if (!c.v?.length) m.push(`${c.r}: sin versiones`);
      for (const v of c.v || []) if (!texto(v, x)) m.push(`${c.r}: la versión ${v} no tiene ese versículo`);
      if (c.f && !(c.v || []).some((v) => texto(v, x).includes(c.f))) m.push(`${c.r}: la frase f no está tal cual en el pasaje`);
      if (!c.f) for (const v of c.v || []) if (texto(v, x).length > 600) m.push(`${c.r}: ${v} tiene ${texto(v, x).length} letras; elegir la frase f`);
      for (const s of c.w || []) if (!palabras(x).some((w) => w[2] === s)) m.push(`${c.r}: no tiene la palabra ${s}`);
    }
  }
  for (const l of e.lecturas || []) for (const k of ['q', 'a', 'x', 'f', 'c']) if (!l[k]) m.push(`lectura «${l.q}»: falta ${k}`);
  const todo = JSON.stringify(e); if (/—|[\u0370-\u03FF\u0590-\u05FF\u1F00-\u1FFF]/.test(todo)) m.push('lleva raya larga o letras hebreas/griegas: escribir como suena en español');
  console.log(m.length ? m.join('\n') : 'estudio bien'); process.exitCode = m.length ? 1 : 0;
}
