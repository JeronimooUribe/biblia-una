// Arma app/data a partir de fuentes abiertas. Uso: node herramientas/armar-datos.mjs
// Lo descargado queda en fuentes/cache (no va a git); volver a correrlo no descarga dos veces.
import { mkdir, readFile, writeFile, access, rm, copyFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { pronunciarHebreo } from './pronunciacion-hebreo.mjs';
import { pronunciarGriego } from './pronunciacion-griego.mjs';
import { CORRECCIONES } from './armar-partes.mjs';
import { cruce, porTabla, REHACER, FUERA } from './tabla-versiculos.mjs';
import { ajustarRV1909, repartirHebreo } from './numeracion.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(RAIZ, 'fuentes', 'cache');
const DATA = join(RAIZ, 'app', 'data');
const API = 'https://bible.helloao.org/api/';

const LIBROS = [
  ['GEN', 'Génesis', 'Gn'], ['EXO', 'Éxodo', 'Éx'], ['LEV', 'Levítico', 'Lv'], ['NUM', 'Números', 'Nm'], ['DEU', 'Deuteronomio', 'Dt'],
  ['JOS', 'Josué', 'Jos'], ['JDG', 'Jueces', 'Jue'], ['RUT', 'Rut', 'Rt'], ['1SA', '1 Samuel', '1 S'], ['2SA', '2 Samuel', '2 S'],
  ['1KI', '1 Reyes', '1 R'], ['2KI', '2 Reyes', '2 R'], ['1CH', '1 Crónicas', '1 Cr'], ['2CH', '2 Crónicas', '2 Cr'], ['EZR', 'Esdras', 'Esd'],
  ['NEH', 'Nehemías', 'Neh'], ['EST', 'Ester', 'Est'], ['JOB', 'Job', 'Job'], ['PSA', 'Salmos', 'Sal'], ['PRO', 'Proverbios', 'Pr'],
  ['ECC', 'Eclesiastés', 'Ec'], ['SNG', 'Cantares', 'Cnt'], ['ISA', 'Isaías', 'Is'], ['JER', 'Jeremías', 'Jer'], ['LAM', 'Lamentaciones', 'Lm'],
  ['EZK', 'Ezequiel', 'Ez'], ['DAN', 'Daniel', 'Dn'], ['HOS', 'Oseas', 'Os'], ['JOL', 'Joel', 'Jl'], ['AMO', 'Amós', 'Am'],
  ['OBA', 'Abdías', 'Abd'], ['JON', 'Jonás', 'Jon'], ['MIC', 'Miqueas', 'Mi'], ['NAM', 'Nahúm', 'Nah'], ['HAB', 'Habacuc', 'Hab'],
  ['ZEP', 'Sofonías', 'Sof'], ['HAG', 'Hageo', 'Hag'], ['ZEC', 'Zacarías', 'Zac'], ['MAL', 'Malaquías', 'Mal'],
  ['MAT', 'Mateo', 'Mt'], ['MRK', 'Marcos', 'Mr'], ['LUK', 'Lucas', 'Lc'], ['JHN', 'Juan', 'Jn'], ['ACT', 'Hechos', 'Hch'],
  ['ROM', 'Romanos', 'Ro'], ['1CO', '1 Corintios', '1 Co'], ['2CO', '2 Corintios', '2 Co'], ['GAL', 'Gálatas', 'Gá'], ['EPH', 'Efesios', 'Ef'],
  ['PHP', 'Filipenses', 'Fil'], ['COL', 'Colosenses', 'Col'], ['1TH', '1 Tesalonicenses', '1 Ts'], ['2TH', '2 Tesalonicenses', '2 Ts'],
  ['1TI', '1 Timoteo', '1 Ti'], ['2TI', '2 Timoteo', '2 Ti'], ['TIT', 'Tito', 'Tit'], ['PHM', 'Filemón', 'Flm'], ['HEB', 'Hebreos', 'He'],
  ['JAS', 'Santiago', 'Stg'], ['1PE', '1 Pedro', '1 P'], ['2PE', '2 Pedro', '2 P'], ['1JN', '1 Juan', '1 Jn'], ['2JN', '2 Juan', '2 Jn'],
  ['3JN', '3 Juan', '3 Jn'], ['JUD', 'Judas', 'Jud'], ['REV', 'Apocalipsis', 'Ap'],
  // Libros fuera del canon de 66 (deuterocanónicos y apócrifos). Van al final, en su propio grupo.
  ['TOB', 'Tobías', 'Tb'], ['JDT', 'Judit', 'Jdt'], ['ESG', 'Ester (griego)', 'Est gr'], ['WIS', 'Sabiduría', 'Sb'], ['SIR', 'Eclesiástico (Sirácida)', 'Si'],
  ['BAR', 'Baruc', 'Ba'], ['DAG', 'Daniel (griego)', 'Dn gr'], ['1MA', '1 Macabeos', '1 M'], ['2MA', '2 Macabeos', '2 M'], ['3MA', '3 Macabeos', '3 M'], ['4MA', '4 Macabeos', '4 M'],
  ['1ES', '1 Esdras (griego)', '1 Esd'], ['2ES', '2 Esdras (latino)', '2 Esd'], ['MAN', 'Oración de Manasés', 'Man'], ['PS2', 'Salmo 151', 'Sal 151'],
];
// Quién recibe cada libro como Escritura (lo que cada tradición imprime en su Biblia).
const CAT = 'Está en las Biblias católicas y ortodoxas. Las judías no lo incluyen y las protestantes lo sacan o lo ponen aparte.';
const QUIEN = {
  TOB: CAT, JDT: CAT, WIS: CAT, SIR: CAT, BAR: CAT, '1MA': CAT, '2MA': CAT,
  ESG: 'Es Ester como está en la Biblia griega, con partes que el hebreo no trae. Católicos y ortodoxos reciben esas partes.',
  DAG: 'Es Daniel como está en la Biblia griega, con Susana, Bel y el dragón y el canto de los tres jóvenes. Católicos y ortodoxos reciben esas partes.',
  '3MA': 'Está en las Biblias ortodoxas. Católicos, protestantes y judíos no lo incluyen.',
  '4MA': 'Va como apéndice en la Biblia griega ortodoxa. Las demás tradiciones no lo incluyen.',
  '1ES': 'Está en las Biblias ortodoxas. La Vulgata lo traía como apéndice.',
  '2ES': 'La Vulgata lo traía como apéndice. La Iglesia etíope recibe su parte central, y la Biblia eslava también lo trae.',
  MAN: 'Está en la Biblia griega ortodoxa. La Vulgata lo traía como apéndice.',
  PS2: 'Está en las Biblias ortodoxas. Una versión hebrea apareció entre los rollos del mar Muerto.',
  ENO: 'La Iglesia etíope lo recibe como Escritura. La carta de Judas (1:14-15) cita una frase suya. Las demás Biblias no lo incluyen.',
  JUB: 'La Iglesia etíope lo recibe como Escritura. Aparecieron copias entre los rollos del mar Muerto.',
};
const CANON = 66;
const VERSIONES = [
  { id: 'rv1909', api: 'spa_r09', n: 'Reina-Valera 1909', corto: 'RV 1909', idioma: 'es', idiomaN: 'Español' },
  { id: 'blm', api: 'spa_blm', n: 'Biblia Libre para el Mundo', corto: 'BLM', idioma: 'es', idiomaN: 'Español' },
  { id: 'bes', grupo: 'otros', api: 'spa_bes', n: 'Biblia en Español Sencillo', corto: 'BES', idioma: 'es', idiomaN: 'Español' },
  { id: 'kjv', grupo: 'otros', api: 'eng_kjv', n: 'King James Version', corto: 'KJV', idioma: 'en', idiomaN: 'Inglés' },
  { id: 'bsb', grupo: 'otros', api: 'BSB', n: 'Berean Standard Bible', corto: 'BSB', idioma: 'en', idiomaN: 'Inglés' },
  { id: 'wlc', grupo: 'otros', api: 'hbo_wlc', n: 'Códice de Leningrado', corto: 'WLC', idioma: 'he', idiomaN: 'Hebreo', dir: 'rtl', testamento: 'AT' },
  { id: 'tr', grupo: 'otros', api: 'grc_gtr', n: 'Textus Receptus', corto: 'TR', idioma: 'grc', idiomaN: 'Griego', testamento: 'NT' },
  { id: 'web', grupo: 'otros', api: 'eng_webu', n: 'World English Bible', corto: 'WEB', idioma: 'en', idiomaN: 'Inglés', testamento: 'DC', soloDC: true },
  { id: 'lxx', grupo: 'otros', api: 'grc_bre', n: 'Septuaginta', corto: 'LXX', idioma: 'grc', idiomaN: 'Griego · la Biblia que leían los apóstoles', alinear: true },
  { id: 'vul', grupo: 'otros', api: 'lat_clv', n: 'Vulgata Clementina', corto: 'VUL', idioma: 'la', idiomaN: 'Latín', alinear: true },
];
// Lo que traen los otros guiones (traer-antiguas, traer-libros, armar-partes) entra por fuentes/extra:
//   versiones.json  [{ id, n, corto, idioma, idiomaN, dir?, fuente }]      textos en v/<id>/<LIBRO>.json
//   libros.json     [{ id, n, ab, g, orig?: 'grc'|'la', fuente }]          textos en libros/<ID>.{es,en,orig}.json
//   partes/<LIBRO>.json y raices.json                                       piezas y raíces de cada palabra
const EXTRA = join(RAIZ, 'fuentes', 'extra');
const leerExtra = async (rel, def = null) => { try { return JSON.parse(await readFile(join(EXTRA, rel), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return def; throw new Error(`${rel}: ${e.message}`); } };
const ORIGINALES = ['wlc', 'tr', 'lxx'];
const FUENTES = [
  'Equivalencias de numeración entre Biblias: Copenhagen Alliance for Open Biblical Resources, CC BY-SA 4.0.',
  'Textos bíblicos (Reina-Valera 1909, Biblia Libre para el Mundo, Biblia en Español Sencillo, King James, Berean Standard Bible, Códice de Leningrado, Textus Receptus): dominio público, servidos por la Free Use Bible API (bible.helloao.org) a partir de eBible.org.',
  'Texto original palabra por palabra, transliteración y gramática: Berean Standard Bible Interlinear (berean.bible), dominio público.',
  'Septuaginta (edición de Brenton) y Vulgata Clementina: dominio público. Su numeración se ajustó a la de la Reina-Valera; los capítulos que no cuadran se dejan por fuera.',
  'Libros fuera del canon de 66: Biblia Libre para el Mundo (español), World English Bible, Septuaginta de Brenton (griego) y Vulgata Clementina (latín), todos de dominio público, vía bible.helloao.org.',
  'Pronunciación en español del hebreo y del griego: generada por reglas propias de esta app a partir del texto original (hebreo al modo sefardí o israelí; griego al modo erasmiano). Es una ayuda de lectura, no una transcripción académica.',
  'Referencias cruzadas: OpenBible.info, licencia CC BY 4.0.',
  'Piezas de cada palabra hebrea: Open Scriptures Hebrew Bible (github.com/openscriptures/morphhb), licencia CC BY 4.0. Raíces: diccionario de James Strong (1890), dominio público.',
  'Significados en español por número Strong: Lexicon Omnium Gentium (Zenodo), licencia CC BY 4.0. Es una traducción automática y puede tener errores.',
];

const existe = (p) => access(p).then(() => true, () => false);
async function bajar(ruta, intento = 0) {
  const archivo = join(CACHE, ruta.replace(/[\\/:]/g, '_'));
  if (await existe(archivo)) return JSON.parse(await readFile(archivo, 'utf8'));
  try {
    const r = await fetch(API + ruta);
    if (r.status === 404) { await writeFile(archivo, 'null'); return null; }
    if (!r.ok) throw new Error(String(r.status));
    const t = await r.text(); JSON.parse(t);
    await writeFile(archivo, t); return JSON.parse(t);
  } catch (e) {
    if (intento >= 4) throw new Error(`${ruta}: ${e.message}`);
    await new Promise((s) => setTimeout(s, 800 * (intento + 1)));
    return bajar(ruta, intento + 1);
  }
}
async function enTandas(items, n, fn) {
  let i = 0; const sal = new Array(items.length);
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; sal[k] = await fn(items[k], k); } }));
  return sal;
}
const guardar = async (rel, obj) => { const p = join(DATA, rel); await mkdir(dirname(p), { recursive: true }); await writeFile(p, JSON.stringify(obj)); };
const limpio = (s) => s.replace(/¶/g, " ").replace(/\s+/g, ' ').replace(/\s+([,.;:?!»)])/g, '$1').trim();
function textoDe(content) {
  const partes = [];
  for (const c of content || []) { if (typeof c === 'string') partes.push(c); else if (c && typeof c.text === 'string') partes.push(c.text); }
  return limpio(partes.join(' '));
}
function listaCon(obj, campo) { // busca el primer arreglo cuyos elementos tengan ese campo
  if (Array.isArray(obj)) { if (obj.length && obj[0] && typeof obj[0] === 'object' && campo in obj[0]) return obj; for (const x of obj) { const r = listaCon(x, campo); if (r) return r; } return null; }
  if (obj && typeof obj === 'object') for (const v of Object.values(obj)) { const r = listaCon(v, campo); if (r) return r; }
  return null;
}
const strong = (s) => { const m = /^([HG])0*(\d+)/.exec(String(s || '').trim()); return m ? m[1] + m[2].padStart(4, '0') : ''; };
const GRAM = [
  ['Noun', 'Sustantivo'], ['Verb', 'Verbo'], ['Adjective', 'Adjetivo'], ['Adverb', 'Adverbio'], ['Preposition', 'Preposición'], ['Pronoun', 'Pronombre'],
  ['Conjunctive waw', 'Vav conjuntiva'], ['Consecutive', 'consecutiva'], ['Conjunction', 'Conjunción'], ['Article', 'Artículo'], ['Particle', 'Partícula'], ['Participle', 'Participio'], ['Infinitive', 'Infinitivo'],
  ['Direct object marker', 'Marca de objeto directo'], ['Interjection', 'Interjección'], ['Number', 'Número'], ['Proper', 'propio'],
  ['masculine', 'masculino'], ['feminine', 'femenino'], ['neuter', 'neutro'], ['common', 'común'], ['singular', 'singular'], ['plural', 'plural'], ['dual', 'dual'],
  ['construct', 'constructo'], ['first person', '1.ª persona'], ['second person', '2.ª persona'], ['third person', '3.ª persona'],
  ['1st Person', '1.ª persona'], ['2nd Person', '2.ª persona'], ['3rd Person', '3.ª persona'], ['Person', 'persona'],
  ['Nominative', 'nominativo'], ['Genitive', 'genitivo'], ['Dative', 'dativo'], ['Accusative', 'acusativo'], ['Vocative', 'vocativo'],
  ['Perfect', 'perfecto'], ['Imperfect', 'imperfecto'], ['Imperative', 'imperativo'], ['Present', 'presente'], ['Future', 'futuro'], ['Aorist', 'aoristo'], ['Pluperfect', 'pluscuamperfecto'],
  ['Indicative', 'indicativo'], ['Subjunctive', 'subjuntivo'], ['Optative', 'optativo'], ['Active', 'activo'], ['Passive', 'pasivo'], ['Middle', 'medio'],
  ['Singular', 'singular'], ['Plural', 'plural'], ['Masculine', 'masculino'], ['Feminine', 'femenino'], ['Neuter', 'neutro'], ['absolute', 'absoluto'], ['Personal', 'personal'], ['Possessive', 'posesivo'], ['Relative', 'relativo'], ['Demonstrative', 'demostrativo'], ['Negative', 'negativo'],
];
const pron = (t, heb) => { try { return (heb ? pronunciarHebreo(t) : pronunciarGriego(t)) || ''; } catch { return ''; } };
const gramatica = (s) => { let o = s || ''; for (const [a, b] of GRAM) o = o.split(a).join(b); return o; };

