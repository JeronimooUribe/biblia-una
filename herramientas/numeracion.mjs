// La app muestra todo con una sola numeración (la de la King James, que usa el original palabra por palabra).
// Aquí se corrigen las fuentes que cortan los versículos en otro sitio. No se cambia ninguna palabra: solo dónde empieza cada versículo.

// Reina-Valera 1909: [libro, capítulo inicial, capítulo final, versículos que se unen al anterior, comienzos de versículo nuevo]
const RV1909 = [
  ['NUM', 12, 13, [], ['También vimos allí gigantes']],
  ['NUM', 29, 30, [], ['Estas son las ordenanzas que']],
  ['JDG', 14, 14, ['Y él les respondió: Si no araseis'], ['Y la mujer de Samsón fué dada']],
  ['1SA', 23, 24, [], ['Entonces David juró á Saúl.']],
  ['1KI', 22, 22, ['Con todo eso los altos no fueron quitados'], ['Porque sirvió á Baal']],
  ['1CH', 21, 21, ['Y dijo al ángel que destruía'], ['Mas David no pudo ir allá']],
  ['2CH', 33, 33, [], ['por lo cual Jehová trajo contra ellos']],
  ['JOB', 35, 35, [], ['por eso Job abrió su boca']],
  ['JOB', 38, 40, [], ['Ella habita y está en la piedra', 'Desde allí acecha', 'Sus pollos chupan', 'A más de eso respondió Jehová á Job', '¿Es sabiduría contender', 'Y respondió Job á Jehová', 'He aquí que yo soy vil', 'Una vez hablé']],
  ['HOS', 11, 12, [], ['Enojado ha Ephraim á Dios']],
  ['JON', 1, 2, [], ['Y mandó Jehová al pez']],
  ['2CO', 13, 13, [], ['Todos los santos os saludan']],
];
export function ajustarRV1909(lib, caps, cuantos) { // cuantos(c) = versículos que debe tener el capítulo
  const sal = caps.map((c) => [...c]);
  for (const [l, desde, hasta, unir, partir] of RV1909) {
    if (l !== lib) continue;
    let fila = [];
    for (let c = desde; c <= hasta; c++) fila.push(...sal[c - 1].filter(Boolean));
    for (const u of unir) { const i = fila.findIndex((t) => t.startsWith(u)); if (i < 1) throw new Error(`${lib}: no está «${u}»`); fila.splice(i - 1, 2, `${fila[i - 1]} ${fila[i]}`); }
    for (const p of partir) {
      const i = fila.findIndex((t) => t.indexOf(p) > 0); if (i < 0) throw new Error(`${lib}: no está «${p}»`);
      const k = fila[i].indexOf(p); fila.splice(i, 1, fila[i].slice(0, k).trim(), fila[i].slice(k));
    }
    for (let c = desde; c <= hasta; c++) sal[c - 1] = fila.splice(0, cuantos(c));
    if (fila.length || !sal[hasta - 1].every(Boolean) || sal[hasta - 1].length !== cuantos(hasta)) throw new Error(`${lib} ${desde}-${hasta}: no cuadra`);
  }
  return sal;
}

// Códice de Leningrado: se reparten sus palabras siguiendo el original palabra por palabra, que ya va en la numeración común.
const soloLetras = (t) => t.normalize('NFD').replace(/[^\u05D0-\u05EA]/g, '');
const enPalabras = (t) => (t || '').split(/(?<=[\s\u05BE])/).map((x) => [x, soloLetras(x)]).filter(([, l]) => l);
export function repartirHebreo(caps, orig) {
  const todo = caps.flatMap((c) => c.flatMap((v) => enPalabras(/\s$/.test(v) ? v : v + ' ')));
  const letras = todo.map(([, l]) => l);
  const metas = orig.flatMap((c, ci) => c.map((ws, vi) => ({ ci, vi, w: ws.flatMap((x) => x[0].split(/[\s\u05BE-]/).map(soloLetras).filter(Boolean)) })));
  const sal = orig.map((c) => c.map(() => ''));
  const parecido = (pos, w) => { let n = 0; const k = Math.min(5, w.length); for (let i = 0; i < k; i++) if (letras[pos + i] === w[i]) n += 1; return n / Math.max(1, k); };
  const cortes = [0];
  for (let i = 1; i < metas.length; i++) {
    const espera = cortes[i - 1] + metas[i - 1].w.length; let mejor = espera, nota = -1;
    for (let d = 0; d <= 14; d++) for (const p of d ? [espera - d, espera + d] : [espera]) { const s = parecido(p, metas[i].w) - d * 0.02; if (p > cortes[i - 1] && s > nota) { nota = s; mejor = p; } }
    cortes.push(mejor);
  }
  const dudosos = [];
  metas.forEach((m, i) => {
    const mias = todo.slice(cortes[i], cortes[i + 1] ?? todo.length);
    sal[m.ci][m.vi] = mias.map(([t]) => t).join('').replace(/\s+/g, ' ').trim();
    const hay = new Set(mias.map(([, l]) => l)), n = m.w.filter((x) => hay.has(x)).length;
    if (n / Math.max(1, m.w.length) < 0.6) dudosos.push(`${m.ci + 1}:${m.vi + 1}`);
  });
  return { caps: sal, dudosos, palabras: todo.length };
}
