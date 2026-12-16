// Arma las «piezas» de cada palabra hebrea o aramea y las raíces del léxico.
//   Uso:  node herramientas/armar-partes.mjs            (los 39 libros y raices.json)
//         node herramientas/armar-partes.mjs GEN PSA    (solo esos libros)
//         node herramientas/armar-partes.mjs raices     (solo raices.json)
//         --ver agrega ejemplos de lo que no se pudo alinear o repartir.
//   Prueba: node herramientas/armar-partes.test.mjs
// Salida (cada archivo se guarda apenas está listo):
//   fuentes/extra/partes/<LIBRO>.json  capítulos → versículos → palabras; cada palabra es null o
//                                      [[formaHebrea, pronunciación, sentidoEs, strongONull], ...]
//   fuentes/extra/raices.json          { "H1008": { de:["H1004","H0410"], tipo:"compuesto", propio:true }, ... }
// Fuentes:
//   Open Scriptures Hebrew Bible (github.com/openscriptures/morphhb): lemas y morfología CC BY 4.0, texto WLC
//   de dominio público. Diccionario de Strong hebreo y griego (github.com/openscriptures/strongs): dominio público.
// Lo descargado es solo dato: se lee como texto, nunca se ejecuta.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pronunciarHebreo } from './pronunciacion-hebreo.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(RAIZ, 'fuentes', 'cache', 'partes');
const SALIDA = join(RAIZ, 'fuentes', 'extra');
const DATA = join(RAIZ, 'app', 'data');

// Código del proyecto → nombre del archivo en OSHB.
export const LIBROS = {
  GEN: 'Gen', EXO: 'Exod', LEV: 'Lev', NUM: 'Num', DEU: 'Deut', JOS: 'Josh', JDG: 'Judg', RUT: 'Ruth', '1SA': '1Sam', '2SA': '2Sam',
  '1KI': '1Kgs', '2KI': '2Kgs', '1CH': '1Chr', '2CH': '2Chr', EZR: 'Ezra', NEH: 'Neh', EST: 'Esth', JOB: 'Job', PSA: 'Ps', PRO: 'Prov',
  ECC: 'Eccl', SNG: 'Song', ISA: 'Isa', JER: 'Jer', LAM: 'Lam', EZK: 'Ezek', DAN: 'Dan', HOS: 'Hos', JOL: 'Joel', AMO: 'Amos',
  OBA: 'Obad', JON: 'Jonah', MIC: 'Mic', NAM: 'Nah', HAB: 'Hab', ZEP: 'Zeph', HAG: 'Hag', ZEC: 'Zech', MAL: 'Mal',
};

