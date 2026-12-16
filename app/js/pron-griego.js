// Pronunciación del griego del Nuevo Testamento escrita a la manera del español.
//
// Convierte una palabra griega con espíritus y acentos (ej. «Κύριος») en cómo se lee
// con la pronunciación erasmiana que se enseña en los seminarios hispanos («kírios»).
// La salida usa solo letras del español en minúscula, con tilde en la sílaba fuerte.
// Toda palabra de más de una sílaba sale con tilde; las de una sola sílaba, sin ella.
//
// Uso:  import { pronunciarGriego } from './pronunciacion-griego.mjs'
//       pronunciarGriego('ἁμαρτία')  // → 'hamartía'

// Marcas diacríticas tal como quedan al descomponer la palabra (forma NFD).
const ESPIRITU_ASPERO = '̔';
const DIERESIS = '̈';
const ACENTOS = ['́', '̀', '͂']; // agudo, grave, circunflejo
// Las demás (espíritu suave ̓, iota suscrita ͅ, macron, breve) no suenan y se descartan.

const VOCALES = { α: 'a', ε: 'e', η: 'e', ι: 'i', ο: 'o', υ: 'i', ω: 'o' };

// Diptongos: par griego → cómo suena. «ου» suena como una sola «u».
const DIPTONGOS = {
  αι: 'ai', ει: 'ei', οι: 'oi', υι: 'ui',
  αυ: 'au', ευ: 'eu', ηυ: 'eu', ου: 'u',
};

// Consonantes. La gamma se resuelve aparte porque depende de lo que venga después.
const CONSONANTES = {
  β: 'b', δ: 'd', ζ: 'ds', θ: 'th', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x',
  π: 'p', ρ: 'r', σ: 's', ς: 's', ϲ: 's', τ: 't', φ: 'f', χ: 'j', ψ: 'ps',
};

// Gamma delante de otra gutural suena «n»: ἄγγελος → «ánguelos».
const GAMMA_NASAL = new Set(['γ', 'κ', 'ξ', 'χ']);

const TILDES = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };

// Palabras que en los datos vienen SIN acento escrito (letreros en mayúsculas como el de la
// cruz o los de Apocalipsis, y unas pocas erratas). La clave es la palabra en minúscula y sin
// marcas; el valor, la misma palabra con sus espíritus y acentos. Solo se usa si no trae acento.
const SIN_ACENTO = {
  ο: 'ὁ', η: 'ἡ', ουτοσ: 'οὗτος', ιησουσ: 'Ἰησοῦς', χριστοσ: 'Χριστός', κυριοσ: 'Κύριος',
  βασιλευσ: 'βασιλεύς', ιουδαιων: 'Ἰουδαίων', ναζωραιοσ: 'Ναζωραῖος', ναζαρηνοσ: 'Ναζαρηνός',
  αγνωστω: 'ἀγνώστῳ', μυστηριον: 'μυστήριον', μεγαλη: 'μεγάλη', μητηρ: 'μήτηρ',
  βδελυγματων: 'βδελυγμάτων', βασιλεων: 'βασιλέων', κυριων: 'κυρίων',
  αναθεμα: 'ἀνάθεμα', εικοσι: 'εἴκοσι', ινα: 'ἵνα',
};

// Nombres hebreos donde el acento cae en la segunda vocal y NO hay diptongo aunque el griego
// no escriba diéresis: Ἐφραίμ se dice «efraím», no «efráim».
const HIATO_FIJO = { εφραιμ: 'Ἐφραΐμ' };

/** Deja la palabra en minúscula, sin marcas y con una sola forma de sigma, para buscarla. */
function clave(palabra) {
  return palabra.normalize('NFD').toLowerCase().replace(/[^α-ω]/g, '').replaceAll('ς', 'σ');
}

// Marcador interno de la «g» dura; al final se vuelve «g», «gu» o «gü».
const G = 'G';

/** Separa una palabra en letras, cada una con sus marcas. */
function separarLetras(palabra) {
  const letras = [];
  for (const c of palabra.normalize('NFD').toLowerCase()) {
    if (c in VOCALES || c in CONSONANTES || c === 'γ') {
      letras.push({ base: c, marcas: '' });
    } else if (c >= '̀' && c <= 'ͯ') {
      if (letras.length) letras[letras.length - 1].marcas += c;
    }
    // Cualquier otra cosa (puntuación, apóstrofo de elisión, corchetes, números) se ignora.
  }
  for (const l of letras) {
    l.aspero = l.marcas.includes(ESPIRITU_ASPERO);
    l.dieresis = l.marcas.includes(DIERESIS);
    l.acento = ACENTOS.some((a) => l.marcas.includes(a));
    l.vocal = l.base in VOCALES;
  }
  return letras;
}

