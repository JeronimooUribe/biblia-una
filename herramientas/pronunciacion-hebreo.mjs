// Pronunciación del hebreo y el arameo bíblicos escrita a la manera del español.
// Uso: import { pronunciarHebreo } from './pronunciacion-hebreo.mjs'
//      pronunciarHebreo('בְּרֵאשִׁ֖ית') → 'bereshít'
// Sigue la pronunciación sefardí/israelí que se oye hoy. Sin dependencias.
// Prueba: node herramientas/pronunciacion-hebreo.test.mjs

// ── Puntos vocálicos y signos ────────────────────────────────────────────────
const SHVA = 0x5b0, H_SEGOL = 0x5b1, H_PATAH = 0x5b2, H_QAMATS = 0x5b3, HIRIQ = 0x5b4, TSERE = 0x5b5,
  SEGOL = 0x5b6, PATAH = 0x5b7, QAMATS = 0x5b8, HOLAM = 0x5b9, HOLAM_VAV = 0x5ba, QUBUTS = 0x5bb,
  DAGUESH = 0x5bc, METEG = 0x5bd, PUNTO_SHIN = 0x5c1, PUNTO_SIN = 0x5c2, SOF_PASUQ = 0x5c3, QAMATS_QATAN = 0x5c7;
const MAQAF = '־';
const PASHTA = 0x599;

// Acentos que se dibujan siempre al principio o al final de la palabra, sin importar dónde
// cae la sílaba tónica: no sirven para ubicar el acento.
const ACENTOS_SIN_POSICION = new Set([
  0x592, // segolta (pospositivo)
  0x5ae, // zarqa / tsinnor (pospositivo)
  0x5a9, // telisha qetana (pospositivo)
  0x5a0, // telisha guedola (prepositivo)
  0x5ad, // dehi (prepositivo)
  0x59d, // guéresh muqdam (prepositivo)
]);

const VOCAL = new Map([
  [H_SEGOL, 'e'], [H_PATAH, 'a'], [H_QAMATS, 'o'], [HIRIQ, 'i'], [TSERE, 'e'], [SEGOL, 'e'],
  [PATAH, 'a'], [QAMATS, 'a'], [HOLAM, 'o'], [HOLAM_VAV, 'o'], [QUBUTS, 'u'], [QAMATS_QATAN, 'o'],
]);
const LARGAS = new Set([TSERE, HOLAM, HOLAM_VAV]);
const TILDE = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };

// Consonantes que suenan igual con o sin daguesh.
const CONSONANTE = {
  'א': '', 'ע': '', 'ג': 'g', 'ד': 'd', 'ה': 'h', 'ו': 'v', 'ז': 'z', 'ח': 'j', 'ט': 't', 'י': 'y',
  'ל': 'l', 'מ': 'm', 'ם': 'm', 'נ': 'n', 'ן': 'n', 'ס': 's', 'צ': 'ts', 'ץ': 'ts', 'ק': 'k', 'ר': 'r', 'ת': 't',
};
const GUTURALES = 'עחה';

// Palabras donde el qamats ante daguesh o ante otra sílaba NO es «o» aunque la regla lo diga,
// o sí lo es aunque la regla no lo vea. Clave: las consonantes sin puntos.
// Raíces donde «qamats + shva» es sílaba cerrada y por eso suena «o» («jojmá», «kodshó», «ozní»).
// En el resto ese qamats es «a» y el shva suena: «hayetá», «naflú» → «nafelú».
const RAICES_QAMATS_O = ['חכמ', 'קדש', 'קדק', 'אזנ', 'ערל', 'עני', 'גפר', 'כתנ', 'גרנ', 'חדש', 'שרש', 'חפש', 'חפנ', 'אמנ',
  'יפי', 'אפנ', 'קרח', 'חלי', 'מתנ', 'יקט', 'עפר', 'גלי', 'עתנ', 'חרמ', 'עמר', 'גבה'];
