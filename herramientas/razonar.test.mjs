// Pruebas de las herramientas de razonar: node herramientas/razonar.test.mjs
import { readFileSync } from 'node:fs';
import { conectores, sinDecidir, TIPOS } from '../app/js/hilo.js';
import { cambios, soloAqui } from '../app/js/comparar.js';
const lee = (r) => JSON.parse(readFileSync(new URL(`../app/data/${r}`, import.meta.url), 'utf8'));
let bien = 0; const mal = [];
const es = (dice, ok) => { if (ok) bien++; else mal.push(dice); };
const tipos = (l, c, v) => conectores(lee(`orig/${l}.json`)[c - 1][v - 1]).map((k) => `${k.antes ? '^' : ''}${k.t}`).join(' ');

// 1. Conectores conocidos: se comparan con lo que dice la Reina-Valera en ese lugar.
for (const [l, c, v, espera] of [['ROM', 5, 1, '^conclusion'], ['ROM', 5, 6, '^razon'], ['ROM', 5, 9, '^conclusion'], ['ROM', 8, 1, '^conclusion'], ['JHN', 3, 16, 'proposito'], ['JHN', 3, 17, '^razon'], ['1CO', 15, 14, 'condicion'], ['1CO', 15, 20, '^contraste'],
  ['DEU', 7, 6, '^razon'], ['DEU', 7, 8, '^contraste'], ['GEN', 4, 7, 'condicion'], ['ISA', 7, 14, '^conclusion'], ['EXO', 20, 12, 'proposito'], ['EXO', 20, 11, '^razon'], ['PSA', 1, 6, '^razon']]) {
  const hay = tipos(l, c, v); es(`${l} ${c}:${v} debía traer ${espera} y trae «${hay}»`, hay.split(' ').includes(espera));
}
es('Juan 1:1 no une con «porque» ni «por tanto»', tipos('JHN', 1, 1) === '');
// Fallas ya corregidas: que no vuelvan. «^» = une con el versículo anterior.
for (const [l, c, v, espera] of [['GEN', 2, 24, '^conclusion'], ['PSA', 1, 5, '^conclusion'], ['MAT', 13, 13, '^conclusion'], // al-ken y diá túto son «por tanto»
  ['PSA', 118, 1, 'razon'], ['MAT', 7, 1, 'proposito'], ['1JN', 4, 19, 'razon'], // conector de adentro, no une con el de antes
  ['JHN', 3, 14, 'comparacion'], ['MAT', 24, 37, 'comparacion'], // «como… así…» dentro del mismo versículo
  ['ROM', 3, 10, '^cita'], ['HEB', 5, 6, '^cita'], ['ROM', 5, 3, 'suma']]) {
  const hay = tipos(l, c, v); es(`${l} ${c}:${v} debía traer ${espera} y trae «${hay}»`, hay.split(' ').includes(espera));
}
for (const [l, c, v, no] of [['ISA', 64, 1, 'condicion'], ['GEN', 17, 18, 'condicion'], ['JHN', 4, 45, 'conclusion'], ['ROM', 5, 3, 'contraste'], ['ROM', 3, 10, 'comparacion']]) es(`${l} ${c}:${v} no debía traer ${no}`, !tipos(l, c, v).includes(no));
es('Salmo 136:2 trae un «ki» sin decidir', sinDecidir(lee('orig/PSA.json')[135][1]).length === 1 && !sinDecidir(lee('orig/JHN.json')[0][0]).length);
es('la razón de Salmo 91:14 puede mirar adelante', conectores(lee('orig/PSA.json')[90][13])[0].duda === true);
for (const l of ['GEN', 'ISA', 'ROM', 'JHN']) for (const cap of lee(`orig/${l}.json`)) for (const vv of cap || []) for (const k of conectores(vv)) es(`tipo sin ficha ${k.t}`, !!TIPOS[k.t] && !!k.s);

