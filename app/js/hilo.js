// El hilo del argumento: qué palabras del original unen un versículo con lo de al lado, y para qué.
// Sale de las conjunciones del hebreo y del griego. Cuando la misma palabra sirve para varias cosas,
// decide la glosa inglesa de ese lugar; si no basta para decidir, no se marca.
export const TIPOS = {
  razon: { es: 'porque', n: 'Da la razón', q: 'Lo que sigue es la razón de algo dicho antes. Pregunta: ¿qué está explicando?', ico: 'arrow-bend-up-left' },
  conclusion: { es: 'por tanto', n: 'Saca la conclusión', q: 'Lo que sigue sale de algo dicho antes. Pregunta: ¿de qué lo saca? En un relato puede significar solo «entonces».', ico: 'arrow-bend-down-right' },
  resultado: { es: 'de modo que', n: 'Dice el resultado', q: 'Lo que sigue es lo que pasó a causa de lo anterior. Pregunta: ¿qué lo produjo?', ico: 'arrow-bend-down-right' },
  proposito: { es: 'para que', n: 'Dice para qué', q: 'Lo que sigue es la meta de lo anterior. Pregunta: ¿qué se hizo para llegar a esto? A veces solo introduce lo que se pide o se manda.', ico: 'target' },
  condicion: { es: 'si', n: 'Pone una condición', q: 'Una cosa depende de otra. Pregunta: ¿qué se cumple si la condición se cumple? ¿Y dice algo de si no se cumple?', ico: 'git-branch' },
  contraste: { es: 'pero', n: 'Contrasta', q: 'Lo que sigue se opone a lo anterior o lo corrige. Pregunta: ¿cuáles son las dos cosas que compara? En un relato puede significar solo «y» o «entonces».', ico: 'arrows-left-right' },
  comparacion: { es: 'como', n: 'Compara', q: 'Pone una cosa al lado de otra. Pregunta: ¿en qué se parecen exactamente, y en qué no lo dice?', ico: 'equals' },
  cita: { es: 'como está escrito', n: 'Cita un texto', q: 'Se apoya en un texto anterior. Pregunta: ¿qué parte cita, y qué decía allá?', ico: 'quotes' },
  suma: { es: 'sino también', n: 'Añade', q: 'No corrige lo anterior: le suma algo. Pregunta: ¿qué agrega?', ico: 'plus' },
};
const es = (...l) => new RegExp(`^(and |but )?(${l.join('|')})\\b`);
const RAZON = es('for', 'because', 'since'), CONTRA = es('but', 'however', 'yet', 'nevertheless', 'instead', 'on the contrary', 'rather'),
  SI = es('if', 'suppose', 'unless', 'even if', 'as long as'), POR = es('therefore', 'so', 'that is why', 'this is why', 'for this reason', 'that is how', 'consequently'),
  COMO = es('as', 'just as', 'like', 'so', 'in the same way', 'likewise', 'similarly');
