// Prueba de las piezas y las raíces ya generadas. Uso: node herramientas/armar-partes.test.mjs
// Necesita haber corrido antes: node herramientas/armar-partes.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIBROS, alinear, leerDerivacion, sinAcentos, strong } from './armar-partes.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = async (r) => JSON.parse(await readFile(join(RAIZ, r), 'utf8'));
const partes = {}, orig = {};
for (const id of Object.keys(LIBROS)) { partes[id] = await leer(`fuentes/extra/partes/${id}.json`); orig[id] = await leer(`app/data/orig/${id}.json`); }
const raices = await leer('fuentes/extra/raices.json');

let bien = 0, mal = 0;
const prueba = (nombre, fn) => { try { fn(); bien++; console.log('  bien', nombre); } catch (e) { mal++; console.log('  MAL ', nombre, '\n      ', e.message.split('\n').slice(0, 12).join('\n       ')); } };
// Piezas de la palabra del libro que se pronuncia así en ese versículo.
const piezas = (id, c, v, dicho) => { const i = orig[id][c - 1][v - 1].findIndex((w) => w[1] === dicho); assert.ok(i >= 0, `no está «${dicho}» en ${id} ${c}:${v}`); return partes[id][c - 1][v - 1][i]; };

console.log('Piezas');
prueba('Gn 1:1 bereshít = be (en) + reshít (principio)', () => assert.deepEqual(piezas('GEN', 1, 1, 'bereshít'), [['בְּ', 'be', 'en, con', null], ['רֵאשִׁית', 'reshít', 'comienzo, principio', 'H7225']]));
prueba('Gn 1:1 bará no tiene piezas', () => assert.equal(piezas('GEN', 1, 1, 'bará'), null));
prueba('Gn 1:1 hashamáyim = ha (los) + shamáyim', () => assert.deepEqual(piezas('GEN', 1, 1, 'hashamáyim').map((x) => x.slice(1)), [['ha', 'los / las', null], ['shamáyim', 'cielo, firmamento', 'H8064']]));
prueba('Gn 1:2 vehaárets = ve (y) + ha (la) + árets (tierra)', () => assert.deepEqual(piezas('GEN', 1, 2, 'vehaárets').map((x) => x.slice(1)), [['ve', 'y', null], ['ha', 'el / la', null], ['árets', 'tierra, país', 'H0776']]));
prueba('Sal 23:1 roí = pastor + mi', () => {
  const p = piezas('PSA', 23, 1, 'roí');
  assert.deepEqual(p.map((x) => x[1]), ['ro', 'í']);
  assert.deepEqual([p[0][3], p[1][3]], ['H7462', null]);
  assert.match(p[0][2], /pastor/); assert.match(p[1][2], /^mi\b/);
});
prueba('Sal 3 (el título corre la numeración) sigue alineado: benó = ben + ó', () => assert.deepEqual(piezas('PSA', 3, 1, 'benó').map((x) => [x[1], x[3]]), [['ben', 'H1121'], ['ó', null]]));
prueba('Is 7:14 Emanuel: las dos palabras o una, con su número H6005', () => assert.ok(orig.ISA[6][13].some((w) => w[2] === 'H6005')));
prueba('El Nombre con prefijo: la + YHVH', () => {
  const i = orig.PSA[2][7].findIndex((w) => w[1] === 'la-YHVH'); assert.ok(i >= 0);
  assert.deepEqual(partes.PSA[2][7][i].map((x) => x[1]), ['la', 'YHVH']);
});
prueba('Arameo: el artículo va al final (Dn 2:4 malká = malk + á)', () => {
  const todas = partes.DAN[1].flat().filter((p) => p && p[0][3] === 'H4430' && p.length === 2);
  assert.ok(todas.some((p) => p[1][2] === 'el / la'));
});
const corto = (p) => p && p.map((x) => x.slice(1));
prueba('1 S 6:3 mikém = de + ustedes: el número no se le pega al sufijo', () => assert.deepEqual(corto(piezas('1SA', 6, 3, 'mikém')), [['mi', 'de, desde', null], ['kém', 'ustedes', null]]));
prueba('Éx 4:2 mazé = ¿qué? + esto', () => assert.deepEqual(corto(piezas('EXO', 4, 2, 'mazé')), [['ma', '¿qué?', null], ['zé', 'esto, esta', 'H2088']]));
prueba('1 S 14:26 piv = pi (boca) + v (su): la «i» es de la raíz', () => assert.deepEqual(corto(piezas('1SA', 14, 26, 'piv')), [['pi', 'boca', 'H6310'], ['v', 'su, de él', null]]));
prueba('1 Cr 21:10 veesé = ve + esé, sin dejar muda la «y»', () => assert.deepEqual(piezas('1CH', 21, 10, 'veesé-').map((x) => x[1]), ['ve', 'esé']));
prueba('Ecl 4:10 veiló = y + ¡ay! + de + él', () => assert.deepEqual(piezas('ECC', 4, 10, 'veiló').map((x) => x[3]), [null, 'H0337', null, null]));
prueba('1 S 9:24 el artículo ante «sobre» no es pregunta; Jue 14:15 sí', () => {
  assert.equal(piezas('1SA', 9, 24, 'vehealéha')[1][2], 'el / la');
  assert.equal(partes.JDG[13][14].find((p) => p?.some((x) => x[3] === 'H3423'))[0][2], '¿acaso…?');
});
prueba('Dn 2: «kol» arameo no se parte en «como + l»', () => assert.ok(!partes.DAN.flat(2).some((p) => p?.some((x) => x[3] === 'H3606' && x[0].length <= 2))));