// ── Descargas ────────────────────────────────────────────────────────────────
async function bajar(ruta, final) {
  const archivo = join(CACHE, ruta.replace(/\//g, '_'));
  const enDisco = await readFile(archivo, 'utf8').catch(() => '');
  if (enDisco.trimEnd().endsWith(final)) return enDisco; // completa: no se vuelve a bajar
  const r = await fetch(`https://raw.githubusercontent.com/${ruta}`);
  if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
  const t = await r.text();
  if (!t.trimEnd().endsWith(final)) throw new Error(`${ruta}: descarga incompleta`);
  await mkdir(CACHE, { recursive: true });
  await writeFile(archivo, t);
  return t;
}
const STRONG_H = 'openscriptures/strongs/master/hebrew/StrongHebrewG.xml';
export const bajarOsh = (id) => bajar(`openscriptures/morphhb/master/wlc/${LIBROS[id]}.xml`, '</osis>');

// Misma normalización que strong() en armar-datos.mjs.
export const strong = (s) => { const m = /^([HG])0*(\d+)/.exec(String(s || '').trim()); return m ? m[1] + m[2].padStart(4, '0') : ''; };
const atributo = (txt, n) => new RegExp(`(?:^|\\s)${n}="([^"]*)"`).exec(txt)?.[1];

// ── Sentidos en español ──────────────────────────────────────────────────────
// El léxico en español del proyecto es traducción automática. Estas entradas no casan con la definición
// de Strong de su propio número (revisadas a mano contra ella); aquí va el sentido que da Strong.
export const CORRECCIONES = {
  H0853: 'marca de objeto', H0639: 'nariz, ira', H5892: 'ciudad', H3651: 'así, correcto', H0899: 'vestido, ropa', H5483: 'caballo', H0589: 'yo',
  H1984: 'alabar, jactarse', H1540: 'descubrir, desterrar', H6051: 'nube', H2490: 'profanar, comenzar', H3240: 'dejar, poner', H6031: 'afligir, humillar',
  H6471: 'paso, vez', H1293: 'bendición', H6467: 'obra, hecho', H6918: 'santo', H7105: 'cosecha, siega', H7523: 'matar, asesinar', H7657: 'setenta',
  H5749: 'testificar, advertir', H7114: 'acortar, segar', H8628: 'tocar trompeta, clavar', H2945: 'niños pequeños', H4609: 'grada, subida',
  H6571: 'jinete, caballo', H4932: 'segundo, doble', H1580: 'recompensar, destetar', H5437: 'rodear, dar vuelta', H8002: 'ofrenda de paz',
  H6040: 'aflicción, miseria', H5193: 'plantar', H5186: 'extender', H5462: 'cerrar', H7521: 'complacerse, aceptar', H3754: 'viña',
  H1875: 'buscar, consultar', H1245: 'buscar, pedir', H5545: 'perdonar', H7617: 'llevar cautivo', H6030: 'responder, contestar', H7462: 'pastorear, apacentar',
  H6869: 'angustia, aflicción', H4723: 'esperanza, depósito de agua', H5243: 'circuncidar', H7497: 'gigante', H5526: 'cubrir, cercar', H2007: 'ellas, estas',
  H7230: 'multitud, abundancia', H0068: 'piedra', H1588: 'huerto, jardín', H7999: 'pagar, completar', H5128: 'oscilar, vagar', H5130: 'mecer, ofrecer',
  H4327: 'género, especie', H2502: 'armarse, rescatar', H8537: 'integridad, inocencia', H3603: 'talento, pan redondo',
  H6565: 'romper, anular', H7045: 'maldición', H0339: 'costa, isla', H7068: 'celo, celos', H8336: 'lino fino, mármol',
  H6049: 'nublar, hacer magia', H6057: 'rama', H6056: 'rama', H6058: 'ramoso', H6059: 'adornar con collar', H6060: 'collar', H6062: 'anaceo', H6045: 'tarea, asunto',
  H0830: 'muladar, basurero', H6337: 'oro puro', H6506: 'mula', H6336: 'puthita', H5906: 'Osa Mayor', H3526: 'lavar', H6866: 'quemar, tostar', H6407: 'paltita', H0226: 'señal', H0370: '¿de dónde?',
  H3322: 'colocar, poner', H7110: 'ira, enojo', H1295: 'estanque', H4869: 'refugio alto', H1687: 'santuario', H3326: 'cama, lecho', H0441: 'jefe, caudillo',
  H1305: 'purificar, escoger', H1300: 'relámpago, resplandor', H4805: 'rebelión', H0249: 'nativo, indígena', H2550: 'compadecer, perdonar', H0801: 'ofrenda encendida',
  H0178: 'médium, nigromante', H3985: 'rehusar', H4394: 'consagración, engaste', H7620: 'semana', H8302: 'coraza', H3595: 'lavacro, caldera', H8577: 'monstruo marino, dragón',
  H6679: 'cazar', H2266: 'unir, juntar', H6190: 'prepucio', H5716: 'adorno', H2790: 'arar, callar', H1472: 'cuerpo, cadáver', H1546: 'cautividad, destierro',
  H3906: 'opresión, aflicción', H2805: 'cinto bordado', H1324: 'bato (medida)', H5953: 'maltratar, rebuscar', H2717: 'secar, desolar', H3515: 'pesado, grave', H1400: 'hombre',
  H2793: 'bosque', H5475: 'consejo, secreto', H3384: 'lanzar, instruir', H5329: 'dirigir, sobresalir', H2342: 'girar, retorcerse',
  H5978: 'con, junto a', H3778: 'caldeo', H1116: 'lugar alto', H0595: 'yo', H0587: 'nosotros', H0859: 'tú',
  // Nombres propios que el léxico describe sin decir el nombre, o traduce mal. Grafía de la Reina-Valera 1909.
  H1168: 'Baal', H1390: 'Gabaa', H3097: 'Joab', H3091: 'Josué', H1391: 'Gabaón', H3092: 'Josaphat', H5103: 'río, Éufrates', H3414: 'Jeremías',
  H5321: 'Nephtalí', H1968: 'Hemán', H3442: 'Jesuá', H1387: 'Gabaa', H3110: 'Johanán', H3100: 'Joel', H1053: 'Beth-semes', H3096: 'Jahaz', H4266: 'Mahanaim',
  H2023: 'Hor', H6061: 'Anac', H3101: 'Joas', H3107: 'Jozabad', H5798: 'Uzza', H3098: 'Joah', H6084: 'Ophra', H2767: 'Horma', H2147: 'Zichri', H3088: 'Joram',
  H0362: 'Elim', H1109: 'Balaam', H0357: 'Ajalón', H1176: 'Baal-zebub', H8487: 'Temán', H1187: 'Baal-peor', H4024: 'Migdol', H7141: 'Coré',
  H3324: 'Izhar', H0348: 'Jezabel', H4762: 'Maresa', H8620: 'Tecoa', H5020: 'Nabucodonosor', H2768: 'Hermón', H6085: 'Ephrón', H0356: 'Elón',
  H8396: 'Tabor', H1111: 'Balac', H5177: 'Naasón', H1673: 'Doeg', H6005: 'Emmanuel', H1721: 'Dodanim',
  // Segunda revisión, sentido por sentido contra la definición de Strong.
  H3117: 'día', H3118: 'día', H0251: 'hermano', H6635: 'ejército', H3444: 'salvación', H6607: 'entrada, puerta', H5331: 'perpetuidad, siempre', H4948: 'peso',
  H4631: 'cueva', H0905: 'aparte, solo', H6485: 'visitar, contar', H3034: 'alabar, agradecer', H1157: 'por, a favor de', H4503: 'ofrenda, don', H7637: 'séptimo',
  H0753: 'largo, longitud', H4616: 'por causa de, para que', H7133: 'ofrenda, oblación', H0520: 'codo (medida)', H0970: 'joven, muchacho', H5116: 'morada, pastizal',
  H6923: 'salir al encuentro', H4334: 'llanura, rectitud', H3323: 'aceite fresco', H2280: 'atar, ceñir', H4751: 'amargo, amargura', H3341: 'encender, quemar',
  H8251: 'abominación, ídolo', H3342: 'lagar', H6672: 'mediodía', H4307: 'guardia, cárcel', H7494: 'terremoto, temblor', H5352: 'quedar limpio', H6079: 'párpado',
  H0591: 'nave, flota', H2527: 'calor', H6601: 'persuadir, seducir', H8426: 'acción de gracias, alabanza', H6310: 'boca', H0369: 'no hay, no', H3808: 'no',
  H3548: 'sacerdote', H4100: '¿qué?, ¿cómo?', H4101: '¿qué?, ¿cómo?', H4479: '¿quién?', H0718: '¡he aquí!', H0335: '¿dónde?', H0346: '¿dónde?',
  H6999: 'quemar incienso, ofrecer', H8130: 'odiar', H8121: 'sol', H8127: 'diente, marfil', H3588: 'porque, que', H5927: 'subir, ascender',
  H2617: 'misericordia, bondad', H3259: 'citar, reunirse', H5470: 'cárcel', H0380: 'niña del ojo', H6064: 'multar', H7034: 'despreciar', H3785: 'hechicería',
  H3733: 'cordero, ariete', H3420: 'palidez, añublo', H2270: 'compañero', H0457: 'ídolo, cosa vana', H6358: 'abierto', H5985: 'amonita', H0948: 'lino fino',
  H2368: 'sello', H6163: 'árabe', H5057: 'príncipe', H7261: 'príncipe', H8342: 'alegría', H0937: 'desdén', H5358: 'vengar, castigar', H2874: 'matanza',
  H5397: 'aliento, espíritu', H5034: 'marchitarse, despreciar', H2492: 'soñar', H2138: 'varón', H2279: 'unión, juntura', H4615: 'profundidad, abismo',
  H8539: 'asombrarse', H1238: 'ser frondoso, vaciar', H7448: 'freno, cabestro', H7021: 'ricino', H0809: 'pastel de pasas', H0624: 'umbral, depósito',
  H7286: 'someter, derrotar', H6982: 'viga, madero', H3746: 'cario, guardia', H4680: 'exprimir', H8128: 'diente', H2820: 'retener, refrenar',
  H8173: 'untar, deleitarse', H3849: 'log (medida)', H8443: 'cima, altura', H0928: 'sobresalto, terror', H4744: 'convocación, asamblea', H4947: 'dintel',
  H5449: 'cargador', H5238: 'tesoro, cosa preciosa', H3834: 'torta, pan', H7118: 'fin, parte', H0181: 'tizón', H2571: 'armado, alistado',
  H2522: 'debilitar, postrar', H2231: 'flujo, secreción', H8350: 'bermellón', H0916: 'bedelio', H6117: 'suplantar', H4184: 'palpar, sentir',
  H7786: 'reinar, gobernar', H3928: 'enseñado, discípulo', H3596: 'bribón, avaro', H0822: 'celosía', H6632: 'litera, palanquín', H4262: 'deseable, cosa preciosa',
  H2786: 'rechinar los dientes', H1602: 'aborrecer', H8327: 'arrancar de raíz', H5856: 'ruinas, escombros', H0680: 'reservar, apartar', H5332: 'sangre, jugo',
  H4185: 'quitar, remover', H2879: 'cocinera', H6858: 'capitel', H6122: 'sutileza, astucia', H7096: 'cortar, acortar', H2378: 'visión, aparición',
  H2827: 'debilitar, desmenuzar', H2325: 'poner en peligro', H7266: 'rabia, furia', H8215: 'bajo, humilde', H8217: 'bajo, humilde', H7807: 'humilde, abatido',
  H6422: 'cierto, fulano', H4045: 'reprensión, reproche', H1671: 'anhelo, nostalgia', H7201: 'milano, ave rapaz', H1676: 'milano', H1788: 'íbice', H7527: 'perforar',
  H5746: 'hornear', H7827: 'onique', H2915: 'enlucido, revoque', H4779: 'rebelde', H2095: 'tener cuidado', H5634: 'rama', H3261: 'barrer', H5533: 'arriesgar',
  H5497: 'vestidura, ropa', H8237: 'pabellón real', H5951: 'regocijo, júbilo', H4502: 'príncipe, ungido', H0596: 'quejarse, murmurar', H5727: 'deleitarse',
  H0625: 'recolección', H2926: 'cubrir, techar', H6120: 'acechador, suplantador', H0020: 'melón, sandía', H1208: 'inaccesible, vendimia', H8629: 'toque de trompeta',
  H7318: 'alabanza, exaltación', H1812: 'goteo', H0418: 'madera de algum', H0484: 'madera de algum', H1963: '¿cómo?', H7520: 'mirar con envidia',
  H3963: 'létek (medida)', H7945: 'que, de', H3553: 'yelmo, casco', H6959: 'yelmo, casco', H7534: 'delgado, magro', H5197: 'gotear, destilar',
  H5188: 'gota, colgante', H5189: 'sarmiento, zarcillo', H2150: 'sarmiento, ramo', H5194: 'plantación', H5190: 'levantar', H5191: 'levantar', H5192: 'peso, carga',
  H2162: 'designio, intriga', H5183: 'reposo, quietud', H4371: 'tributo, impuesto', H3737: 'turbante', H3453: 'anciano', H6004: 'oscurecer, opacar', H7585: 'Seol',
  H3069: 'Jehová', H2680: 'manahetita',
  // Segunda revisión de nombres: cotejados con el versículo de la Reina-Valera 1909.
  H3130: 'José', H3448: 'Isaí', H1408: 'Gad', H4507: 'Meni', H8202: 'Saphat', H8197: 'Sephuphim', H8203: 'Sephatías', H1301: 'Barac', H5270: 'Noa',
  H2148: 'Zacarías', H2608: 'Hananías', H2619: 'Hasadías', H1183: 'Bealías', H1188: 'Baal-perasim', H1190: 'Baal-salisa', H1193: 'Baal-tamar', H1191: 'Baalath',
  H3144: 'Josías', H2540: 'Hamón', H3048: 'Jedaía', H4407: 'Millo', H5121: 'Najoth', H8480: 'Thahath', H3440: 'Isui', H2621: 'Hosa', H1296: 'Berechías',
  H5871: 'Ain', H5740: 'Eder', H3114: 'Joiarib', H8274: 'Serebías', H1587: 'Gemarías', H8485: 'Tema', H6404: 'Pelet', H6410: 'Pelatías', H1647: 'Gersón',
  H3438: 'Isua', H3109: 'Joa', H7320: 'Romamti-ezer', H2811: 'Hasabías', H1052: 'Beth-san', H1175: 'Bealoth', H0359: 'Elath', H1196: 'Baana', H2047: 'Atach',
  H3567: 'Ciro', H5129: 'Noadías', H1171: 'Baal-gad', H5864: 'Iim', H0392: 'Achzib', H2815: 'Hasub', H5863: 'Ije-abarim', H3435: 'Isbac', H2503: 'Heles',
  H2807: 'Hasuba', H6411: 'Pelaía', H6054: 'Anani', H8436: 'Tilón', H3433: 'Jasubi-lehem', H8434: 'Tholad', H3439: 'Jesohaía', H1186: 'Baal-meón', H1938: 'Odavia',
  H2228: 'Zeraías', H3087: 'Josadac', H5901: 'Iri', H4447: 'Molechet', H0593: 'Aniam', H6000: 'Amal', H1936: 'Hod', H5738: 'Heder', H8475: 'Tharea',
  H1294: 'Beracah', H3434: 'Jasobam', H1182: 'Beel-iada', H7780: 'Sophach', H3428: 'Isebeab', H2387: 'Hezir', H3436: 'Josbecasa', H2607: 'Hanani',
  H0358: 'Elón-beth-hanán', H1201: 'Baasa', H7906: 'Sochó', H6406: 'Palti', H6048: 'Anamelech', H5907: 'Achbor', H6503: 'Parbar', H1184: 'Baal de Judá',
  H1178: 'Baal-hasor', H3430: 'Isbi-benob', H5722: 'Adino', H1113: 'Belsasar', H5618: 'Sophereth', H3443: 'Jesuá', H0390: 'Accad', H7740: 'Shave', H1967: 'Hemán',
  H3102: 'Job', H1050: 'Beth-rehob', H3116: 'Jucal', H5735: 'Adada', H5725: 'Adullam', H5723: 'Adithaim', H6044: 'Anim', H1054: 'Beth-tappua', H2547: 'Humta',
  H3726: 'Haammonai', H3416: 'Irpeel', H1088: 'Bala', H0588: 'Anaarath', H1048: 'Beth-passes', H0407: 'Achsaph', H0129: 'Adami', H0128: 'Adama', H5905: 'Ir-semes',
  H1667: 'Gath-rimmón', H1937: 'Odevía', H4368: 'Mechona', H3412: 'Jarmuth', H3113: 'Joiacim', H3111: 'Joiada', H3437: 'Jasub', H2507: 'Helec', H1194: 'Beón',
  H2769: 'Hermonitas', H1174: 'Baal-hamón',
};
// En participio («roé», el que pastorea) Strong da el oficio: «shepherd, pastor».
// La letra es la conjugación: q = qal, p = piel, h = hifil.
const EN_PARTICIPIO = {
  H7462q: 'pastor, el que pastorea', H7473q: 'pastor', H8199q: 'juez, el que juzga', H1350q: 'redentor, el que rescata', H6822q: 'centinela, el que vigila',
  H5608q: 'escriba, el que escribe', H3335q: 'alfarero, el que forma', H8104q: 'guardián, el que guarda', H7495q: 'médico, el que sana', H3467h: 'salvador, el que salva',
  H8334p: 'servidor, el que sirve', H0341q: 'enemigo, contrario', H8130q: 'enemigo, el que odia', H8130p: 'enemigo, el que odia', H6887q: 'adversario, el que oprime',
  H3427q: 'habitante, el que habita', H7392q: 'jinete, el que monta', H5065q: 'capataz, el que oprime', H3289q: 'consejero, el que aconseja', H7291q: 'perseguidor, el que persigue',
  H5826q: 'ayudador, el que ayuda', H5503q: 'mercader, el que comercia', H7402q: 'mercader, el que comercia', H7860q: 'oficial, capataz', H2859q: 'suegro', H1505q: 'adivino', H0157p: 'amante, el que ama',
};
const oficio = (s, morfo) => (/^V.r/.test(morfo) && EN_PARTICIPIO[s + morfo[1]]) || '';
const SOLO_DE_NOMBRE = { H8227: 'Saphán' }; // el mismo número es también el damán (Lv 11:5)
let lex = {};
let propios = new Set(); // números que Strong tiene por nombre propio
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const NO_ES_NOMBRE = /^(Nombre|Ciudad|Lugar|Hijo|Hija|Un|Una|El|La|Los|Las|Rey|Reina|Pueblo|Varios|Monte|Tribu|Hombre|Mujer|En|Casa|Sin)(?=\s|$)/;
// Corta la definición en los separadores y deja uno o dos sentidos. En los nombres propios, solo el nombre.
export function glosa(s, morfo = '') {
  if (!s) return '';
  if (oficio(s, morfo)) return oficio(s, morfo);
  if (/^Np/.test(morfo) && SOLO_DE_NOMBRE[s]) return SOLO_DE_NOMBRE[s];
  if (CORRECCIONES[s]) return CORRECCIONES[s];
  const propio = /^Np/.test(morfo) && propios.has(s); // «Lo-debar»: lo = no, aunque esté dentro de un nombre
  const [original, , def = ''] = lex[s] || [];
  const partes = [...new Set(def.replace(/["«»§[\]]/g, '').replace(/\d+[a-z]?\d*\)/g, ' / ').replace(/\([^)]*\)?/g, ' ').replace(/(^|\/)\s*\d+[a-z]?(?=\s)/g, '$1 ').replace(/^\s*(?:nombre|verbo|adjetivo)\s*:/, '')
    .split(propio ? /\s*(?:[/;,:=|—]|\s-\s|\.)\s*/ : /\s*(?:[/;,:=|—]|\s-\s)\s*/).map((x) => x.replace(/\s+/g, ' ').trim().replace(/\s+(?:m|f|mpl|fpl|n)\.?$/, '')).filter((x) => (x.length > 1 || x === 'a') && !/^(?:número )?\d+º?$/.test(x)))];
  if (propio) {
    if (/^[A-ZÁÉÍÓÚ]/.test(partes[0] || '') && !NO_ES_NOMBRE.test(partes[0]) && partes[0].length <= 30) return partes[0];
    const p = pronunciarHebreo((original || '').split(/[,;]/)[0].trim());
    return p ? `${p.split(/([ -])/).map(mayus).join('')} (nombre)` : 'nombre propio';
  }
  let o = partes[0] || '';
  if (partes[1] && `${o}, ${partes[1]}`.length <= 28) o += `, ${partes[1]}`;
  return o.length > 36 ? `${o.slice(0, 35).trimEnd()}…` : o;
}

const PREFIJO = { b: 'en, con', l: 'a, para', k: 'como', m: 'de, desde', c: 'y', s: 'que', d: 'el / la', i: '¿acaso…?' };
const PREFIJO_CON_ARTICULO = { b: 'en el / la', l: 'al / a la', k: 'como el / la', m: 'del / de la' };
const SUFIJO = { // [posesivo, objeto, tras preposición]
  '1s': ['mi, mío', 'me, a mí', 'mí'], '2ms': ['tu, tuyo', 'te, a ti', 'ti'], '2fs': ['tu, tuyo (de mujer)', 'te, a ti (mujer)', 'ti (mujer)'],
  '3ms': ['su, de él', 'lo, a él', 'él'], '3fs': ['su, de ella', 'la, a ella', 'ella'], '1p': ['nuestro', 'nos, a nosotros', 'nosotros'],
  '2mp': ['de ustedes', 'a ustedes', 'ustedes'], '2fp': ['de ustedes (mujeres)', 'a ustedes (mujeres)', 'ustedes (mujeres)'],
  '3mp': ['su, de ellos', 'los, a ellos', 'ellos'], '3fp': ['su, de ellas', 'las, a ellas', 'ellas'],
};
const PLURAL = /^(N[a-z][a-z]|A[a-z][a-z]|V.[rs][a-z])[pd]/;
function sentidoSufijo(m, dueno, esOficio) {
  if (m === 'Td') return PLURAL.test(dueno) ? 'los / las' : 'el / la'; // en arameo el artículo va al final: «malká» = rey + el
  if (m === 'Sd') return 'hacia';
  if (m === 'Sh' || m === 'Sn') return 'terminación de énfasis';
  const [, per, gen, num] = /^Sp(\d)(.)(.)$/.exec(m) || [];
  const f = per && SUFIJO[per === '1' ? `1${num}` : per + (gen === 'c' ? 'm' : gen) + num];
  if (!f) return '';
  if (/^[NA]/.test(dueno) || /^V.s/.test(dueno) || /^V[NPH]r/.test(dueno) || esOficio) return f[0]; // nombres, adjetivos, pasivos y oficios: «mi pastor»
  if (/^V.[acr]/.test(dueno)) return `${f[0].split(',')[0]} / ${f[1].split(',')[0]}`; // el infinitivo y el participio admiten los dos usos
  if (/^V/.test(dueno) || /^To/.test(dueno)) return f[1];
  if (/^[TD]/.test(dueno)) return { '1s': 'yo', '2ms': 'tú', '2fs': 'tú (mujer)' }[per === '1' ? `1${num}` : per + gen + num] || f[2]; // «hinení»: he aquí + yo
  return f[2];
}

// ── Lectura de OSHB ──────────────────────────────────────────────────────────
const soloLetras = (s) => s.normalize('NFD').replace(/[^א-ת]/g, '');
// Letras y vocales; fuera acentos de canto, méteg, maqaf y puntuación.
export const sinAcentos = (s) => s.normalize('NFD').replace(/[^א-תְ-ׇּׁׂ]/g, '');

// Palabras en orden. El qere y el ketiv van los dos: se usa el que traiga el proyecto.
export function leerOsh(xml) {
  const palabras = [];
  let ref = '';
  const cuerpo = xml.slice(xml.indexOf('<div ')).replace(/<catchWord>[\s\S]*?<\/catchWord>/g, '');
  for (const m of cuerpo.matchAll(/<verse osisID="([^"]+)"|<w ([^>]*)>([\s\S]*?)<\/w>/g)) {
    if (m[1]) { ref = m[1]; continue; }
    const segs = m[3].replace(/<[^>]*>/g, '').split('/').filter((x) => soloLetras(x));
    const morfo = atributo(m[2], 'morph') || '';
    palabras.push({ ref, segs, lema: (atributo(m[2], 'lemma') || '').split('/'), morfo: morfo.slice(1).split('/'), k: soloLetras(segs.join('')) });
  }
  return palabras;
}
// Versículos que se numeran distinto en hebreo y en las Biblias en español: wlc → [kjv...]
export function leerMapa(xml) {
  const mapa = {};
  for (const m of xml.matchAll(/<verse wlc="([^"!]+)[^"]*" kjv="([^"!]+)[^"]*"/g)) (mapa[m[1]] ||= new Set()).add(m[2]);
  return mapa;
}
export const bajarMapa = async () => leerMapa(await bajar('openscriptures/morphhb/master/wlc/VerseMap.xml', '</verseMap>'));

// ── Alineación ───────────────────────────────────────────────────────────────
// Diferencia mínima entre dos secuencias (Myers). Devuelve los pares [i, j] iguales, en orden.
export function alinear(a, b) {
  const n = a.length, m = b.length, max = n + m;
  const v = new Int32Array(2 * max + 3), huella = [];
  for (let d = 0; d <= max; d++) {
    huella.push(v.slice(max - d, max + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[max + k - 1] < v[max + k + 1]) ? v[max + k + 1] : v[max + k - 1] + 1;
      while (x < n && x - k < m && a[x] === b[x - k]) x++;
      v[max + k] = x;
      if (x < n || x - k < m) continue;
      const pares = [];
      let i = n, j = m;
      for (let e = d; e >= 0; e--) {
        const val = (q) => huella[e][q + e], q = i - j;
        const pq = q === -e || (q !== e && val(q - 1) < val(q + 1)) ? q + 1 : q - 1;
        const pi = e === 0 ? 0 : val(pq), pj = e === 0 ? 0 : pi - pq;
        while (i > pi && j > pj) { i--; j--; pares.push([i, j]); }
        i = pi; j = pj;
      }
      return pares.reverse();
    }
  }
  return [];
}

// ── Pronunciación de cada pieza ──────────────────────────────────────────────
// Se pronuncia la palabra ENTERA y se reparte lo dicho entre sus letras: así las piezas sumadas
// suenan siempre igual que la palabra (una pieza leída suelta puede cambiar de sonido o de tilde).
const PLANA = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };
const SON = {
  א: [''], ע: [''], ב: ['b', 'v'], ג: ['g', 'gu'], ד: ['d'], ה: ['h', ''], ו: ['v', ''], ז: ['z'], ח: ['j'], ט: ['t'], י: ['y', '', 'i'], כ: ['k', 'j'], ך: ['j', 'k'],
  ל: ['l'], מ: ['m'], ם: ['m'], נ: ['n'], ן: ['n'], ס: ['s'], פ: ['p', 'f'], ף: ['f', 'p'], צ: ['ts'], ץ: ['ts'], ק: ['k'], ר: ['r'], ש: ['sh', 's', ''], ת: ['t'],
};
const VOC = {
  'ְ': ['', 'e'], 'ֱ': ['e'], 'ֲ': ['a'], 'ֳ': ['o'], 'ִ': ['i'], 'ֵ': ['e'], 'ֶ': ['e'], 'ַ': ['a'],
  'ָ': ['a', 'o'], 'ֹ': ['o'], 'ֺ': ['o'], 'ֻ': ['u'], 'ׇ': ['o'],
};
const DAGUESH = 'ּ';
function repartir(letras, dicho) {
  const plano = [...dicho].map((c) => PLANA[c] || c).join('');
  const N = plano.length, L = letras.length;
  const opciones = letras.map((l, i) => {
    const c = l[0], marcas = [...l.slice(1)], vocal = marcas.filter((x) => VOC[x]);
    let voc = vocal.length ? VOC[vocal[0]] : [''];
    if (vocal.length > 1) voc = ['ayi', 'ai', 'a'];
    if (!vocal.length && c === 'ו' && l.includes(DAGUESH)) voc = ['u', ''];
    if (!vocal.length && c === 'י') voc = ['i', ''];
    const o = [];
    for (const x of SON[c]) {
      for (const y of voc) {
        o.push([x + y, 0]);
        if (i === L - 1 && y === 'a' && 'חעה'.includes(c)) o.push([`a${x}`, 0]); // patah furtivo: «rúaj»
      }
      for (const y of ['', 'a', 'e', 'i', 'o', 'u', 'ai', 'ei']) if (!voc.includes(y)) o.push([x + y, 2]); // vocal inesperada
    }
    o.push(['', 3]);
    return o;
  });
  const costo = Array.from({ length: L + 1 }, () => new Array(N + 1).fill(Infinity)), desde = costo.map((f) => f.map(() => -1));
  costo[0][0] = 0;
  for (let i = 0; i < L; i++) for (let p = 0; p <= N; p++) {
    if (costo[i][p] === Infinity) continue;
    for (const [t, c] of opciones[i]) {
      const q = p + t.length;
      if (plano.startsWith(t, p) && costo[i][p] + c < costo[i + 1][q]) { costo[i + 1][q] = costo[i][p] + c; desde[i + 1][q] = p; }
    }
  }
  if (costo[L][N] > 4) return null; // no se puede repartir con confianza
  const cortes = [N];
  for (let i = L, p = N; i > 0; i--) { p = desde[i][p]; cortes.unshift(p); }
  return cortes; // cortes[i] = dónde empieza a sonar la letra i
}
const esVocal = (c) => /[aeiouáéíóú]/.test(c || '');
// letras: la palabra letra por letra, cada una con sus puntos. largos: cuántas letras tiene cada pieza.
function pronunciarPiezas(palabra, letras, largos, tipos) {
  const dicho = pronunciarHebreo(palabra).replace(/-+$/, '');
  const nombre = /^(.+)-YHVH$/.exec(dicho); // el Nombre no se vocaliza: «la-YHVH» = la + YHVH
  if (nombre) {
    if (largos[largos.length - 1] !== 4) return null;
    if (largos.length === 2) return [nombre[1], 'YHVH'];
    const antes = pronunciarCortes(letras.slice(0, -4), nombre[1], largos.slice(0, -1), tipos);
    return antes && [...antes, 'YHVH'];
  }
  return /[^a-záéíóú]/.test(dicho) ? null : pronunciarCortes(letras, dicho, largos, tipos);
}
function pronunciarCortes(letras, dicho, largos, tipos) {
  const cortes = repartir(letras, dicho);
  if (!cortes) return null;
  const inicio = [], primera = []; // dónde empieza a sonar cada pieza y cuál es su primera letra
  let n = 0;
  for (const l of largos) { inicio.push(cortes[n]); primera.push(n); n += l; }
  inicio.push(dicho.length);
  for (let i = 1; i < largos.length; i++) {
    // «veesé» = ve + esé, no v + eesé: las dos vocales seguidas se reparten, una para cada pieza.
    if (tipos[i - 1] === 'prefijo') {
      const suyo = dicho.slice(inicio[i - 1], inicio[i]), v = inicio[i];
      if (suyo && ![...suyo].some(esVocal) && /[ְ-ׇ]/.test(letras[primera[i - 1]].slice(1).replace(DAGUESH, '')) && esVocal(dicho[v]) && esVocal(dicho[v + 1]) && (PLANA[dicho[v]] || dicho[v]) === (PLANA[dicho[v + 1]] || dicho[v + 1])) inicio[i]++;
    }
    if (tipos[i] !== 'sufijo') continue;
    // Sufijo sin vocal propia («-m», «-j», «-v»): toma la vocal que lo une a la raíz («devarám» = devar + ám, «roí» = ro + í).
    const trozo = dicho.slice(inicio[i], inicio[i + 1]);
    // Si la raíz termina en su propia «i» escrita con yod («pi-v», su boca), la vocal es de la raíz.
    const suya = letras[primera[i] - 1] === 'י' && /[ií]/.test(dicho[inicio[i] - 1] || '') && letras[primera[i]].length === 1;
    if (!suya && ![...trozo].some(esVocal) && esVocal(dicho[inicio[i] - 1]) && inicio[i] - 1 > inicio[i - 1]) inicio[i]--;
  }
  const salida = largos.map((_, i) => dicho.slice(inicio[i], inicio[i + 1]));
  return salida.every(Boolean) ? salida : null;
}