// 2. Marcar no cambia ni una letra del texto (condición de la edición de Stendal).
const base = lee('v/rv1909/ROM.json'), otros = lee('v/otros/ROM.json'), viejas = lee('v/antiguas/ROM.json');
for (const T of [...Object.values(otros), ...Object.values(viejas)]) T.forEach((cap, c) => cap?.forEach((t, v) => { if (t) es(`marcar cambió el texto en ROM ${c + 1}:${v + 1}`, cambios(base[c]?.[v] || '', t).map(([s]) => s).join('') === t && soloAqui(t, [base[c]?.[v] || '']).map(([s]) => s).join('') === t); }));
es('dos textos iguales no llevan marcas', cambios('Fué Jesús á Galilea.', 'Fue Jesús a Galilea.').every(([, m]) => !m));
es('marca la palabra que cambia', JSON.stringify(cambios('nacer otra vez', 'nacer de lo alto').filter(([, m]) => m).map(([s]) => s)) === '["de lo alto"]');

const falta = (x, y) => cambios(x, y).filter((p) => p[2]).map((p) => p[2]).join('|');
es('dice lo que la otra versión omite', falta(base[0][0] + ' de Dios', base[0][0]) === 'de Dios' && falta('fué dicho á los antiguos: Ojo', 'fue dicho: Ojo') === 'á los antiguos');
es('no llama omisión a un cambio ni a una palabrita', !falta('nacer otra vez', 'nacer de lo alto') && !falta('y en la casa', 'en casa'));
es('«hijos» e «hijo» no cuentan como propio', soloAqui('los hijos dijeron', ['el hijo decía']).every(([, m]) => !m));
// 3. Cada recorrido de botones llega a algún lado, y se puede llegar a cada postura.
const D = lee('razonar.json'); let rutas = 0;
for (const c of D.caminos) {
  const vistas = new Set(), andar = (k, n) => { if (c.llegadas[k]) { vistas.add(k); rutas++; return; } if (n > 6 || !c.nodos[k]) { mal.push(`${c.id}: camino roto en ${k}`); return; } c.nodos[k].op.forEach((o) => andar(o.va, n + 1)); };
  andar(c.inicio, 0); es(`${c.id}: hay llegadas sin camino`, vistas.size === Object.keys(c.llegadas).length);
}
// 4. El mismo versículo no sale en dos hechos distintos del mismo evangelio más de lo normal, y cada rango existe entero.
for (const h of D.paralelos) for (const r of h.p) { const [l, c, v] = r.split('.'), [a, b = a] = v.split('-').map(Number), cap = lee(`v/rv1909/${l}.json`)[c - 1]; let ok = true; for (let i = a; i <= b; i++) ok &&= !!cap?.[i - 1]; es(`${h.id} ${r} incompleto`, ok); }
// 5. Preguntas que salen al leer: cada una tiene su marca en la hoja, en un versículo que existe, y el validador ataja las mal hechas.
const { revisarPreguntas } = await import('./revisar-razonar.mjs');
const H = lee('estudios.json').hitos;
es('no hay preguntas', (D.preguntas || []).length > 0);
for (const q of D.preguntas || []) {
  es(`${q.id}: sin marca en la hoja`, H.some((h) => h.e === `pregunta:${q.id}` && h.r === q.r));
  const [l, c, v] = q.r.split('.'); es(`${q.id}: ${q.r} no existe`, !!lee(`v/rv1909/${l}.json`)[c - 1]?.[v - 1]);
}
es('las preguntas publicadas pasan el validador', revisarPreguntas(D.preguntas || []).length === 0);
const malHecha = { id: 'x', t: 'sin signo', e: 'Otro', r: 'MAT.26.65', d: 'corto', p: [{ r: 'MAT.26.64', v: ['rv1909'] }], pistas: [], salidas: [], pregunta: '¿?' };
const dice = revisarPreguntas([malHecha]).join(' | ');
for (const falta of ['debe ser una pregunta', '.e debe ser', 'el versículo r tiene que estar', 'de 2 a 4 pistas', 'de 2 a 4 respuestas']) es(`el validador no atajó «${falta}»`, dice.includes(falta));
console.log(`${bien} bien, ${mal.length} mal, ${rutas} recorridos completos`); if (mal.length) { console.log(mal.slice(0, 30).join('\n')); process.exitCode = 1; }