// Sustantivos que empiezan por ב, כ o ל con shva y no son prefijo + infinitivo («levavjá», «besarjá»).
const SUSTANTIVOS_CON_BKL = ['לבב', 'בשר', 'בקר', 'כנפ', 'בהמ', 'ברכ', 'לשנ'];
// Raíces que tras ב, כ o ל siguen con «a» (casi todas arameas: «leyadéi», «lealmín»).
const TRAS_PREFIJO_CON_A = ['עלמ', 'ידע', 'דרי'];
// Ante maqaf, el qamats de la última sílaba cerrada suele acortarse a «o» en los verbos
// («yimshól-», «shemór-»); en estos nombres y partículas se queda en «a».
const ANTE_MAQAF_CON_A = /(אחד|ישב|קרב|קדם|דת|מנת|נתן|שם|שת|גר|צד|עשה|ים|יד|דם|עם|הר|שר|רע|חג|גן|פר|זהב|דבר|אב|בא|קם|שב|מת|רץ|נס|חי)$/;
const ANTE_MAQAF_CON_O = /^[ובכלמהש]{0,3}(כל|חק|תם|רב|עז|כדר|קדש)$/;
const QAMATS_SIEMPRE_A = new Set(['למה', 'ולמה', 'בתים', 'הבתים', 'ובתים', 'בבתים', 'מבתים', 'ימה', 'אנא', 'אנה', 'שמה', 'ושמה', 'תלתהון']);

// La palabra «todo» (כָּל) siempre suena «kol», lleve acento, maqaf o nada.
const ES_KOL = /^[ובכלמהש]{0,3}כל$/;
// Nombres donde el shva tras vocal larga se calla en la pronunciación aceptada:
// «Pinjás», «Ninvé», «Daryávesh», «Belshatsár», «Guershón», «Yarovám».
const NOMBRES_SHVA_MUDO = /(פי?נחס|נינוה|דריוש|בלא?שא?צר|גרשו?[ןם]|גרשני|ירבעם)$/;
// Con artículo, ב/כ/ל + qamats ante jataf qamats sigue «a»: «baoniyót», «barohatím».
const ARTICULO_ANTE_JATAF = /^(אני|רהט)/;
// Palabras reales que terminan en yod + sámej («sarís», «asís»); en las demás, la ס final
// sin puntos es la marca de párrafo que los datos traen pegada.
const TERMINA_EN_IS = /(סריס|עסיס|כעיס|פריס|כיס|כפיס|עמיס|חפניס|שחיס|^[ולמכבה]{0,2}ה?ניס)$/;
const FINALES = 'ךםןףץ';

// ── Lectura de la palabra: letras con sus puntos ─────────────────────────────
function leerLetras(texto) {
  const letras = [];
  for (const ch of texto) {
    const cp = ch.codePointAt(0);
    if (cp >= 0x5d0 && cp <= 0x5ea) {
      letras.push({ c: ch, v: 0, doble: false, shva: false, dag: false, shin: '', acentos: [], meteg: false, mat: '', consumida: false });
      continue;
    }
    const l = letras[letras.length - 1];
    if (!l) continue;
    if (cp === SHVA) l.shva = true;
    else if (cp === DAGUESH) l.dag = true;
    else if (cp === METEG) l.meteg = true;
    else if (cp === PUNTO_SHIN) l.shin = 'sh';
    else if (cp === PUNTO_SIN) l.shin = 's';
    else if (VOCAL.has(cp)) {
      // Dos vocales en una letra: el caso de «Yerushaláyim» escrito sin yod (patah + hiriq).
      if (l.v && l.v !== cp) {
        const par = [l.v, cp];
        if (par.includes(HIRIQ) && (par.includes(PATAH) || par.includes(QAMATS))) {
          l.v = par.find((x) => x !== HIRIQ);
          l.doble = true;
        }
      } else l.v = cp;
    } else if (cp >= 0x591 && cp <= 0x5af) l.acentos.push(cp);
  }
  for (const l of letras) if (l.v) l.shva = false;
  return letras;
}