// ── Piezas de una palabra ────────────────────────────────────────────────────
// Etiquetas de OSHB con el lema corrido o incompleto. Clave: lema; valor: el lema que corresponde a cada segmento.
const LEMAS = { 'b/s/7945': ['b', 's', 'l'], 'c/l/337': ['c', '337', 'l'] }; // Ecl 8:17 beshel (be + shel partido), Ecl 4:10 veilo (y + ¡ay! + de él)
// Qué es cada segmento. Un número sobre un sufijo («mikém», H4480 sobre -kém) es de la palabra entera, no del sufijo.
function clasificar(o, lema) {
  return o.segs.map((_, i) => {
    if (i >= lema.length) return 'sufijo';
    if (!/^\d/.test(lema[i])) return 'prefijo';
    return /^S/.test(o.morfo[i]) && !/^T[dr]$/.test(o.morfo[i - 1] || '') ? 'sufijo' : 'raiz';
  });
}
// OSHB y el proyecto numeran distinto algunas palabras (variantes de la misma raíz, homónimos). Gana el del proyecto, para
// que la pieza abra la misma ficha que la palabra, salvo que ese número no exista o sus letras se parezcan menos a la forma.
// del proyecto > de OSHB, revisados uno por uno: ahí acierta OSHB
const DE_OSHB = new Set(['H3644>H3643', 'H4639>H4941', 'H5117>H3240', 'H0413>H0352', 'H2007>H2008', 'H4397>H4428', 'H7034>H7035', 'H6696>H3335', 'H0183>H0184', 'H0352>H0410', 'H1841>H1840']);
const DEL_PROYECTO = new Set([ // al revés: aquí acierta el proyecto aunque la forma se parezca más al otro
  'H1980>H3212', 'H3615>H0398', 'H2181>H2185', 'H0430>H0433', 'H0160>H0157', 'H3374>H3373', 'H5750>H5704', 'H2342>H2490', 'H2671>H2687', 'H0809>H0808',
  'H7065>H7069', 'H3896>H2416', 'H0113>H0136', 'H3814>H3858', 'H6038>H6031', 'H2532>H2530', 'H1431>H1419',
]);
const FINALES = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const llanas = (s) => [...soloLetras(s)].map((c) => FINALES[c] || c).join('');
function parecido(a, b) { // letras en común y en orden, de 0 a 1
  let f = new Array(b.length + 1).fill(0);
  for (const x of a) { const g = [0]; for (let j = 1; j <= b.length; j++) g[j] = x === b[j - 1] ? f[j - 1] + 1 : Math.max(f[j], g[j - 1]); f = g; }
  return (2 * f[b.length]) / (a.length + b.length || 1);
}
export function elegirStrong(osh, proyecto, forma) {
  if (!proyecto || osh === proyecto || !lex[proyecto]) return osh;
  if (!lex[osh]) return proyecto;
  if (/^H085[34]$/.test(osh) && /^H085[34]$/.test(proyecto)) return osh; // «et» de objeto y «et» con: la morfología de OSHB los distingue
  if (DE_OSHB.has(`${proyecto}>${osh}`)) return osh;
  const f = llanas(forma), p = (s) => Math.max(...lex[s][0].split(/[,;]/).map((x) => parecido(f, llanas(x))));
  return p(osh) > p(proyecto) + 1e-9 && !DEL_PROYECTO.has(`${proyecto}>${osh}`) ? osh : proyecto;
}
export function armarPiezas(palabra, o, delProyecto = '') {
  if (o.segs.length < 2 || o.segs.length !== o.morfo.length) return null;
  const lema = LEMAS[o.lema.join('/')] || o.lema;
  if (lema.length > o.segs.length || /k\/3606$/.test(lema.join('/'))) return null; // sin segmento propio (Am 6:14), o «kol» arameo partido en ka + l: mejor nada
  const largos = o.segs.map((s) => soloLetras(s).length);
  const letras = (sinAcentos(palabra).match(/[א-ת][^א-ת]*/g) || []).slice(0, largos.reduce((a, b) => a + b, 0)); // sin la marca de párrafo
  const tipos = clasificar(o, lema);
  const unaRaiz = tipos.filter((x) => x === 'raiz').length === 1;
  const pron = pronunciarPiezas(palabra, letras, largos, tipos);
  if (!pron) return null;
  const plural = PLURAL.test(o.morfo[tipos.indexOf('raiz')] || '');
  let n = 0;
  return o.segs.map((_, i) => {
    const forma = letras.slice(n, n += largos[i]).join('');
    const m = o.ref === 'Isa.34.16' && o.morfo[i] === 'Sn' ? 'Sp3fp' : o.morfo[i]; // «kibetsán»: las juntará; OSHB lo marca como énfasis
    let sentido, num = null;
    if (tipos[i] === 'raiz') {
      num = strong(`H${lema[i]}`);
      if (unaRaiz) num = elegirStrong(num, delProyecto, forma);
      sentido = glosa(num, m);
    }
    else if (tipos[i] === 'sufijo') {
      let d = i - 1;
      while (d > 0 && /^S[nh]/.test(o.morfo[d])) d--;
      sentido = sentidoSufijo(m, o.morfo[d], tipos[d] === 'raiz' && !!oficio(strong(`H${lema[d]}`), o.morfo[d]));
    } else {
      // La pregunta a veces viene etiquetada como artículo: se reconoce por su lema o porque la sigue «le» (Jue 14:15).
      const c = m === 'Ti' || (m === 'Td' && (lema[i] === 'i' || lema[i + 1] === 'l')) ? 'i' : m === 'Td' ? 'd' : m === 'Tr' ? 's' : lema[i];
      sentido = m === 'Rd' ? PREFIJO_CON_ARTICULO[c] : PREFIJO[c];
      if (m === 'Ti' && lema[i] === 'm') sentido = '¿qué?'; // Éx 4:2 «mazé»: ma + ze
      if (plural && c === 'd') sentido = 'los / las';
      if (plural && m === 'Rd') sentido = { b: 'en los / las', l: 'a los / las', k: 'como los / las' }[c] || sentido;
    }
    return [forma, pron[i], sentido || '', num];
  });
}

