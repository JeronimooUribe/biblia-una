// Pruebas de la copia: recuperar suma, no borra ni pisa textos, y repetirla no cambia nada. Uso: node herramientas/respaldo.test.mjs
import { armar, abrirCopia, juntar, contar } from '../app/js/respaldo.js';
let bien = 0; const mal = [], es = (dice, ok) => { if (ok) bien++; else mal.push(dice); }, j = JSON.stringify;
const A = { 'una:notas': { 'JHN.3.16': { c: 'amarillo', n: '', t: 5 }, 'GEN.1.1': { c: '', n: 'Mi nota del celular nuevo', t: 9 }, 'PSA.1.1': { c: '', n: 'Sí', t: 1 } },
  'una:plan': { plan: 'luz', hechos: { luz: { 0: 10 } }, resp: { 'luz.0': { x: 'respuesta nueva', f: 3 } }, dia: 0, paso: 2 }, 'una:marcador': { en: { lib: 'MRK', c: 2, v: 1, f: 20 }, leidos: { MRK: { 1: 7 } }, vistos: {} },
  'una:razonar': { caminos: {}, choques: { q: { v: 'si', texto: 'No', r: [1] } }, preguntas: {}, marcar: false }, 'una:pasajes': { p1: { lib: 'JHN', c: 1, d: 1, h: 5, paso: 3, r: { a: 'la luz brilla' } } }, 'una:devocional': { hechos: { 3: '2026-12-23' }, i: 3, paso: 1, f: 'x' } };
const B = { 'una:notas': { 'JHN.3.16': { c: '', n: 'Dios amó primero', t: 2 }, 'GEN.1.1': { c: 'verde', n: 'Mi nota del celular viejo', t: 4 }, 'ROM.8.1': { c: 'azul', n: '', t: 1 }, 'PSA.1.1': { c: '', n: 'Simple', t: 1 } },
  'una:plan': { plan: 'otro', hechos: { luz: { 0: 4, 1: 5 }, otro: { 0: 1 } }, resp: { 'luz.0': { x: 'respuesta vieja', f: 1 }, 'luz.1': { x: 'dos', f: 1 } }, dia: 1, paso: 0 }, 'una:estudios': { e1: { paso: 4, texto: 'concluyo esto', t: 1 } },
  'una:marcador': { en: { lib: 'REV', c: 21, v: 1, f: 8 }, leidos: { MRK: { 1: 3, 2: 4 }, REV: { 20: 1 } }, vistos: { 'luz.0': 1 } }, 'una:razonar': { choques: { q: { v: 'no', texto: 'Sí', r: [1, 2, 3] } }, preguntas: { z: { v: 1 } } },
  'una:pasajes': { p1: { lib: 'JHN', c: 1, d: 1, h: 5, paso: 6, r: { a: 'otra idea distinta' } }, p2: { lib: 'ROM', r: {} } }, 'una:devocional': { hechos: { 2: '2026-12-22' } } };
const leer = (D) => (k, def) => D[k] ?? def, ida = (D) => abrirCopia(j(armar(leer(D)))), copia = ida(B), antes = j(A), R = juntar(A, copia.datos), N = R['una:notas'];
es('la copia vuelve igual', j(copia.datos) === j(Object.fromEntries(Object.entries(armar(leer(B)).datos))));
es('no cambia lo que recibe', j(A) === antes);
es('conserva el resaltado y suma la nota', N['JHN.3.16'].c === 'amarillo' && N['JHN.3.16'].n === 'Dios amó primero');
es('dos notas distintas quedan las dos', N['GEN.1.1'].n.includes('nuevo') && N['GEN.1.1'].n.includes('viejo') && N['PSA.1.1'].n.includes('Sí') && N['PSA.1.1'].n.includes('Simple'));
es('trae lo que no estaba', !!N['ROM.8.1'] && !!R['una:estudios'].e1 && !!R['una:pasajes'].p2 && !!R['una:razonar'].preguntas.z);
es('el plan en curso no cambia', R['una:plan'].plan === 'luz' && R['una:plan'].paso === 2);
es('suma los días y respuestas', j(R['una:plan'].hechos.luz) === '{"0":10,"1":5}' && !!R['una:plan'].hechos.otro && /nueva[^]*vieja/.test(R['una:plan'].resp['luz.0'].x) && R['una:plan'].resp['luz.1'].x === 'dos');
es('queda el marcador más reciente', R['una:marcador'].en.lib === 'MRK' && Object.keys(R['una:marcador'].leidos.MRK).length === 2 && !!R['una:marcador'].leidos.REV);
es('las dos razones quedan', R['una:razonar'].choques.q.texto.includes('No') && R['una:razonar'].choques.q.texto.includes('Sí') && R['una:razonar'].marcar === false);
es('dos versiones de un estudio quedan las dos', Object.values(R['una:pasajes']).some((x) => x.r.a === 'la luz brilla') && Object.values(R['una:pasajes']).some((x) => x.r.a === 'otra idea distinta'));
es('devocionales de los dos', Object.keys(R['una:devocional'].hechos).length === 2);
es('repetir la copia no cambia nada', j(juntar(R, copia.datos)) === j(R));
es('la copia propia no cambia nada', j(juntar(A, ida(A).datos)) === j(juntar(A, {})));
const V = juntar({}, copia.datos); es('en un celular nuevo llega completa', Object.keys(B).every((k) => k in V) && V['una:plan'].plan === 'otro' && V['una:notas']['GEN.1.1'].n === B['una:notas']['GEN.1.1'].n);
const V2 = juntar({ 'una:plan': { plan: 'luz', hechos: { luz: {} }, resp: {}, dia: 0, paso: 0 } }, copia.datos); es('recién instalada toma el plan de la copia', V2['una:plan'].plan === 'otro' && V2['una:plan'].dia === 1);
for (const [q, t] of [['vacío', ''], ['nulo', null], ['otro texto', 'hola'], ['otro json', '{"a":1}'], ['lista', '[]'], ['datos mal', '{"app":"neri-copia","datos":[]}']]) es(`rechaza ${q}`, abrirCopia(t) === null);
const X = abrirCopia('{"app":"neri-copia","version":1,"datos":{"una:notas":{"__proto__":{"malo":1},"GEN.1.2":{"n":"x"}},"otra":{"a":1},"una:prefs":{"tema":"x"}}}');
es('solo entran las claves conocidas', Object.keys(X.datos).join() === 'una:notas' && !('malo' in juntar({}, X.datos)['una:notas']) && {}.malo === undefined);
es('avisa si la copia es de una versión futura', abrirCopia('{"app":"neri-copia","version":2,"datos":{}}').nueva === true);
es('cuenta en singular y plural', contar({ 'una:marcador': { leidos: { MRK: { 1: 1 } } } })[0] === '1 capítulo leído' && contar(copia.datos)[0].startsWith('4 versículos') && contar({}).length === 0);
console.log(`copia: ${bien} bien, ${mal.length} mal`); if (mal.length) { console.log(mal.join('\n')); process.exitCode = 1; }