// La vav que solo lleva la vocal (וֹ = o, וּ = u) se le entrega a la consonante anterior.
function resolverVav(letras) {
  for (let i = 0; i < letras.length; i++) {
    const l = letras[i];
    if (l.c !== 'ו') continue;
    const ant = letras[i - 1];
    // Grafía rara «רֻאו»: la vav sin puntos solo repite la «u» anterior.
    if (!l.v && !l.dag && !l.shva && ant && ant.c === 'א' && !ant.v && !ant.shva && letras[i - 2]?.v === QUBUTS && i < letras.length - 1) { l.consumida = true; continue; }
    const antLibre = ant && !ant.v && !ant.shva && !ant.mat && !ant.consumida;
    let vocal = '';
    if (l.dag && !l.v && !l.shva) vocal = 'u';
    else if (l.v === HOLAM && !l.dag) vocal = 'o';
    if (!vocal) continue;
    if (i === 0 && vocal === 'u') { l.mat = 'u'; l.inicial = true; l.dag = false; continue; }
    if (!antLibre) continue; // es consonante: «mitsvót», «avón»
    ant.mat = vocal;
    ant.acentos.push(...l.acentos);
    ant.meteg = ant.meteg || l.meteg;
    l.consumida = true;
  }
}

const tieneVocal = (l) => Boolean(l && !l.consumida && (l.v || l.mat));
const esYodMuda = (l) => Boolean(l && l.c === 'י' && !l.v && !l.mat && !l.dag && !l.shva);

// Patah furtivo: al final de palabra bajo ח, ע o הּ se dice ANTES de la consonante («rúaj»).
function esFurtiva(letras, i) {
  const l = letras[i];
  if (i === 0 || i !== letras.length - 1 || l.v !== PATAH || l.doble) return false;
  if (l.c === 'ח' || l.c === 'ע') return tieneVocal(letras[i - 1]) || esYodMuda(letras[i - 1]) || letras[i - 1].consumida;
  return l.c === 'ה' && l.dag;
}

// Letra con vocal plena más cercana (hacia atrás; si no hay, hacia adelante).
function nucleoCercano(letras, i) {
  const sirve = (k) => tieneVocal(letras[k]) && !esFurtiva(letras, k);
  for (let k = i; k >= 0; k--) if (sirve(k)) return k;
  for (let k = i + 1; k < letras.length; k++) if (sirve(k)) return k;
  return -1;
}

// ── Sílaba tónica ────────────────────────────────────────────────────────────
function tonicaPorAcentos(letras, conSofPasuq) {
  const marcas = [];
  letras.forEach((l, i) => { if (!l.consumida) for (const a of l.acentos) marcas.push([i, a]); });
  const pashtas = marcas.filter(([, a]) => a === PASHTA);
  // Pashta se dibuja al final; si la tónica no es la última se repite sobre ella: vale el primero.
  if (pashtas.length >= 2) return pashtas[0][0];
  const utiles = marcas.filter(([, a]) => !ACENTOS_SIN_POSICION.has(a));
  if (utiles.length) return utiles[utiles.length - 1][0];
  // Fin de versículo: el silluq se escribe igual que el méteg.
  if (conSofPasuq) {
    for (let i = letras.length - 1; i >= 0; i--) if (letras[i].meteg && !letras[i].consumida) return i;
  }
  return -1;
}