// ── Un libro ─────────────────────────────────────────────────────────────────
export function armarLibro(id, capitulos, oshPalabras, mapa) {
  const lista = [];
  capitulos.forEach((vs, c) => vs.forEach((ps, v) => ps.forEach((p, i) => lista.push({ c, v, i, t: p[0], s: p[2], k: soloLetras(p[0]) }))));
  // Los datos traen a veces la marca de párrafo (ס o פ) pegada al final: se quita si la palabra no existe así en OSHB.
  const vocabulario = new Set(oshPalabras.map((p) => p.k));
  for (const p of lista) if (!vocabulario.has(p.k) && /[ספ]$/.test(p.k) && vocabulario.has(p.k.slice(0, -1))) p.k = p.k.slice(0, -1);
  const salida = capitulos.map((vs) => vs.map((ps) => ps.map(() => null)));
  const est = { total: lista.length, alineadas: 0, otroVersiculo: 0, conVarias: 0, conPiezas: 0, sinPronunciacion: 0, strongDistinto: 0, sinSentido: 0, fallas: [], sueltas: [], distintos: [] };
  const hechas = new Set();
  for (const [a, b] of alinear(lista.map((p) => p.k), oshPalabras.map((p) => p.k))) {
    const p = lista[a], o = oshPalabras[b];
    const aqui = `${LIBROS[id]}.${p.c + 1}.${p.v + 1}`;
    if (mapa[o.ref] ? !mapa[o.ref].has(aqui) && o.ref !== aqui : o.ref !== aqui) { est.otroVersiculo++; est.distintos.push(['otro versículo', o.ref, aqui, p.t]); continue; }
    hechas.add(a); est.alineadas++;
    const raiz = o.lema.find((x) => /^\d/.test(x));
    if (raiz && p.s && strong(`H${raiz}`) !== p.s) { est.strongDistinto++; est.distintos.push(['Strong', aqui, p.t, p.s, raiz]); }
    if (o.segs.length < 2) continue;
    est.conVarias++;
    const piezas = armarPiezas(p.t, o, p.s);
    if (!piezas) { est.sinPronunciacion++; est.fallas.push([aqui, p.t, pronunciarHebreo(p.t), o.segs.join('/'), o.morfo.join('/')]); continue; }
    if (piezas.some((x) => !x[2])) { est.sinSentido++; est.fallas.push(['sin sentido', aqui, p.t, o.lema.join('/'), o.morfo.join('/')]); continue; } // etiqueta rara en la fuente: mejor nada
    est.conPiezas++;
    salida[p.c][p.v][p.i] = piezas;
  }
  lista.forEach((p, a) => { if (!hechas.has(a)) est.sueltas.push([`${p.c + 1}:${p.v + 1}`, p.t]); });
  return { salida, est };
}