// Strong → tipo fijo, o [prueba sobre la glosa, tipo] en orden. null en la prueba = si no hay glosa.
const REGLAS = {
  G1063: 'razon', G1360: 'razon', G1893: [[/otherwise|in that case|if /, null], [/.*/, 'razon']], G1894: 'razon', G3754: [[RAZON, 'razon']],
  G3767: [[/^(when|while|now|meanwhile|still|yet|but|however|as soon as|and|on)\b/, null], [/.*/, 'conclusion']], G0686: [[/in that case|does that/, null], [/.*/, 'conclusion']], G1352: 'conclusion', G1355: 'conclusion', G5105: 'conclusion', G3606: [[POR, 'conclusion']],
  G1223: [[/^(therefore|for this reason|that is why|this is why|so)\b/, 'conclusion']],
  G5620: 'resultado', G2443: 'proposito', G3704: [[/^how|^by/, null], [/.*/, 'proposito']],
  G1487: [[/^(if|since|unless|even if|though|only if)/, 'condicion']], G1437: [[/^(and if|but if|if|unless|suppose|even if|as long as)/, 'condicion']],
  G0235: [[/^(no|indeed|and|what)\b/, null], [/.*/, 'contraste']], G4133: [[/^(except|than|and)/, null], [/.*/, 'contraste']], G1161: [[CONTRA, 'contraste']], G3305: 'contraste',
  G2531: [[/because|^for/, null], [/.*/, 'comparacion']], G5618: 'comparacion', G5613: [[/^(just as|as if|as though|like)/, 'comparacion']], G3779: [[/^(in the same way|likewise|so also|so too)/, 'comparacion']],
  H3588: [[RAZON, 'razon'], [SI, 'condicion'], [CONTRA, 'contraste']], H3282: 'razon', H6118: [[RAZON, 'razon']],
  H3651: [[/^(therefore|that is why|this is why|for this reason)/, 'conclusion'], [/^(in the same way|likewise)/, 'comparacion']],
  H4616: [[/^(and )?(so that|that|in order|to|so)\b/, 'proposito']], H5668: [[/^(so that|that|to)\b/, 'proposito']], H6435: [[/^(or|lest|otherwise|not|so that)/, 'proposito']],
  H0518: [[SI, 'condicion']], H3863: [[/^if only/, null], [SI, 'condicion']], H3884: [[/^if only/, null], [/.*/, 'condicion']],
  H0389: [[CONTRA, 'contraste']], H7535: [[CONTRA, 'contraste']], H0199: [[/otherwise|surely/, null], [/.*/, 'contraste']], H0657: [[/nevertheless|however/, 'contraste']],
};
const tipoDe = (st, glosa) => {
  const r = REGLAS[st];
  if (!r || typeof r === 'string') return r || null;
  const g = (glosa || '').toLowerCase().replace(/[^a-z ]/g, '').trim();
  for (const [prueba, t] of r) if (prueba.test(g)) return t;
  return null;
};
// Palabras griegas que nunca abren la frase: aunque vayan de segundas o terceras, unen con lo anterior.
const POSPUESTAS = new Set(['G1063', 'G3767', 'G1161', 'G0686', 'G3305']), Y_O = new Set(['G2532', 'G2228', 'G0235', 'G1161']);
const letras = (o) => (o || '').normalize('NFD').replace(/[^\u03b1-\u03c9]/giu, '').toLowerCase();
const PORTANTO = { t: 'conclusion', s: 'al-ken' };
// pal = palabras del versículo en app/data/orig. antes = une con el versículo anterior.
// duda = la razón puede ser de lo que viene antes o de lo que sigue.
export function conectores(pal) {
  const o = [], P = pal || [], st = (i) => P[i]?.[2];
  P.forEach((w, i) => {
    let t = tipoDe(w[2], w[5]), s = w[1];
    if (st(i) === 'H5921' && st(i + 1) === 'H3651') { t = PORTANTO.t; s = PORTANTO.s; } // «sobre esto»: por tanto
    else if (st(i) === 'H3651' && st(i - 1) === 'H5921') return;
    else if (st(i) === 'G1223' && /^(τουτο|ταυτα)$/.test(letras(P[i + 1]?.[0]))) { t = 'conclusion'; s = `${w[1]} ${P[i + 1][1]}`; } // «por esto»
    else if (/^G(2531|5613|5618)$/.test(w[2]) && (st(i + 1) === 'G1125' || st(i + 2) === 'G1125' || (st(i + 1) === 'G2532' && P.slice(i + 2, i + 6).some((x) => x[2] === 'G3004')))) t = 'cita';
    else if (w[2] === 'G0235' && P.some((x, k) => k < i && x[2] === 'G3440' && /^G(3756|3361)$/.test(st(k - 1)) && !P.slice(k, i).some((y) => y[2] === 'G0235'))) t = 'suma';
    if (!t || (t === 'condicion' && o.at(-1)?.i === i - 1 && o.at(-1).t === t)) return;
    let antes = t !== 'condicion' && (POSPUESTAS.has(w[2]) ? i <= 2 : i === 0 || (i === 1 && Y_O.has(st(0))));
    // «Como… así…»: las dos partes están dentro del mismo versículo.
    if (t === 'comparacion' && P.some((x, k) => k > i && (x[2] === 'G3779' || x[2] === 'G2504' || /\balso\b/i.test(x[5] || '')))) antes = false;
    const duda = antes && t === 'razon' && (w[2] === 'H3282' || (w[2] === 'H3588' && /^(because|since)/i.test(w[5] || '')));
    o.push({ t, i, s: s.replace(/-$/, ''), o: w[0], st: w[2], antes, duda });
  });
  return o;
}
// Palabras que a veces son «porque» y a veces solo «que», sin nada en la fuente para decidir en este lugar.
export const sinDecidir = (pal) => (pal || []).filter((w) => (w[2] === 'H3588' || w[2] === 'G3754') && !/[a-z]/i.test(w[5] || ''));
export const PARA_VER = [['ROM', 5, 'Una cadena de «por tanto» y «porque»'], ['GAL', 3, 'Pablo argumenta con Abraham'], ['1CO', 15, 'Si no hay resurrección, entonces…'], ['JHN', 3, 'Nicodemo y las razones de Jesús'], ['HEB', 2, 'De los ángeles al Hijo'], ['JAS', 2, 'Fe y obras, paso a paso'], ['DEU', 7, 'Por qué escogió a Israel'], ['MAT', 6, 'No hagas como ellos']];