// Sin acento escrito: última sílaba, salvo los patrones llanos más comunes.
function tonicaPorDefecto(letras) {
  const nucleos = [];
  letras.forEach((l, i) => { if (tieneVocal(l) && !esFurtiva(letras, i)) nucleos.push(i); });
  if (nucleos.length < 2) return nucleos[0] ?? -1;
  const n = letras.length;
  const ult = nucleos[nucleos.length - 1];
  const pen = nucleos[nucleos.length - 2];
  const U = letras[ult], P = letras[pen], fin = letras[n - 1];
  const cierraUna = ult === n - 2 && !tieneVocal(fin) && fin.c !== 'א' && (fin.c !== 'ה' || fin.dag) && !esYodMuda(fin);
  // «máyim», «báyit», «shamáyim»
  if (cierraUna && U.c === 'י' && U.v === HIRIQ && !U.dag && ult === pen + 1 && (P.v === PATAH || P.v === QAMATS)) return pen;
  // Segolados: «mélej», «séfer», «kódesh» (no los sufijos -tem, -jem, -hem)
  if (cierraUna && U.v === SEGOL && !('םן'.includes(fin.c) && 'תכה'.includes(U.c))
    && (P.v === SEGOL || P.v === TSERE || P.v === HOLAM || P.mat === 'o')) return pen;
  // Segolados con gutural: «náar», «zéra», «tájat»
  if (cierraUna && U.v === PATAH) {
    const gutMedia = GUTURALES.includes(U.c), gutFinal = 'עח'.includes(fin.c);
    if ((P.v === PATAH && gutMedia) || (P.v === SEGOL && (gutMedia || gutFinal)) || ((P.v === HOLAM || P.mat === 'o') && gutMedia)) return pen;
  }
  // El méteg en la penúltima delata el acento corrido hacia atrás ante maqaf:
  // «vayíven-», «haguída-», «atsámta-»
  if (P.meteg && (U.v === SEGOL || (P.v === HIRIQ && esYodMuda(letras[pen + 1]) && ult === pen + 2) || (P.v === PATAH && letras[pen + 1].shva && ult === pen + 2 && ult === n - 1 && U.c === 'ת'))) return pen;
  // Sufijos llanos con tres sílabas o más: «imánu», «otánu»; «shomréni», «hoshiéni»
  if (nucleos.length >= 3 && U.c === 'נ' && ult === pen + 1) {
    const cola = letras.slice(ult + 1);
    const soloU = U.mat === 'u' && cola.every((x) => x.consumida);
    const soloI = U.v === HIRIQ && cola.length === 1 && esYodMuda(cola[0]);
    if (soloU && P.v === QAMATS) return pen;
    if (soloI && P.v === TSERE && !/רא?ו?בני$/.test(letras.map((l) => l.c).join(''))) return pen;
  }
  // Nombres en «-yáhu»: «Jizkiyáhu», «Yeshayáhu»
  if (P.c === 'י' && P.v === QAMATS && U.c === 'ה' && U.mat === 'u' && ult === pen + 1 && letras.slice(ult + 1).every((x) => x.consumida)) return pen;
  // «láila»
  if (/לילה$/.test(letras.map((l) => l.c).join(''))) return pen;
  // Sufijos llanos: «-éja», «-éha», «-éinu»
  if (esYodMuda(letras[pen + 1]) && ult === pen + 2) {
    if (P.v === SEGOL && ult === n - 1 && U.v === QAMATS && (U.c === 'ך' || U.c === 'ה')) return pen;
    if (P.v === TSERE && U.c === 'נ' && U.mat === 'u') return pen;
  }
  return ult;
}

// Los datos traen a veces la marca de párrafo (ס o פ) pegada al final de la palabra
// («יִצְחָ֑קס»). Se reconoce porque va sin puntos tras una letra que ya cerraba la palabra.
function quitarMarcaDeParrafo(letras) {
  const n = letras.length;
  if (n < 2) return;
  const u = letras[n - 1], p = letras[n - 2];
  const sinVocal = (l) => !l.v && !l.shva && !(l.c === 'ו' && l.dag);
  if ((u.c !== 'ס' && u.c !== 'פ') || u.v || u.shva || u.dag) return;
  const esqueleto = letras.map((l) => l.c).join('');
  let esMarca;
  if (u.c === 'פ') esMarca = true; // la pe de fin de palabra se escribe ף
  else if (FINALES.includes(p.c) || /יהוס$/.test(esqueleto)) esMarca = true;
  else if (p.c === 'י' && sinVocal(p)) esMarca = !TERMINA_EN_IS.test(esqueleto);
  else esMarca = sinVocal(p); // «סוּס», «חָמָס», «כּוֹס» son palabras; «אִישׁס» no
  if (!esMarca) return;
  p.acentos.push(...u.acentos);
  letras.pop();
}