// ── Raíces del léxico ────────────────────────────────────────────────────────
// Lee la derivación de Strong ya con sus números puestos («from H1004 and H0410; house of God;»).
const LENGUAS = 'Hebrew|Chaldee|Latin|foreign|Persian|Egyptian|Chaldean|Oriental|Aramaic|Syrian|Assyrian|Babylonian|Greek|Phoenician|Arabic|Sanscrit|African|Gallic|Celtic|Cyprian|Indian';
const R_ORIGEN = new RegExp(`\\b(?:${LENGUAS})(?: or (?:${LENGUAS}))? (?:origin|derivation)\\b`);
const R_REF = /[HG]\d{4}/g;
export function leerDerivacion(texto) {
  let t = ` ${texto.replace(/\s+/g, ' ').trim()} `;
  const completo = t;
  // «a primitive root; … used only as denominative from H7651»: la raíz no viene de su propio derivado.
  if (/^ ;? ?(?:(?:or|rarely|also)\b[^;]*;)* ?(?:apparently |probably |perhaps )?a primitive (?:root|verb)\b/.test(t.replace(/\(Aramaic\)/g, ''))) {
    return { de: [], tipo: 'raíz primaria', ...(/^[^;]*\b(?:probably|apparently|perhaps)\b/.test(t) && { dudoso: true }) };
  }
  t = t.replace(/regarded by some[^;]*;/g, ' ').replace(/\bwith(?: the)? [HG]\d{4} inserted\b/g, ' '); // opinión que el mismo Strong descarta; palabra intercalada
  const origen = R_ORIGEN.test(t);
  const dudoso = /\b(?:probabl[ye]|perhaps|apparently|possibly|uncertain|doubtful|seems)\b/.test(t);
  // Entre paréntesis van comparaciones y aclaraciones, no componentes. Excepción: «of Hebrew origin (H1234)».
  let p;
  do { p = t; t = t.replace(/\([^()]*\)/g, (x) => (origen && /^\((?:[HG]\d{4}\s*(?:and|,)?\s*)+\)$/.test(x.replace(/\s+/g, ' ').replace('( ', '(')) ? ` from ${x.slice(1, -1)} ` : ' ')); } while (p !== t);
  t = t.replace(/\b(?:[Cc]omp(?:are)?|[Ss]ee)\b[^;]*/g, ' ').replace(/\s+/g, ' ');
  // Frase que dice de dónde viene: la primera con «from / of / for / to …» y un número.
  const frases = t.split(/;|(?<=[HG]\d{4}) ?,? or (?=perhaps |probably |else |rather |from |a )/);
  const desuso = /^ ?(?:(?:or|also)\b[^;]*;)* ?(?:probably |apparently |perhaps )?from an (?:otherwise )?unused root\b[^;HG]*(?:;|$)/.test(t);
  const f = desuso ? '' : frases.find((x) => /(?:\b(?:from|of|for|to|as|by|with|akin)\b|i\.e\.)[^HG]*[HG]\d{4}/.test(x)) || '';
  const rr = f.match(R_REF) || [];
  const r = { de: [], tipo: '' };
  if (rr.length) {
    const entre = f.split(R_REF);
    r.de.push(rr[0]);
    for (let i = 1; i < rr.length; i++) {
      const nexo = entre[i].trim();
      if (/^(?:or|or (?:from|of))$/.test(nexo) && /^\s*,?\s*and\b/.test(entre[i + 1]) && i + 1 < rr.length && r.de.length === 1) continue; // «from A or B and C» = A + C
      if (/^(?:abbreviated|contracted|intensive)?\s*,?\s*(?:and|with)\b/.test(nexo) || (nexo === ',' && entre.slice(i + 1).some((x) => /^\s*,?\s*and\b/.test(x)))) r.de.push(rr[i]);
      else break; // «or», «in the sense of», «through»…: no es otro componente
    }
    r.de = [...new Set(r.de)];
    // «from G0303 and (to test)»: la otra pieza es una palabra sin número Strong.
    if (r.de.length === rr.length && /^\s*and\s*(?:$|or\b|an? (?:obsolete|presumed|primary|derivative|(?:otherwise )?unused|word elsewhere unused))/.test(entre[rr.length])) r.incompleto = true;
    if (/from \([^()]*\) and\b/.test(completo)) r.incompleto = true; // «from (wide) and G5561»: la primera pieza no tiene número
    if (origen) r.tipo = 'origen extranjero';
    else if (r.de.length > 1) r.tipo = 'compuesto';
    else if (/(?:corresponding to|^\s*the same as|\bfor|a form of|variation of|equivalent to)\s*$/.test(entre[0].replace(/^\s*(?:\w+ )?or\b.*?,/, ''))) r.tipo = 'equivalente';
    else r.tipo = 'derivado';
  } else if (origen) {
    r.tipo = 'origen extranjero';
    // La palabra original va en el primer paréntesis, a veces con una aclaración: «(H7799 feminine)», «(compare H6508)».
    const c = /(?:origin|derivation) \(([^)]*)\)/.exec(completo)?.[1] || '';
    r.de = /\band\b/.test(c) ? c.match(R_REF) || [] : (c.match(R_REF) || []).slice(0, 1);
    if (/\bcompare\b/.test(c) && !/Hebrew|Chaldee|Aramaic/.test(t)) r.de = []; // «de origen extranjero (compare X)»: comparar no es venir de
    if (r.de.length && /compare|apparently|probably|perhaps/.test(c)) r.dudoso = true;
  } else if (/\b(?:primitive|primary)\b/.test(t)) r.tipo = 'raíz primaria';
  else if (/\bunused\b|\bobsolete\b|root not used/.test(t)) r.tipo = 'de raíz en desuso';
  if (dudoso && r.tipo) r.dudoso = true;
  return r;
}