console.log('Raíces');
const de = (k) => raices[k].de;
prueba('Bet-el H1008 = H1004 (casa) + H0410 (Dios)', () => { assert.deepEqual(de('H1008'), ['H1004', 'H0410']); assert.equal(raices.H1008.tipo, 'compuesto'); });
prueba('Emanuel H6005 = H5973 (con) + H0410 (Dios); G1694 viene de él', () => { assert.deepEqual(de('H6005'), ['H5973', 'H0410']); assert.deepEqual(de('G1694'), ['H6005']); });
prueba('Yerushaláyim H3389 = H3384 + H7999, marcado dudoso', () => { assert.deepEqual(de('H3389'), ['H3384', 'H7999']); assert.equal(raices.H3389.dudoso, true); });
prueba('Melquisedec H4442 = H4428 (rey) + H6664 (justicia)', () => { assert.deepEqual(de('H4442'), ['H4428', 'H6664']); assert.deepEqual(raices.G3198.piezas, ['H4428', 'H6664']); });
prueba('Evangelio G2098 ← G2097 = G2095 (bien) + G0032 (mensajero)', () => { assert.deepEqual(de('G2098'), ['G2097']); assert.deepEqual(de('G2097'), ['G2095', 'G0032']); assert.deepEqual(raices.G2098.piezas, ['G2095', 'G0032']); });
prueba('Sinagoga G4864 ← G4863 = G4862 (con) + G0071 (llevar)', () => { assert.deepEqual(de('G4864'), ['G4863']); assert.deepEqual(raices.G4864.piezas, ['G4862', 'G0071']); });
prueba('ekbálo G1544 = G1537 (de, fuera) + G0906 (echar)', () => assert.deepEqual(de('G1544'), ['G1537', 'G0906']));
prueba('Raíz primaria: H7462 no viene de otra y tiene hijos', () => { assert.deepEqual(raices.H7462.de, []); assert.equal(raices.H7462.tipo, 'raíz primaria'); assert.ok(raices.H7462.hijos > 0); });
prueba('«or» no es un componente; «compare» tampoco', () => {
  assert.deepEqual(leerDerivacion('from H0001 or H0002;').de, ['H0001']);
  assert.deepEqual(leerDerivacion('a primitive root (compare H0003);'), { de: [], tipo: 'raíz primaria' });
});
prueba('una raíz primaria no viene de su propio derivado, y nadie da vueltas en círculo', () => {
  assert.deepEqual(de('H7650'), []); assert.deepEqual(de('H7651'), ['H7650']);
  for (const k of Object.keys(raices)) { const v = new Set(); let x = k; while (raices[x].de.length) { assert.ok(!v.has(x), `círculo en ${k}`); v.add(x); x = raices[x].de[0]; } }
});
prueba('Joacim H3079 = Jehová + levantar; H7619 = cautivo + Dios («A or B and C»)', () => { assert.deepEqual(de('H3079'), ['H3068', 'H6965']); assert.deepEqual(de('H7619'), ['H7617', 'H0410']); });
prueba('Benjamita H1145 viene de Benjamín, no de la palabra intercalada', () => assert.deepEqual(de('H1145'), ['H1144']));
prueba('erratas del griego: G3642 = poco + alma; Rahab y Enón vienen del hebreo', () => { assert.deepEqual(de('G3642'), ['G3641', 'G5590']); assert.deepEqual(de('G4460'), ['H7343']); assert.deepEqual(de('G0137'), ['H5869']); });
prueba('Todo número citado existe y «hijos» cuadra', () => {
  const n = {};
  for (const [k, r] of Object.entries(raices)) {
    assert.equal(strong(k), k);
    for (const d of r.de) { assert.ok(raices[d], `${k} cita ${d}`); n[d] = (n[d] || 0) + 1; }
    if (r.tipo === 'compuesto') assert.ok(r.de.length > 1, k);
  }
  for (const [k, r] of Object.entries(raices)) assert.equal(r.hijos || 0, n[k] || 0, k);
});