// ── Una pieza (lo que va entre maqaf y maqaf) ────────────────────────────────
function pronunciarPieza(piezaTexto, ctx) {
  const letras = leerLetras(piezaTexto);
  if (!ctx.antesDeMaqaf) quitarMarcaDeParrafo(letras);
  if (!letras.length) return { texto: '', nucleos: [] };

  // El Nombre: nunca se vocaliza. Con prefijos (לַיהוָה, וַיהוָה…) se dice el prefijo y luego «YHVH».
  const esqueleto = letras.map((l) => l.c).join('');
  const nombre = /^([ובכלמשה]{0,3})יהוה$/.exec(esqueleto);
  if (nombre) {
    if (!nombre[1]) return { texto: 'YHVH', nucleos: [], nombre: true };
    const pref = analizar(letras.slice(0, nombre[1].length), { ...ctx, sinTilde: true, esPrefijo: true });
    return { texto: `${pref.texto}-YHVH`, nucleos: pref.nucleos, nombre: true };
  }
  return analizar(letras, { ...ctx, esqueleto });
}

function analizar(letras, ctx) {
  resolverVav(letras);
  const n = letras.length;
  const esqueleto = ctx.esqueleto ?? '';

  // Qere perpetuo הִוא = «hi»
  if (/^[וה]?הוא$/.test(esqueleto) && letras[n - 3].v === HIRIQ) letras[n - 2].consumida = true;

  let tonica = ctx.esPrefijo ? -1 : tonicaPorAcentos(letras, ctx.conSofPasuq);
  const hayAcento = tonica >= 0;
  // Acento sobre una consonante que los datos traen sin vocal, seguida de yod: la tónica es esa yod.
  let tonicaEnYod = -1;
  if (hayAcento && !tieneVocal(letras[tonica]) && !letras[tonica].shva && esYodMuda(letras[tonica + 1])) tonicaEnYod = tonica + 1;
  if (hayAcento) tonica = nucleoCercano(letras, tonica);
  else if (!ctx.esPrefijo) tonica = tonicaPorDefecto(letras);

  // ¿Este qamats se dice «o»? (qamats qatán: sílaba cerrada y átona)
  const qamatsEsO = (i) => {
    const l = letras[i], sig = letras[i + 1];
    if (!sig) return false;
    if (sig.v === H_QAMATS) { // «tsohoráyim», «oholó»
      const soloPref = /^[ובכלמש]*$/.test(esqueleto.slice(0, i));
      const resto = esqueleto.slice(i + 1);
      // Con artículo se queda en «a»: «haoniyá», «haohalím», «baoniyót», «barohatím»
      if (soloPref && l.c === 'ה' && (sig.c === 'א' || /^(עמר|עפר)/.test(resto))) return false;
      if (soloPref && 'בכל'.includes(l.c) && ARTICULO_ANTE_JATAF.test(resto)) return false;
      return true;
    }
    if (l.c === 'כ' && ES_KOL.test(esqueleto)) return true; // «kol»
    if (l.c === 'ר' && /ירבעם$/.test(esqueleto) && sig.shva) return true; // «Yarovám»
    if (sig.consumida || esYodMuda(sig)) return false;
    // Última sílaba cerrada: solo si se sabe que el acento va en otra parte («vayákom», «kol-»)
    if (i + 1 === n - 1 && !tieneVocal(sig)) {
      if (sig.c === 'א' || (sig.c === 'ה' && !sig.dag) || sig.c === 'ו') return false;
      if (ctx.antesDeMaqaf && !hayAcento) {
        if (l.meteg) return false;
        if (ANTE_MAQAF_CON_O.test(esqueleto)) return true;
        const vocales = letras.filter((x) => tieneVocal(x) || (x.shva && !x.consumida)).length;
        return vocales >= 2 && !ANTE_MAQAF_CON_A.test(esqueleto);
      }
      return hayAcento && i !== tonica && !l.meteg;
    }
    if (i === tonica || l.meteg || QAMATS_SIEMPRE_A.has(esqueleto) || /^[ובכלמה]{0,2}בתי/.test(esqueleto)) return false;
    if (sig.dag && tieneVocal(sig)) return true; // ante daguesh fuerte: «jonéni»
    if (sig.shva) {
      const ter = letras[i + 2];
      if (!ter || ter.consumida) return false;
      // Dos shva seguidos: el primero cierra la sílaba («yojnejá», «sojletanú»).
      if (ter.shva && !ter.v && i + 2 < n - 1) return true;
      // Si la letra siguiente al shva es בגדכפת, su daguesh delata la sílaba cerrada («korbán», «orkó»).
      if ('בגדכךפףת'.includes(ter.c)) return ter.dag;
      const resto = esqueleto.slice(i);
      const soloPrefijos = /^[ובכלמהש]*$/.test(esqueleto.slice(0, i));
      if (soloPrefijos && RAICES_QAMATS_O.some((r) => resto.startsWith(r))) return true;
      // Infinitivo con prefijo y sufijo: «beshomó», «leovdáh»
      const pre = letras[i - 1];
      if (pre && 'בכל'.includes(pre.c) && pre.shva && (i === 1 || (i === 2 && letras[0].c === 'ו'))
        && !SUSTANTIVOS_CON_BKL.some((r) => esqueleto.slice(i - 1).startsWith(r))
        && !TRAS_PREFIJO_CON_A.some((r) => resto.startsWith(r))) return true;
      // Imperativo con sufijo: «shomréni», «shofténi»
      if (i === 0 && ter.v === TSERE && esqueleto.slice(3) === 'ני') return true;
    }
    return false;
  };

  // Yod con shva tras el artículo, la vav o un prefijo con patah: perdió su daguesh y el shva suena.
  // No aplica a «báyit» ni a «láila», donde la yod es parte del diptongo.
  const yodTrasPrefijo = (i) => {
    const l = letras[i], pre = letras[i - 1];
    if (l.c !== 'י' || !pre || pre.v !== PATAH || !'והבכל'.includes(pre.c)) return false;
    if (!/^[ובכלמשה]*$/.test(esqueleto.slice(0, i))) return false;
    return !('בכל'.includes(pre.c) && /^(בית|ליל|ליש)/.test(esqueleto.slice(i - 1)));
  };

  const partes = []; // { cons, voc, letra, nucleo }
  // Estado de la sílaba anterior para decidir el shva.
  let previa = 'inicio'; // 'larga' | 'corta' | 'shvaMovil' | 'shvaMudo' | 'cons'
  let previaTonica = false;
  let vocalPrevia = 0; // punto vocálico de la última vocal dicha

  for (let i = 0; i < n; i++) {
    const l = letras[i];
    if (l.consumida) continue;
    const sig = letras[i + 1];
    const ultima = i === n - 1;

    // Yod que solo acompaña a la vocal anterior.
    if (esYodMuda(l)) {
      // Tras una consonante sin vocal (los datos a veces omiten el hiriq) la yod es la vocal.
      if (previa === 'cons' && partes.length && partes[partes.length - 1].cons) {
        partes.push({ cons: '', voc: 'i', letra: i, nucleo: true });
        previa = 'larga'; vocalPrevia = HIRIQ;
        continue;
      }
      let sale = 'i';
      if (vocalPrevia === HIRIQ) { sale = ''; previa = 'larga'; }
      else if (vocalPrevia === SEGOL) sale = '';
      else if (vocalPrevia === TSERE) previa = 'larga';
      // «-av»: en ָיו la yod no suena
      if ((vocalPrevia === QAMATS || vocalPrevia === PATAH) && i === n - 2 && sig.c === 'ו' && !sig.v && !sig.dag && !sig.shva) sale = '';
      if (previa === 'inicio' || previa === 'cons' || previa === 'shvaMudo') {
        partes.push({ cons: '', voc: 'i', letra: i, nucleo: true });
        previa = 'larga';
      } else if (sale) partes.push({ cons: '', voc: '', cola: sale, letra: i, nucleo: false });
      continue;
    }

    // ── Vocal ──
    let voc = '', clase = '';
    if (l.mat) { voc = l.mat; clase = 'larga'; vocalPrevia = l.mat === 'o' ? HOLAM : QUBUTS; }
    else if (l.v) {
      voc = VOCAL.get(l.v);
      clase = LARGAS.has(l.v) ? 'larga' : 'corta';
      if (l.v === QAMATS) { if (qamatsEsO(i)) voc = 'o'; else clase = 'larga'; }
      if (l.doble) voc += 'yi';
      vocalPrevia = l.v;
    } else if (l.shva) {
      let movil;
      if (ultima || (i === n - 2 && sig.shva && !sig.v)) movil = false; // final de palabra
      else if (previa === 'inicio') movil = true;
      else if (previa === 'shvaMudo' || previa === 'cons') movil = true; // segundo de dos seguidos
      else if (previa === 'shvaMovil') movil = false;
      else if (l.dag) movil = true; // daguesh fuerte
      else if (sig && sig.c === l.c && !sig.consumida) movil = true; // dos consonantes iguales: «halelú»
      else if (sig && sig.shva && !sig.v) movil = false; // primero de dos seguidos: «Beltshatsár»
      else if (previa === 'larga' && !previaTonica) movil = !NOMBRES_SHVA_MUDO.test(esqueleto); // tras vocal larga átona
      else if (yodTrasPrefijo(i)) movil = true; // «vayehí», «hayeór», «bayeór», «vehayevusí»
      else movil = false;
      if (movil) { voc = 'e'; clase = 'shvaMovil'; vocalPrevia = SHVA; } else clase = 'shvaMudo';
    } else if (!ultima && previa === 'shvaMudo' && !'אהוי'.includes(l.c) && (l.c !== 'ש' || l.shin) && tieneVocal(sig)) {
      // Consonante que los datos traen sin punto entre dos consonantes («bealmenotáv»): se apoya en una «e».
      voc = 'e'; clase = 'shvaMovil'; vocalPrevia = SHVA;
    } else clase = 'cons';

    // ── Consonante ──
    let cons;
    const furtiva = esFurtiva(letras, i);
    switch (l.c) {
      case 'ב': cons = l.dag ? 'b' : 'v'; break;
      case 'כ': case 'ך': cons = l.dag ? 'k' : 'j'; break;
      case 'פ': case 'ף': cons = l.dag ? 'p' : 'f'; break;
      case 'ש': cons = l.shin || (voc || l.shva ? 'sh' : ''); break; // sin punto y sin vocal: muda («Yisajar»)
      case 'ה': cons = ultima && !voc && !l.dag ? '' : 'h'; break;
      case 'ו': cons = l.inicial ? '' : 'v'; break;
      default: cons = CONSONANTE[l.c] ?? '';
    }
    // Yod sin vocal propia tras otra vocal suena «i» («báita»).
    if (l.c === 'י' && !voc) {
      if (previa === 'larga' || previa === 'corta' || previa === 'shvaMovil') {
        if (vocalPrevia !== HIRIQ) partes.push({ cons: '', voc: '', cola: 'i', letra: i, nucleo: false });
        previa = 'shvaMudo';
        continue;
      }
      cons = 'i';
    }
    if (cons === 'g' && (voc[0] === 'e' || voc[0] === 'i')) cons = 'gu';

    if (furtiva) partes.push({ cons: '', voc: 'a', cola: cons, letra: i, nucleo: true, furtiva: true });
    else partes.push({ cons, voc, letra: i, nucleo: Boolean(voc) });

    // Álef y he mudas no cambian el estado de la sílaba.
    if (clase === 'cons' && (l.c === 'א' || cons === '')) continue;
    previa = clase;
    previaTonica = i === tonica && Boolean(voc);
  }

  // ── Tilde ──
  const nucleos = partes.filter((p) => p.nucleo);
  if (nucleos.length > 1 && !ctx.sinTilde) {
    let p = partes.find((x) => x.letra === tonicaEnYod && x.nucleo)
      ?? partes.find((x) => x.letra === tonica && x.nucleo && !x.furtiva);
    if (!p) {
      // La tónica cayó en una letra sin vocal dicha: la vocal anterior más cercana.
      const plenas = nucleos.filter((x) => !x.furtiva);
      p = plenas.filter((x) => x.letra <= tonica).pop() ?? plenas[plenas.length - 1];
    }
    if (p) p.voc = TILDE[p.voc[0]] + p.voc.slice(1);
  }
  // Tres vocales iguales seguidas («veeesé») no se pueden leer: se dejan en dos.
  const texto = partes.map((p) => p.cons + p.voc + (p.cola ?? '')).join('').replace(/([aeiou])\1\1/g, '$1$1');
  return { texto, nucleos: nucleos.map((p) => p.voc[0]) };
}