export function leerStrongHebreo(xml) {
  const o = {};
  for (const m of xml.matchAll(/<div type="entry" n="(\d+)">([\s\S]*?)<\/div>/g)) {
    const i = m[2].indexOf('<note type="exegesis">'); // solo la parte de Strong (dominio público); la lista TWOT no se usa
    let t = '', hondo = 0;
    if (i >= 0) for (const x of m[2].slice(i).matchAll(/<note\b[^>]*>|<\/note>|<w ([^>]*?)\/?>|<[^>]+>|[^<]+/g)) {
      if (x[0].startsWith('<note')) hondo++;
      else if (x[0] === '</note>') { if (--hondo === 0) break; } // la nota puede traer adentro otra de corrección: se salta
      else if (hondo === 1 && x[1] !== undefined) { const s = atributo(x[1], 'src'); t += s ? ` ${strong(/^G/.test(s) ? s : `H${s.replace(/^H/, '')}`)} ` : ' VAR '; }
      else if (hondo === 1 && x[0][0] !== '<') t += x[0];
    }
    const w = /<w ([^>]*)>/.exec(m[2])?.[1] || '';
    o[strong(`H${m[1]}`)] = { t, propio: /n-pr|\bnp\b/.test(atributo(w, 'morph') || ''), lema: atributo(w, 'lemma') || '' };
  }
  return o;
}
export function leerStrongGriego(xml) {
  const o = {};
  const conRefs = (s) => s.replace(/<strongsref ([^>]*)\/>/g, (_, a) => ` ${strong((atributo(a, 'language') === 'HEBREW' ? 'H' : 'G') + atributo(a, 'strongs'))} `).replace(/<[^>]+>/g, ' ');
  for (const m of xml.matchAll(/<entry strongs="(\d+)">([\s\S]*?)<\/entry>/g)) {
    const d = /<strongs_derivation>([\s\S]*?)<\/strongs_derivation>/.exec(m[2])?.[1] ?? '';
    const lema = /<greek [^>]*?unicode="([^"]*)"/.exec(m[2])?.[1] || '';
    o[strong(`G${m[1]}`)] = { t: conRefs(d), propio: /^\p{Lu}./u.test(lema.normalize('NFC')), lema };
  }
  return o;
}
// Errata de la fuente: al XML (y al JSON) de H6005 se les cayó el «410». El otro archivo del mismo repositorio
// (hebrew/strongshebrew.dat) sí lo trae: «from 5973 and 410 with a pronominal suffix inserted».
// Las del griego, confirmadas igual en greek/strongsgreek.dat.
const ERRATAS = {
  H6005: ['H5973 and with', 'H5973 and H0410 with'], H0912: ['shortened form H5662', 'shortened form of H5662'],
  G3304: ['G3203', 'G3303'], G3305: ['G3203', 'G3303'], G3642: ['G6590', 'G5590'], G0137: ['(a derivative of G5869 , place of springs)', '( H5869 )'], G4460: ['G7343', 'H7343'],
  G4518: ['of Chaldee or ( H7662 with pronominal suffix)', 'of Chaldee origin ( H7662 )'], G5466: ['of Hebrew or (', 'of Hebrew origin ('],
};
// Formas que Strong explica una por la otra («me» y «emé»): se corta el círculo en la más corta, que él da por original.
const SIN_ORIGEN = new Set(['G3165', 'G3427', 'G4673']);

