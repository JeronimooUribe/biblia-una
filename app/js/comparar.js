// Comparar textos palabra por palabra. No cambia ni una letra: solo marca.
const norma = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const trozos = (t) => { const o = []; for (const m of t.matchAll(/[\p{L}\p{N}]+/gu)) o.push({ i: m.index, f: m.index + m[0].length, n: norma(m[0]) }); return o; };
// Devuelve el texto como pedazos [texto, marcado]; dos palabras marcadas seguidas van en el mismo pedazo.
// huecos = { posición: lo que la otra versión trae ahí y esta no } → pedazo ['', false, eso].
function pintar(t, pp, marcada, huecos = {}) {
  const o = []; let pos = 0;
  for (let k = 0; k <= pp.length; k++) {
    if (huecos[k]) { const aqui = k < pp.length ? pp[k].i : pp.length ? pp.at(-1).f : 0; if (aqui > pos) { o.push([t.slice(pos, aqui), false]); pos = aqui; } o.push(['', false, huecos[k]]); }
    if (!marcada[k]) continue;
    let h = k; while (h + 1 < pp.length && marcada[h + 1]) h++;
    if (pp[k].i > pos) o.push([t.slice(pos, pp[k].i), false]);
    o.push([t.slice(pp[k].i, pp[h].f), true]); pos = pp[h].f; k = h;
  }
  if (pos < t.length) o.push([t.slice(pos), false]);
  return o;
}
// Palabritas que se ponen o se quitan sin cambiar el sentido: si solo falta una de estas, no se avisa.
const MENUDAS = new Set('y e o u a el la los las lo de del al en que se un una le les su sus con por me te os nos pues'.split(' '));
// Lo que cambia en «t» frente a «base» (misma lengua). Las tildes no cuentan: «fué» y «fue» son la misma.
export function cambios(base, t) {
  const a = trozos(base), b = trozos(t), L = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i].n === b[j].n ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const marcada = b.map(() => true); let i = 0, j = 0;
  while (i < a.length && j < b.length) { if (a[i].n === b[j].n) { marcada[j] = false; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  // Trozos de la base que aquí no están ni cambiados por otra cosa.
  const huecos = {}; let x = 0; const par = []; i = 0; j = 0;
  while (i < a.length && j < b.length) { if (a[i].n === b[j].n) par.push([i++, j++]); else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  let y = 0;
  for (const [p, q] of [...par, [a.length, b.length]]) { if (p > x && q === y && a.slice(x, p).some((w) => !MENUDAS.has(w.n))) huecos[q] = base.slice(a[x].i, a[p - 1].f); x = p + 1; y = q + 1; }
  return pintar(t, b, marcada, huecos);
}
const COMUNES = new Set('para pero como este esta estos estas aquel aquella aquellos aquellas cuando donde porque sobre hasta desde entre todo toda todos todas otro otra otros otras ellos ellas vosotros nosotros entonces tambien segun aunque mismo misma cual cuales quien quienes habia habian estaba estaban sera seran fuese fueron siendo habiendo luego tras ante bajo contra cada mucho mucha muchos muchas muy mas les nos vos una uno unos unas del las los que con por sin sus dice dicen dijo dijeron diciendo decia decian dijole dijoles dicele diceles digo esto eso aqui alli alla pues sino antes despues ahora aun asi ser era eran fue vino fueron'.split(' '));
const raiz = (n) => (n.length > 5 ? n.slice(0, 5) : n.length > 3 ? n.replace(/s$/, '') : n); // «hijo» y «hijos» cuentan como la misma
// Las palabras de «t» que ninguno de los otros relatos usa.
export function soloAqui(t, otros) {
  const usadas = new Set(otros.flatMap((x) => trozos(x).map((p) => raiz(p.n)))), pp = trozos(t);
  return pintar(t, pp, pp.map((p) => p.n.length > 3 && !COMUNES.has(p.n) && !usadas.has(raiz(p.n))));
}