/** Pone la tilde en el sonido de una vocal o diptongo, según la ortografía española. */
function conTilde(sonido) {
  // En diptongo la tilde va en la vocal abierta (ái, éi, ói, áu, éu); en «ui», en la segunda.
  if (sonido === 'ui') return 'uí';
  return TILDES[sonido[0]] + sonido.slice(1);
}

function pronunciarUna(palabra) {
  const k = clave(palabra);
  let letras = separarLetras(HIATO_FIJO[k] ?? palabra);
  // Sin ningún acento escrito: si es una palabra conocida, se usa su forma acentuada.
  if (k in SIN_ACENTO && !letras.some((l) => l.acento)) letras = separarLetras(SIN_ACENTO[k]);

  // Paso 1: agrupar en sonidos (vocales, diptongos y consonantes).
  const sonidos = []; // { texto, nucleo, acento }
  let hInicial = false;
  for (let i = 0; i < letras.length; i++) {
    const l = letras[i];
    const sig = letras[i + 1];

    if (l.vocal) {
      // Hay diptongo si la segunda vocal no lleva diéresis y la primera no carga acento
      // ni espíritu (en griego esas marcas se escriben sobre la segunda vocal del diptongo).
      const par = sig && sig.vocal ? l.base + sig.base : '';
      const esDiptongo =
        par in DIPTONGOS && !sig.dieresis && !l.acento && !l.dieresis &&
        !/[̓̔]/.test(l.marcas);
      if (esDiptongo) {
        if (sig.aspero && sonidos.length === 0) hInicial = true;
        sonidos.push({ texto: DIPTONGOS[par], nucleo: true, acento: sig.acento });
        i++;
      } else {
        if (l.aspero && sonidos.length === 0) hInicial = true;
        sonidos.push({ texto: VOCALES[l.base], nucleo: true, acento: l.acento });
      }
      continue;
    }

    if (l.base === 'γ') {
      if (sig && GAMMA_NASAL.has(sig.base)) sonidos.push({ texto: 'n' });
      else sonidos.push({ texto: G });
      continue;
    }

    if (l.base === 'λ' && sig && sig.base === 'λ') {
      // «λλ» se deja en una sola «l»: escrita «ll» se leería como la elle española.
      continue;
    }

    // «θθ» (Μαθθαῖος) se escribe «tth»: «thth» no hay quien lo lea.
    if (l.base === 'θ' && sig && sig.base === 'θ') {
      sonidos.push({ texto: 't' });
      continue;
    }

    // El espíritu áspero sobre la ro inicial (ῥ) no se pronuncia aparte.
    sonidos.push({ texto: CONSONANTES[l.base] });
  }

  // Paso 2: tilde. Solo si hay más de una sílaba; si la palabra trae dos acentos
  // (por una enclítica que le sigue), se conserva el primero, que es el propio.
  const nucleos = sonidos.filter((s) => s.nucleo);
  const silabas = nucleos.length;
  // Palabra de varias sílabas sin acento escrito: son las enclíticas (ἐστιν, εἰμι, τινες,
  // ποτε…), que se apoyan en la palabra anterior. Su acento propio va en la última sílaba
  // (ἐστίν, εἰμί, τινές, ποτέ), y sin tilde el lector de español diría «éstin».
  if (silabas > 1 && !nucleos.some((s) => s.acento)) nucleos[silabas - 1].acento = true;
  let puesta = false;
  let salida = hInicial ? 'h' : '';
  for (const s of sonidos) {
    if (s.nucleo && s.acento && silabas > 1 && !puesta) {
      salida += conTilde(s.texto);
      puesta = true;
    } else {
      salida += s.texto;
    }
  }

  // Paso 3: la «g» siempre suena suave como en «gato»; delante de e/i se escribe «gu»,
  // y si después viene una «u» que sí suena, esa «u» lleva diéresis («güe», «güi»).
  return salida
    .replace(new RegExp(G + 'u(?=[eéií])', 'g'), 'gü')
    .replace(new RegExp(G + '(?=[eéií])', 'g'), 'gu')
    .replaceAll(G, 'g');
}

/**
 * Devuelve cómo se pronuncia una palabra griega, escrita para un lector de español.
 * Si recibe varias palabras separadas por espacios, las convierte una por una.
 * Los signos «¦» y «‿» que traen algunos datos para unir dos palabras cuentan como espacio.
 * @param {string} palabra  ej. «μαθητεύσατε»
 * @returns {string}        ej. «mathetéusate»
 */
export function pronunciarGriego(palabra) {
  if (typeof palabra !== 'string') return '';
  return palabra
    .split(/[\s¦‿]+/)
    .map(pronunciarUna)
    .filter(Boolean)
    .join(' ');
}