export async function armarRaices() {
  const entradas = {
    ...leerStrongHebreo(await bajar(STRONG_H, '</osis>')),
    ...leerStrongGriego(await bajar('openscriptures/strongs/master/greek/StrongsGreekDictionaryXML_1.4/strongsgreek.xml', '</strongsdictionary>')),
  };
  const raices = {};
  for (const [k, e] of Object.entries(entradas)) {
    if (!e.lema && !e.t.trim()) continue; // números que Strong dejó sin usar (G3203 a G3302)
    let t = e.t.replace(/\s+/g, ' ');
    if (ERRATAS[k]) t = t.replace(...ERRATAS[k]);
    const r = leerDerivacion(t);
    const citados = r.de.length;
    r.de = SIN_ORIGEN.has(k) ? [] : r.de.filter((x) => x !== k && entradas[x]?.lema);
    if (citados && !r.de.length) r.tipo = ''; // solo se citaba a sí misma, o a un número que no existe
    if (r.tipo === 'compuesto' && r.de.length < 2) r.tipo = 'derivado';
    raices[k] = { de: r.de, tipo: r.tipo || (e.propio ? 'nombre propio' : 'sin dato'), ...(e.propio && { propio: true }), ...(r.dudoso && { dudoso: true }), ...(r.incompleto && { incompleto: true }) };
  }
  // Componentes a través de la cadena: evangelio ← evangelizar ← bien + mensajero.
  for (const [k, r] of Object.entries(raices)) {
    const vistos = new Set([k]);
    let x = r;
    while (x.de.length === 1 && !vistos.has(x.de[0]) && vistos.size < 6) { vistos.add(x.de[0]); x = raices[x.de[0]]; }
    if (x !== r && x.de.length > 1) r.piezas = x.de;
  }
  for (const r of Object.values(raices)) for (const d of r.de) raices[d].hijos = (raices[d].hijos || 0) + 1;
  await mkdir(SALIDA, { recursive: true });
  await writeFile(join(SALIDA, 'raices.json'), JSON.stringify(raices));
  return { raices, entradas };
}