await mkdir(CACHE, { recursive: true });

// 1. Léxico en español (TSV ya descargado en fuentes/strongs_es.tsv)
const TIPO = { compuesto: 'compuesto', derivado: 'derivado', equivalente: 'equivalente', 'raíz primaria': 'primaria', 'de raíz en desuso': 'desuso', 'origen extranjero': 'extranjero', 'nombre propio': 'propio' };
const lex = { H: {}, G: {} }, raices = await leerExtra('raices.json', {});
for (const linea of (await readFile(join(RAIZ, 'fuentes', 'strongs_es.tsv'), 'utf8')).split(/\r?\n/).slice(1)) {
  const [num, , original, translit, crudo] = linea.split('\t');
  const def = crudo?.replace(/""([^"]*)""/g, '«$1»').replace(/"/g, ''); // comillas dobladas que dejó la fuente
  const s = strong(num); if (!s || !def) continue;
  lex[s[0]][s] = [original || '', pron((original || '').split(/[,;]/)[0].trim(), s[0] === 'H') || translit || '', CORRECCIONES[s] ? CORRECCIONES[s].split(/,\s*/).join(' / ') : def.trim()]; // las correcciones se cotejaron con Strong
  const r = raices[s];
  if (!r) continue;
  const de = r.piezas?.length > 1 ? r.piezas : r.de || [], tipo = de.length > 1 ? 'compuesto' : TIPO[r.tipo];
  if (de.length || tipo) lex[s[0]][s].push({ ...(de.length ? { de } : {}), ...(tipo ? { tipo } : {}), ...(r.hijos ? { hijos: r.hijos } : {}), ...(r.dudoso ? { duda: 1 } : {}) });
}
await guardar('lex/H.json', lex.H); await guardar('lex/G.json', lex.G);
const glosaCorta = (s) => { const d = lex[s[0]]?.[s]?.[2]; if (!d) return ''; const pp = [...new Set(d.split(/\s*[\/;(,|:]\s*/).map((x) => x.replace(/[()\[\]]/g, '').replace(/^pl: /, '').trim()).filter(Boolean))]; let o = pp[0] || ''; if (pp[1] && (o + ', ' + pp[1]).length <= 28) o += ', ' + pp[1]; return o.length > 36 ? o.slice(0, 35).trimEnd() + '…' : o; };
// La Septuaginta y la Vulgata numeran distinto. Se llevan a la numeración de la Reina-Valera: el capítulo que cuadra
// entra tal cual y el resto pasa por la tabla de equivalencias. Lo que no se puede casar con seguridad queda fuera.
const REORDENADOS = { lxx: { JER: [25, 51], PRO: [24, 31], '1KI': [20, 21], EXO: [35, 40], EZR: [11, 99] }, vul: { EXO: [39, 39] } };
const GH = 'https://raw.githubusercontent.com/Copenhagen-Alliance/versification-specification/master/versification-mappings/standard-mappings';
await mkdir(join(CACHE, 'numeracion'), { recursive: true });
const tablaDe = async (n) => { const p = join(CACHE, 'numeracion', `${n}.json`); if (!existsSync(p)) await writeFile(p, await (await fetch(`${GH}/${n}.json`)).text()); return JSON.parse(await readFile(p, 'utf8')); };
const CRUCE = {}; for (const n of ['vul', 'lxx']) CRUCE[n] = cruce(await tablaDe(n), await tablaDe('eng'));
let modelo; // rv1909 ya leída: { LIB: capítulos }
function alinear(ver, lib, caps) {
  const m = modelo[lib]; if (!m) return caps; // libro fuera del canon: se deja como viene
  let fuente = (c) => caps[c - 1];
  if (lib === 'PSA') fuente = (c) => {
    if (c <= 8 || c >= 148) return caps[c - 1];
    if (c === 9) return caps[8]?.slice(0, caps[8].length - m[9].length);
    if (c === 10) return caps[8]?.slice(-m[9].length);
    if (c <= 113) return caps[c - 2];
    if (c === 114) return caps[112]?.slice(0, 8);
    if (c === 115) return caps[112]?.slice(8);
    if (c === 116) return [...(caps[113] || []), ...(caps[114] || [])];
    if (c <= 146) return caps[c - 2];
    return [...(caps[145] || []), ...(caps[146] || [])];
  };
  const tabla = lib === 'PSA' ? null : porTabla(lib, caps.map((x) => x.map((t) => limpio(t.replace(/[\[\]]/g, '')))), CRUCE[ver], m.map((x) => x.length), ver);
  const normal = m.map((mv, i) => {
    const c = i + 1, fuera = REORDENADOS[ver]?.[lib];
    if (fuera && c >= fuera[0] && c <= fuera[1]) return [];
    let x = (fuente(c) || []).map((t) => limpio(t.replace(/[\[\]]/g, '')));
    if (ver === 'vul' && lib === 'PSA' && (c === 2 || c === 4)) x = [...x.slice(0, -2), x.slice(-2).join(' ')]; // el latín parte en dos el último
    if (ver === 'vul' && lib === 'PSA' && c === 44) return [...x.slice(0, 2).length ? [x.slice(0, 2).join(' ')] : [], ...x.slice(2, 21), '', ...x.slice(21)]; // el latín une 21 y 22
    if (ver === 'vul' && lib === 'PSA' && c === 16 && x.length === mv.length - 1) return [...x, '']; // une 10 y 11
    const sobra = x.length - mv.length;
    if (lib === 'PSA' && (sobra === 1 || sobra === 2)) x = [x.slice(0, sobra + 1).join(' '), ...x.slice(sobra + 1)]; // el título va suelto en la fuente
    return x.length === mv.length ? x : [];
  });
  if (!tabla) return normal;
  return normal.map((x, i) => {
    const k = `${lib} ${i + 1}`;
    if (FUERA[ver].includes(k)) return [];
    return x.length && !REHACER[ver].includes(k) ? x : tabla[i].some(Boolean) ? tabla[i] : [];
  });
}
console.log('léxico', Object.keys(lex.H).length, Object.keys(lex.G).length);

// 2. Traducciones
const capitulos = {}, agrupadas = {};
modelo = {};
const kjv = {}; // cuántos versículos lleva cada capítulo en la numeración común
for (const b of (await bajar('eng_kjv/complete.json')).books) kjv[b.id] = b.chapters.map((ch) => Math.max(...ch.chapter.content.filter((x) => x.type === 'verse').map((x) => x.number)));
for (const v of VERSIONES) {
  const j = await bajar(`${v.api}/complete.json`);
  let n = 0;
  for (const b of j.books) {
    const pos = LIBROS.findIndex((l) => l[0] === b.id);
    if (pos < 0 || !b.chapters?.length) continue;
    if (pos >= CANON) v.dc = [...(v.dc || []), b.id]; else if (v.soloDC) continue;
    const caps = [];
    for (const ch of b.chapters) {
      const vv = [];
      for (const it of ch.chapter.content) if (it.type === 'verse') { vv[it.number - 1] = (vv[it.number - 1] ? vv[it.number - 1] + ' ' : '') + textoDe(it.content); n++; }
      caps[ch.chapter.number - 1] = Array.from(vv, (x) => x || '');
    }
    let lleno = Array.from(caps, (x) => x || []);
    if (v.id === 'rv1909') { lleno = ajustarRV1909(b.id, lleno, (c) => kjv[b.id][c - 1]); modelo[b.id] = lleno; }
    if (v.alinear) { lleno = alinear(v.id, b.id, lleno); if (!lleno.some((c) => c.length)) continue; (v.libros ||= []).push(b.id); if (modelo[b.id]) { v.ok = (v.ok || 0) + lleno.filter((c) => c.length).length; v.de = (v.de || 0) + lleno.length; } }
    if (v.grupo) ((agrupadas[v.grupo] ||= {})[b.id] ||= {})[v.id] = lleno; // las secundarias van juntas: un archivo por libro
    else await guardar(`v/${v.id}/${b.id}.json`, lleno);
    capitulos[b.id] ??= caps.length;
  }
  if (v.grupo) await rm(join(DATA, 'v', v.id), { recursive: true, force: true }); // restos del formato anterior
  console.log(v.id, n, 'versículos', v.alinear ? `· capítulos del canon que cuadran: ${v.ok}/${v.de}` : '');
  delete v.ok; delete v.de; delete v.alinear;
}
// 2b. Traducciones antiguas: van en su propio grupo y en su propia sección de la lista
for (const x of await leerExtra('versiones.json', [])) {
  const v = { ...x, grupo: 'antiguas', sec: x.sec || 'antigua', libros: [] }; let n = 0;
  for (const [lib] of LIBROS) {
    const caps = await leerExtra(`v/${x.id}/${lib}.json`);
    if (!caps?.some((c) => c?.some(Boolean))) continue;
    ((agrupadas.antiguas ||= {})[lib] ||= {})[x.id] = caps.map((c) => (c || []).map((t) => t || ''));
    v.libros.push(lib); n += caps.flat().filter(Boolean).length;
    capitulos[lib] ??= caps.length;
  }
  if (x.fuente) FUENTES.push(x.fuente);
  delete v.fuente;
  if (v.libros.length) VERSIONES.push(v);
  console.log(v.id, n, 'versículos', v.libros.length, 'libros');
}
// 2c. Libros antiguos fuera de toda Biblia usual (Enoc, Jubileos, Didaché…)
const PROPIAS = {
  es: { id: 'una', n: 'Traducción de esta app', corto: 'Una', idioma: 'es', idiomaN: 'Español · hecha con IA desde el griego o el inglés, sin revisión experta', grupo: 'otros', sec: 'otra', libros: [] },
  en: { id: 'ing', n: 'Traducción inglesa antigua', corto: 'Ing', idioma: 'en', idiomaN: 'Inglés', grupo: 'otros', sec: 'antigua', libros: [] },
  grc: { id: 'gri', n: 'Texto griego', corto: 'Gr', idioma: 'grc', idiomaN: 'Griego', grupo: 'otros', sec: 'original', libros: [] },
  la: { id: 'lat', n: 'Texto latino', corto: 'Lat', idioma: 'la', idiomaN: 'Latín', grupo: 'otros', sec: 'original', libros: [] },
};
const grupoDe = {}, signosDe = {};
// Hermas y Policarpo perdieron parte del griego y ahí el original va en latín: cada lengua a su versión. «…» marca el salto.
const soloLengua = (v, griego) => {
  const G = /[\u0370-\u03ff\u1f00-\u1fff]/, L = /[a-z]{2,}/i, fuera = griego ? L : G, dentro = griego ? G : L;
  if (!fuera.test(v || '')) return dentro.test(v || '') ? v : '';
  let t = '', corte = false;
  for (const w of v.split(' ')) { if (G.test(w) ? !griego : griego && /[a-z]/i.test(w)) { corte = true; continue; } if (corte) { t += ' …'; corte = false; } t += ' ' + w; }
  return dentro.test(t) ? (t + (corte ? ' …' : '')).trim() : '';
};
for (const b of await leerExtra('libros.json', [])) {
  const es = await leerExtra(`libros/${b.id}.es.json`), en = await leerExtra(`libros/${b.id}.en.json`), or = await leerExtra(`libros/${b.id}.orig.json`);
  if (!es) { console.log('sin español todavía:', b.id); continue; }
  const dest = ((agrupadas.otros ||= {})[b.id] ||= {});
  const parte = (g) => or?.map((c) => c.map((v) => soloLengua(v, g))), latin = b.orig === 'grc' && parte(false);
  for (const [k, t] of [['es', es], ['en', en], [b.orig, b.orig === 'grc' ? parte(true) : or], ['la', latin && latin.flat().some(Boolean) ? latin : null]]) if (t && PROPIAS[k]) { dest[PROPIAS[k].id] = t.map((c) => c.map((v) => (v || '').replace(/〚/g, '⟦').replace(/〛/g, '⟧'))); PROPIAS[k].libros.push(b.id); }
  LIBROS.push([b.id, b.n, b.ab]); capitulos[b.id] = es.length; grupoDe[b.id] = b.g;
  if (b.q) QUIEN[b.id] = b.q;
  if (b.s) signosDe[b.id] = b.s;
  if (b.fuente) FUENTES.push(b.fuente);
}
for (const v of Object.values(PROPIAS)) if (v.libros.length) VERSIONES.push(v);
for (const v of VERSIONES) v.sec ||= ORIGINALES.includes(v.id) ? 'original' : v.id === 'vul' ? 'antigua' : 'otra';

// 3. Original palabra por palabra y referencias cruzadas, por capítulo
const tareas = LIBROS.slice(0, CANON).flatMap(([id]) => Array.from({ length: capitulos[id] }, (_, i) => [id, i + 1]));
const orig = {}, refs = {}; let hechos = 0, sinOrig = 0, conPiezas = 0;
const partes = {}; for (const [id] of LIBROS.slice(0, CANON)) partes[id] = await leerExtra(`partes/${id}.json`);
await enTandas(tareas, 10, async ([id, c]) => {
  const [inter, cruz] = await Promise.all([bajar(`d/bsb-interlinear/${id}/${c}.json`), bajar(`d/open-cross-ref/${id}/${c}.json`)]);
  const vs = [];
  for (const x of listaCon(inter, 'words') || []) {
    vs[x.verse - 1] = x.words.filter((w) => w.text).map((w) => { const s = strong(w.strongs); return [w.text, pron(w.text, w.language !== 'greek') || w.transliteration || '', s, s ? glosaCorta(s) : '', gramatica(w.parsingFull || w.parsing), w.gloss || '']; });
  }
  const pz = partes[id]?.[c - 1];
  if (pz) vs.forEach((ws, vi) => ws?.forEach((w, wi) => { const x = pz[vi]?.[wi]; if (x?.length > 1) { w.push(x); conPiezas++; } }));
  if (!vs.length) sinOrig++;
  (orig[id] ||= [])[c - 1] = Array.from(vs, (x) => x || []);
  for (const x of listaCon(cruz, 'references') || []) {
    const lista = x.references.filter((r) => LIBROS.some((l) => l[0] === r.book)).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 8)
      .map((r) => `${r.book}.${r.chapter}.${r.verse}${r.endVerse && r.endVerse > r.verse ? '-' + r.endVerse : ''}`);
    if (lista.length) (refs[id] ||= {})[`${c}:${x.verse}`] = lista;
  }
  if (++hechos % 100 === 0) console.log(hechos, '/', tareas.length);
});
for (const [id] of LIBROS.slice(0, CANON)) await guardar(`orig/${id}.json`, orig[id] || []);
// Las referencias van por grupos de libros seguidos (unos 200 KB): la página publicada admite máximo 512 archivos.
const refsDe = {}; let grupoRef = {}, pesoRef = 0, nRef = 0;
const cerrarRef = async () => { if (pesoRef) await guardar(`ref/${nRef++}.json`, grupoRef); grupoRef = {}; pesoRef = 0; };
for (const [id] of LIBROS.slice(0, CANON)) {
  const peso = JSON.stringify(refs[id] || {}).length; if (pesoRef && pesoRef + peso > 200e3) await cerrarRef();
  grupoRef[id] = Object.fromEntries(Object.entries(refs[id] || {}).sort(([a], [b]) => { const [c, v] = a.split(':'), [d, w] = b.split(':'); return c - d || v - w; })); // orden fijo: si no, cada corrida da archivos distintos
  pesoRef += peso; refsDe[id] = nRef;
}
await cerrarRef();
console.log('capítulos sin original:', sinOrig, '· palabras con piezas:', conPiezas);

// El Códice de Leningrado cuenta los versículos a la hebrea: se lleva a la numeración común antes de guardarlo.
let dudosos = 0;
for (const [id] of LIBROS.slice(0, 39)) {
  const r = repartirHebreo(agrupadas.otros[id].wlc, orig[id]);
  agrupadas.otros[id].wlc = r.caps; dudosos += r.dudosos.length;
  if (r.dudosos.length) console.log('hebreo por revisar', id, r.dudosos.join(' '));
}
console.log('versículos hebreos por revisar:', dudosos);
for (const [g, libs] of Object.entries(agrupadas)) for (const [lib, vers] of Object.entries(libs)) await guardar(`v/${g}/${lib}.json`, vers);

// 3b. Concordancia: en qué versículos está cada palabra del original y cómo la traduce ahí la Berean.
// conc/<H|G><millar>.json = { Strong: { r: [posición…], k: [índice de traducción…], t: [[traducción, veces]…] } }
// posición = libro*1e6 + capítulo*1e3 + versículo (libro = lugar en la lista), guardada como diferencia con la anterior.
const conc = {};
// «of the covenant» y «a covenant» son la misma traducción: se quitan artículos, preposiciones y posesivos del comienzo.
const SUELTAS = new Set('a an the of to in on at by for from with into unto upon as and but or that who which is are was were be been my your his her its our their this these those he she it they you we i am then now so also will shall have has had let o not when'.split(' '));
const traduccion = (g) => { const w = limpiar(g).split(' '); let i = 0; while (i < w.length - 1 && SUELTAS.has(w[i])) i++; return w.slice(i).join(' '); };
const limpiar = (g) => g.toLowerCase().replace(/\[[^\]]*\]|\{[^}]*\}/g, ' ').replace(/[^a-z'’ -]/g, ' ').replace(/\s+/g, ' ').trim();
LIBROS.slice(0, CANON).forEach(([id], li) => (orig[id] || []).forEach((vs, ci) => vs.forEach((ws, vi) => {
  const pos = (li + 1) * 1e6 + (ci + 1) * 1e3 + vi + 1;
  // «beit-» + «el» son dos fichas del texto pero un solo nombre: cuentan una vez.
  const juntas = [];
  for (const w of ws) {
    if (!w[2]) continue;
    const a = juntas.at(-1), piezas = (lex[w[2][0]][w[2]]?.[0] || '').split(/[,;]/)[0].trim().split(/[\u05BE\s-]+/).length;
    if (a && a.st === w[2] && a.n < piezas) { a.g += ` ${w[5] || ''}`; a.n++; } else juntas.push({ st: w[2], g: w[5] || '', n: 1 });
  }
  for (const x of juntas) (conc[x.st] ||= []).push([pos, traduccion(x.g)]);
})));
const cajas = {};
for (const [st, l] of Object.entries(conc)) {
  const cuenta = new Map(); for (const [, g] of l) cuenta.set(g, (cuenta.get(g) || 0) + 1);
  const t = [...cuenta].sort((a, b) => b[1] - a[1]), lugar = new Map(t.map(([g], i) => [g, i]));
  let ant = 0;
  (cajas[st.slice(0, 2)] ||= {})[st] = { r: l.map(([pos]) => { const d = pos - ant; ant = pos; return d; }), k: l.map(([, g]) => lugar.get(g)), t };
}
for (const [k, o] of Object.entries(cajas)) await guardar(`conc/${k}.json`, o);
console.log('concordancia:', Object.keys(conc).length, 'palabras en', Object.keys(cajas).length, 'archivos');

// 3c. Estudios guiados (estudios/*.json) y marcas en la hoja. Se revisa que cada cita exista.
const estudios = [], hitos = JSON.parse(await readFile(join(RAIZ, 'estudios', '_hitos.json'), 'utf8')), malas = [];
const TEMAS = [['El libro', ['pactos', 'faltan', 'anadidos', 'tradicion', 'jaser']], ['Dios y Jesús', ['nombre', 'verbo', 'jesus', 'virgen', 'hermanos', 'ladrones', 'mesias', 'elias', 'unigenito', 'hijohombre', 'adorar']], ['Sacerdocio, sacrificio y templo', ['sacerdote', 'cordero', 'sangre', 'templo', 'expiacion', 'redimir', 'sacrificios']], ['Pecado, gracia y reino', ['pecado', 'gracia', 'fe', 'reino']], ['Ángeles y Satanás', ['angel', 'satan', 'lucero', 'hijosdios']], ['Palabras que cambian según la Biblia', ['nacer', 'arrepentirse', 'alma', 'espiritu', 'infierno', 'siervos', 'amor', 'mujeres', 'tora', 'santo', 'gloria', 'evangelio', 'iglesia', 'paz']], ['Pasajes que se discuten', ['piedra', 'hoy']]];
const ORDEN = TEMAS.flatMap(([, l]) => l);
const citaOk = (r) => { const [l, c, v] = r.split('.'); return !!modelo[l]?.[c - 1]?.[parseInt(v, 10) - 1] || !!agrupadas.otros?.[l]; };
for (const f of (await readdir(join(RAIZ, 'estudios'))).filter((f) => f.endsWith('.json') && !f.startsWith('_'))) {
  const e = JSON.parse(await readFile(join(RAIZ, 'estudios', f), 'utf8'));
  for (const paso of e.pasos) for (const x of paso.p || []) {
    if (!citaOk(x.r)) malas.push(`${f} ${x.r}`);
    for (const ver of x.v) if (!VERSIONES.some((v) => v.id === ver)) console.log('estudio', f, 'cita una versión que no está:', ver);
    const [l, c, v] = x.r.split('.');
    for (const st of x.w || []) if (!(orig[l]?.[c - 1]?.[parseInt(v, 10) - 1] || []).some((w) => w[2] === st)) malas.push(`${f} ${x.r} no tiene ${st}`);
  }
  estudios.push({ ...e, g: TEMAS.find(([, l]) => l.includes(e.id))?.[0] || 'Otros' });
}
for (const h of hitos) if (!citaOk(h.r)) malas.push(`hito ${h.r}`);
if (malas.length) throw new Error('Citas malas en estudios:\n' + malas.join('\n'));
const lugarE = (e) => { const i = ORDEN.indexOf(e.id); return i < 0 ? 99 : i; };
await guardar('estudios.json', { estudios: estudios.sort((a, b) => lugarE(a) - lugarE(b) || a.t.localeCompare(b.t, 'es')), hitos });
console.log('estudios:', estudios.length);

// 3d. Razonar: caminos con botones, textos que parecen chocar y hechos en varios evangelios (razonar/).
{
  const { revisarCamino, revisarChoques, revisarParalelos, revisarPreguntas, GRUPOS } = await import('./revisar-razonar.mjs');
  const ORDEN_C = ['jesusdios', 'obras', 'elegidos', 'perder', 'unico', 'castigo', 'mal', 'morir', 'bautismo', 'ninos', 'pan', 'dones', 'sabado', 'diezmo', 'ley', 'israel', 'milenio', 'sanidad', 'escritura', 'divorcio', 'gobierno'], R = join(RAIZ, 'razonar'), leer = async (f) => JSON.parse(await readFile(join(R, f), 'utf8'));
  const caminos = await Promise.all((await readdir(join(R, 'caminos'))).filter((f) => f.endsWith('.json')).map((f) => leer(`caminos/${f}`))), choques = await leer('choques.json'), paralelos = await leer('paralelos.json');
  // Preguntas que salen al leer: un archivo por tanda en razonar/preguntas/, juntas en el orden del libro.
  const preguntas = (await Promise.all((await readdir(join(R, 'preguntas'))).filter((f) => f.endsWith('.json')).map((f) => leer(`preguntas/${f}`)))).flat();
  const mal = [...caminos.flatMap((c) => revisarCamino(c).map((m) => `${c.id}: ${m}`)), ...revisarChoques(choques), ...revisarParalelos(paralelos), ...revisarPreguntas(preguntas)];
  if (mal.length) throw new Error('Errores en razonar/:\n' + mal.join('\n'));
  const lugar = (c) => { const i = ORDEN_C.indexOf(c.id); return i < 0 ? 99 : i; };
  const LIBROS = Object.keys(modelo), enLibro = (r) => { const [l, c, v] = r.split('.'); return LIBROS.indexOf(l) * 1e6 + +c * 1e3 + +v; };
  preguntas.sort((a, b) => GRUPOS.indexOf(a.e) - GRUPOS.indexOf(b.e) || enLibro(a.r) - enLibro(b.r));
  // Cada pregunta queda marcada en la hoja, en el versículo donde nace.
  for (const q of preguntas) if (!hitos.some((h) => h.e === `pregunta:${q.id}`)) hitos.push({ r: q.r, t: q.t, d: 'Una pregunta que sale de este versículo', e: `pregunta:${q.id}` });
  const hay = { estudio: estudios, camino: caminos, choque: choques, pregunta: preguntas };
  for (const h of hitos) { const [t, id] = h.e.includes(':') ? h.e.split(':') : ['estudio', h.e]; if (!hay[t]?.some((x) => x.id === id)) throw new Error(`La marca de ${h.r} lleva a «${h.e}», que no existe`); }
  await guardar('estudios.json', { estudios, hitos }); // otra vez, ya con las marcas de las preguntas
  await guardar('razonar.json', { caminos: caminos.sort((a, b) => lugar(a) - lugar(b)), choques, paralelos, preguntas });
  console.log('razonar:', caminos.length, 'caminos,', choques.length, 'choques,', paralelos.length, 'hechos,', preguntas.length, 'preguntas');
}

// 4. Índice
await guardar('indice.json', {
  libros: LIBROS.map(([id, n, ab], i) => ({ id, n, ab, c: capitulos[id], t: i < 39 ? 'AT' : i < CANON ? 'NT' : 'DC', ...(i < CANON ? {} : { g: grupoDe[id] || 'dc', q: QUIEN[id], s: signosDe[id] }) })).filter((l) => l.c),
  versiones: VERSIONES.map(({ api, soloDC, ...v }) => v),
  refs: refsDe,
  glosas: 'auto',
  fuentes: FUENTES,
});
// La app usa las mismas reglas para leer versículos enteros en letras españolas.
for (const n of ['hebreo', 'griego']) await copyFile(join(RAIZ, 'herramientas', `pronunciacion-${n}.mjs`), join(RAIZ, 'app', 'js', `pron-${n}.js`));
console.log('listo');