// ── Entrada pública ──────────────────────────────────────────────────────────
// Devuelve además las vocales dichas, para revisar contra otra transliteración.
export function analizarHebreo(palabra) {
  // Los signos invisibles y los puntos extraordinarios van DENTRO de la palabra: se quitan sin partirla.
  // El paseq (׀) y la nun invertida (׆) sí separan.
  const limpio = String(palabra ?? '').normalize('NFD')
    .replace(/[\u200b-\u200f\u2060\ufeff\u034f\u05bf\u05c4\u05c5]/g, '')
    .replace(/[\u05c0\u05c6]/g, ' ');
  const salida = [], nucleos = [];
  for (const trozo of limpio.split(/\s+/)) {
    if (!/[א-ת]/.test(trozo)) continue;
    // Marca de párrafo suelta («יִשְׂרָאֵֽל פ»): no se lee.
    if (/^[ספ]$/.test(trozo)) continue;
    const conSofPasuq = trozo.includes(String.fromCodePoint(SOF_PASUQ));
    // Tras el fin de versículo los datos traen a veces la marca de párrafo (ס o פ): no se lee.
    const corte = trozo.indexOf(String.fromCodePoint(SOF_PASUQ));
    const piezas = (corte >= 0 ? trozo.slice(0, corte) : trozo).split(MAQAF);
    const textos = [];
    piezas.forEach((pz, k) => {
      const esUltima = k === piezas.length - 1;
      if (!/[א-ת]/.test(pz)) { if (!esUltima || k > 0) textos.push(''); return; }
      const r = pronunciarPieza(pz, { antesDeMaqaf: !esUltima, conSofPasuq: conSofPasuq && esUltima });
      textos.push(r.texto);
      nucleos.push(...r.nucleos);
    });
    // Maqaf al final («עַל־») se conserva como guion para que se vea que va unida a la siguiente.
    salida.push(textos.join('-').replace(/-{2,}/g, '-').replace(/^-/, ''));
  }
  return { texto: salida.filter(Boolean).join(' '), nucleos };
}

/**
 * Pronunciación de una palabra hebrea o aramea con puntos, para quien lee español.
 * @param {string} palabra  Tal como viene en app/data/orig (con acentos, maqaf, sof pasuq).
 * @returns {string}  Solo letras del español, tilde aguda y guion. El Nombre sale «YHVH».
 */
export function pronunciarHebreo(palabra) {
  return analizarHebreo(palabra).texto;
}