console.log('Los 39 libros');
let total = 0, con = 0;
const noSuma = [], formaMala = [], sinNada = [], sueltas = [], otroNumero = {};
prueba('misma forma que app/data/orig, dos piezas o más, formas bien hechas', () => {
  for (const id of Object.keys(LIBROS)) {
    assert.equal(partes[id].length, orig[id].length, id);
    orig[id].forEach((vs, c) => {
      assert.equal(partes[id][c].length, vs.length, `${id} ${c + 1}`);
      vs.forEach((ps, v) => {
        assert.equal(partes[id][c][v].length, ps.length, `${id} ${c + 1}:${v + 1}`);
        ps.forEach((w, i) => {
          total++;
          const p = partes[id][c][v][i];
          if (!p) return;
          con++;
          const aqui = `${id} ${c + 1}:${v + 1} ${w[0]}`;
          assert.ok(p.length > 1 && p.every((x) => x.length === 4 && x[0] && x[1] && (x[3] === null || /^H\d{4}$/.test(x[3]))), aqui);
          if (p.map((x) => x[1]).join('') !== w[1].replace(/-+$/, '').replace('-YHVH', 'YHVH')) noSuma.push(aqui);
          if (!sinAcentos(w[0]).startsWith(p.map((x) => x[0]).join(''))) formaMala.push(aqui);
          if (p.some((x) => !x[2])) sinNada.push(aqui);
          if (p.some((x) => / (?:m|f|mpl|fpl)$|[א-ת]/.test(x[2]) || /[^a-záéíóúYHV]/.test(x[1]))) sueltas.push(`${aqui} ${p.map((x) => x[2])}`);
          const r = p.filter((x) => x[3]);
          if (w[2] && r.length && !r.some((x) => x[3] === w[2])) otroNumero[w[2]] = (otroNumero[w[2]] || 0) + 1;
        });
      });
    });
  }
});
prueba('las piezas sumadas se leen igual que la palabra, siempre', () => assert.deepEqual(noSuma, []));
prueba('las piezas sumadas se escriben igual que la palabra, siempre', () => assert.deepEqual(formaMala, []));
prueba('ninguna pieza queda sin sentido', () => assert.deepEqual(sinNada, []));
prueba('sin abreviaturas de género sueltas («hermano m») ni letras hebreas en el sentido o la pronunciación', () => assert.deepEqual(sueltas, []));
prueba('la raíz abre la misma ficha que la palabra (menos de 250 excepciones revisadas a mano)', () => { const n = Object.values(otroNumero).reduce((a, b) => a + b, 0); assert.ok(n < 250, String(n)); });
prueba('cobertura: al menos 47% de las palabras tiene piezas', () => assert.ok(con / total > 0.47, `${con}/${total}`));
prueba('alinear() encuentra la diferencia mínima', () => assert.deepEqual(alinear(['a', 'b', 'c', 'd'], ['a', 'x', 'c', 'd']), [[0, 0], [2, 2], [3, 3]]));

console.log(`\n${bien} bien, ${mal} mal · ${con} palabras con piezas de ${total} (${(100 * con / total).toFixed(2)}%)`);
process.exitCode = mal ? 1 : 0;
