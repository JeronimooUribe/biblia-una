// Lleva la Vulgata y la Septuaginta a la numeración de la app usando la tabla de equivalencias
// de Copenhagen Alliance (versification-specification, datos CC BY-SA 4.0).
// Cada tabla dice a qué versículo del «original» corresponde uno propio; se cruza con la de la King James.
const abrir = (r) => { const p = /^(\w+) (\d+):(\d+)(?:-(\d+))?$/.exec(r); if (!p) return []; const [, lib, c, a, b] = p; return Array.from({ length: (b || a) - a + 1 }, (_, i) => [lib, +c, +a + i]); };
const clave = (x) => `${x[0]} ${x[1]}:${x[2]}`;
export function cruce(tabla, comun) { // → Map «LIB c:v» de la versión → [«LIB c:v» comunes]
  const aOrg = (t) => { const m = new Map(); for (const [k, v] of Object.entries(t.mappedVerses)) { const A = abrir(k), B = abrir(v); if (B.length) A.forEach((x, i) => { const l = m.get(clave(x)) || []; l.push(clave(B[Math.min(i, B.length - 1)])); m.set(clave(x), l); }); } return m; };
  const ida = aOrg(tabla), vuelta = new Map();
  for (const [k, l] of aOrg(comun)) for (const o of l) vuelta.set(o, [...(vuelta.get(o) || []), k]);
  const comunDe = new Set([...aOrg(comun).keys()]);
  return (lib, c, v) => (ida.get(`${lib} ${c}:${v}`) || [`${lib} ${c}:${v}`]).flatMap((o) => vuelta.get(o) || (comunDe.has(o) ? [] : [o]));
}
export function porTabla(lib, caps, aComun, cuantos, ver = '') { // cuantos[c-1] = versículos del capítulo en la numeración común
  const sal = cuantos.map((n) => Array(n).fill(''));
  caps.forEach((c, ci) => c.forEach((t, vi) => {
    if (!t) return;
    const otro = OTRO_ORDEN[ver]?.[`${lib} ${ci + 1}`]?.(vi + 1), v9 = otro ? otro[1] || vi + 1 : 0;
    const [destino] = otro ? [`${lib} ${otro[0]}:${v9}`] : aComun(lib, ci + 1, vi + 1); if (!destino) return;
    const [, l, dc, dv] = /^(\w+) (\d+):(\d+)$/.exec(destino);
    if (l !== lib || sal[dc - 1]?.[dv - 1] === undefined) return;
    sal[dc - 1][dv - 1] = `${sal[dc - 1][dv - 1]} ${t}`.trim();
  }));
  return sal;
}

// Donde la fuente trae otro orden y la tabla no lo dice. Revisado a ojo contra Brenton en inglés y la King James (14-dic-2026).
// 'LIB capítulo de la fuente': versículo de la fuente → [capítulo, versículo] común
const en = (c, f) => (v) => [c, f(v)];
const lista = (c, vv) => (v) => [c, vv[v - 1]];
export const OTRO_ORDEN = {
  vul: { 'JON 2': (v) => (v === 1 ? [1, 17] : [2, v - 1]) },
  lxx: {
    'LEV 8': en(8, (v) => (v < 19 ? v : v < 29 ? v + 1 : v === 29 ? 30 : v)),
    'NUM 1': en(1, (v) => (v < 24 || v > 37 ? v : v < 36 ? v + 2 : v - 12)), // Gad va después de Benjamín
    'NUM 26': en(26, (v) => (v < 15 || v > 47 ? v : v < 24 ? v + 4 : v < 28 ? v - 9 : v < 32 ? v + 16 : v - 4)), // otro orden de tribus
    'NUM 27': en(27, (v) => (v > 3 && v < 8 ? v + 1 : v)),
    '1KI 7': lista(7, [13, 14, 15, 16, 17, 18, 21, 19, 20, 23, 24, 26, 25, 27, 28, 29, 30, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 47, 46, 48, 49, 50, 51, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12]), // el palacio va al final
    '1KI 20': (v) => [21, v], '1KI 21': (v) => [20, v], // la viña de Nabot va antes
    'PRO 24': (v) => (v < 35 ? [24, v] : v < 54 ? [30, v - 20] : [31, v - 53]),
    'EZK 7': lista(7, [1, 2, 6, 7, 8, 9, 3, 4, 5]),
    'EZK 42': en(42, (v) => ({ 18: 19, 19: 18 }[v] || v)),
  },
};
// Capítulos que se toman de la tabla aunque el número de versículos ya cuadrara.
export const REHACER = { vul: [], lxx: ['EXO 20', 'LEV 8', 'NUM 1', 'NUM 26', 'NUM 27', '1KI 7', '1KI 20', '1KI 21', 'EZK 7', 'EZK 42'] };
// El tabernáculo va tan reordenado que no se puede poner versículo frente a versículo sin engañar.
export const FUERA = { vul: ['EXO 39'], lxx: ['EXO 36', 'EXO 37', 'EXO 38', 'EXO 39'] };