// ── Corrida completa ─────────────────────────────────────────────────────────
export async function cargarLexico() {
  lex = JSON.parse(await readFile(join(DATA, 'lex', 'H.json'), 'utf8'));
  propios = new Set(Object.entries(leerStrongHebreo(await bajar(STRONG_H, '</osis>'))).filter(([, e]) => e.propio).map(([k]) => k));
}
async function principal(args) {
  const ver = args.includes('--ver');
  const pedidos = args.filter((x) => x !== '--ver');
  await cargarLexico();
  if (!pedidos.length || pedidos.includes('raices')) {
    const { raices } = await armarRaices();
    const c = {};
    for (const [k, r] of Object.entries(raices)) { const t = `${k[0]} ${r.tipo}`; c[t] = (c[t] || 0) + 1; }
    console.log('raices.json:', Object.keys(raices).length, 'entradas', c);
  }
  const ids = pedidos.length ? pedidos.filter((x) => LIBROS[x]) : Object.keys(LIBROS);
  if (!ids.length) return;
  const mapa = await bajarMapa();
  await mkdir(join(SALIDA, 'partes'), { recursive: true });
  const suma = { total: 0, alineadas: 0, otroVersiculo: 0, conVarias: 0, conPiezas: 0, sinPronunciacion: 0, strongDistinto: 0, sinSentido: 0 };
  const filas = [];
  for (const id of ids) {
    const capitulos = JSON.parse(await readFile(join(DATA, 'orig', `${id}.json`), 'utf8'));
    const { salida, est } = armarLibro(id, capitulos, leerOsh(await bajarOsh(id)), mapa);
    await writeFile(join(SALIDA, 'partes', `${id}.json`), JSON.stringify(salida));
    for (const k of Object.keys(suma)) suma[k] += est[k];
    const pct = 100 * est.alineadas / est.total;
    filas.push([id, pct]);
    console.log(id, `${est.total} palabras · ${pct.toFixed(2)}% alineadas · ${est.conPiezas} con piezas · ${est.sinPronunciacion} sin repartir · ${est.strongDistinto} Strong distinto · ${est.otroVersiculo} en otro versículo`);
    if (ver) for (const [n, l] of [['sin repartir', est.fallas], ['suelta', est.sueltas], ['distinta', est.distintos]]) for (const f of l.slice(0, 10)) console.log('  ', n, f.join(' '));
  }
  filas.sort((a, b) => a[1] - b[1]);
  console.log('TOTAL', suma, `alineadas ${(100 * suma.alineadas / suma.total).toFixed(2)}% · con piezas ${(100 * suma.conPiezas / suma.total).toFixed(2)}%`);
  console.log('peor', filas[0], 'mejor', filas[filas.length - 1]);
}
if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase()) await principal(process.argv.slice(2));
