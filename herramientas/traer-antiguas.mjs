// Trae traducciones antiguas (y literales) de dominio público o CC0 y las deja
// en fuentes/extra/v/<id>/<LIBRO>.json con el formato del proyecto:
//   [capítulo][versículo] = texto   (índice 0 = versículo 1; '' si la fuente no lo trae)
// Uso: node herramientas/traer-antiguas.mjs [id ...]     (sin ids, las trae todas)
// Lo descargado queda en fuentes/cache/antiguas; volver a correrlo no descarga dos veces.
// Lo descargado es dato no confiable: solo se lee como texto, nunca se ejecuta.
//
// Numeración: el canon de 66 queda en la numeración moderna (la de KJV, BLM, RV1865 y el original palabra por
// palabra). Donde la edición antigua parte o une versículos de otro modo se usa AJUSTES; nunca se cambia una
// palabra, solo el punto de corte. '' = esa edición no trae el versículo.
// «Sagradas Escrituras, Versión Antigua» (Stendal, Gutenberg 6528) tiene derechos de autor, pero su autor permite usarla si no
// se altera. Jerónimo aprobó incluirla el 14-dic-2026. herramientas/stendal.test.mjs vigila que no cambie ni una letra.
import { mkdir, readFile, writeFile, access, rename } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync, inflateSync } from 'node:zlib';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(RAIZ, 'fuentes', 'cache');
const CACHE_ANT = join(CACHE, 'antiguas');
const SALIDA = join(RAIZ, 'fuentes', 'extra', 'v');
const API = 'https://bible.helloao.org/api/';
const CROSSWIRE = 'https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/';

const AT = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL'.split(' ');
const NT = 'MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
const CANON = [...AT, ...NT];

// Cada versión lleva la licencia tal como la declara la propia fuente.
const VERSIONES = [
  { id: 'sev', n: 'Sagradas Escrituras, Versión Antigua (Reina 1569, ed. Stendal 1996)', licencia: 'Copyright R. M. Stendal; uso libre si no se altera el contenido', traer: gutenbergSEV },
  { id: 'scio1797', n: 'Scío de San Miguel, Nuevo Testamento (1797)', licencia: 'Dominio público', traer: () => sword('SpaScioNT', 'scio1797') },
  { id: 'rv1858', n: 'Reina-Valera, Nuevo Testamento (1858)', licencia: 'Dominio público', traer: () => sword('SpaVNT', 'rv1858') },
  { id: 'rv1865', n: 'Reina-Valera 1865', licencia: 'Dominio público / CC0', traer: () => sword('SpaRV1865', 'rv1865') },
  { id: 'ta1884', n: 'Torres Amat', licencia: 'CC0 1.0', traer: torresAmat },
  { id: 'ylt', n: "Young's Literal Translation (1898)", licencia: 'Dominio público', traer: () => helloao('eng_ylt') },
  { id: 'peshitta', n: 'Peshitta siríaca, Nuevo Testamento (1905)', licencia: 'Dominio público', traer: () => sword('Peshitta', 'peshitta') },
  { id: 'etheridge', n: 'Peshitta en inglés, Etheridge (1846-1849)', licencia: 'Dominio público', traer: () => sword('Etheridge', 'etheridge') },
  { id: 'murdock', n: 'Peshitta en inglés, Murdock (1852)', licencia: 'Dominio público', traer: () => sword('Murdock', 'murdock') },
];

// ---------- utilidades ----------
const existe = (p) => access(p).then(() => true, () => false);

async function descargar(url, archivo, intento = 0) {
  if (await existe(archivo)) return readFile(archivo);
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const b = Buffer.from(await r.arrayBuffer());
    await mkdir(dirname(archivo), { recursive: true });
    await writeFile(archivo + '.parcial', b); // así una descarga cortada nunca pasa por completa
    await rename(archivo + '.parcial', archivo);
    return b;
  } catch (e) {
    if (intento >= 3) throw new Error(`${url}: ${e.message}`);
    await new Promise((s) => setTimeout(s, 1000 * (intento + 1)));
    return descargar(url, archivo, intento + 1);
  }
}

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const sinEntidades = (t) => t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (m, n) => ENTIDADES[n] ?? m);
const limpiar = (t) => sinEntidades(t).replace(/¶/g, ' ').replace(/\s+/g, ' ').replace(/\s+([,.;:?!])(?=\s|$)/g, '$1').trim();

// Quita el marcado OSIS/GBF/ThML. Las palabras que el traductor añadió quedan entre [corchetes],
// igual que en las fuentes que ya las traen así.
function sinMarcas(t) {
  return limpiar(t
    .replace(/<note\b[\s\S]*?<\/note>/gi, '').replace(/<RF\b[^>]*>[\s\S]*?<Rf>/g, '')
    // «Salmo de David» y similares son texto bíblico: se quedan al comienzo del versículo 1.
    .replace(/<title\b(?=[^>]*type="psalm")[^>]*>\s*([\s\S]*?)([.:?!]?)\s*<\/title>/g, (_, x, p) => `${x}${p || '.'} `)
    .replace(/<title\b[\s\S]*?<\/title>/gi, '')
    // Nota final de las epístolas («Fue escrita de Corinto a los Romanos…»): va en párrafo aparte y no es texto del versículo.
    .replace(/<div sID="[^"]*" type="x-p"\/>\s*¶[^¶]*\b(?:escrita|enviada)\b[^¶]*$/i, '').replace(/<scripRef\b[\s\S]*?<\/scripRef>/gi, '')
    .replace(/<transChange[^>]*type="added"[^>]*>([\s\S]*?)<\/transChange>/g, '[$1]')
    .replace(/<FI>([\s\S]*?)<Fi>/g, (_, x) => { const m = x.match(/^(\s*)([\s\S]*?)([\s,.;:?!]*)$/); return `${m[1]}[${m[2]}]${m[3]}`; })
    .replace(/<(lb|br|l|lg|p)\b[^>]*>/gi, ' ').replace(/<[^>]*>/g, ''));
}

// ---------- Free Use Bible API (bible.helloao.org), la misma que usa armar-datos.mjs ----------
const textoDe = (c) => limpiar((c || []).map((x) => (typeof x === 'string' ? x : x.text ?? (x.lineBreak ? ' ' : ''))).join(' '));
async function helloao(id) {
  const j = JSON.parse(await descargar(`${API}${id}/complete.json`, join(CACHE, `${id}_complete.json`)));
  const libros = {};
  for (const b of j.books) {
    const caps = [];
    for (const { chapter } of b.chapters || []) {
      const vv = caps[chapter.number - 1] = [];
      for (const it of chapter.content) if (it.type === 'verse') vv[it.number - 1] = limpiar(`${vv[it.number - 1] || ''} ${textoDe(it.content)}`);
    }
    libros[b.id] = caps;
  }
  return libros;
}

// Cuántos versículos tiene cada capítulo en la numeración King James: los módulos SWORD la usan como índice.
let canonKJV;
async function versificacionKJV() {
  return canonKJV ??= Object.fromEntries(Object.entries(await helloao('eng_kjv')).map(([l, caps]) => [l, caps.map((c) => c.length)]));
}

// ---------- módulos SWORD de CrossWire (zText por libro) ----------
function leerZip(b) {
  const o = {}; let e = b.length - 22;
  while (b.readUInt32LE(e) !== 0x06054b50) if (--e < 0) throw new Error('zip dañado');
  let n = b.readUInt16LE(e + 10), p = b.readUInt32LE(e + 16);
  while (n--) {
    const metodo = b.readUInt16LE(p + 10), tam = b.readUInt32LE(p + 20), ln = b.readUInt16LE(p + 28), lx = b.readUInt16LE(p + 30), lc = b.readUInt16LE(p + 32), loc = b.readUInt32LE(p + 42);
    const ini = loc + 30 + b.readUInt16LE(loc + 26) + b.readUInt16LE(loc + 28), d = b.subarray(ini, ini + tam);
    o[b.toString('utf8', p + 46, p + 46 + ln)] = metodo ? inflateRawSync(d) : d;
    p += 46 + ln + lx + lc;
  }
  return o;
}

// Descompresión LZSS clásica (ventana de 4096, hasta 18 bytes por copia), la otra que usa SWORD.
function lzss(b, largo) {
  const N = 4096, F = 18, ventana = Buffer.alloc(N, 0x20), sal = []; let r = N - F, i = 0, banderas = 0;
  const pon = (c) => { sal.push(c); ventana[r] = c; r = (r + 1) & (N - 1); };
  while (i < b.length && sal.length < largo) {
    banderas >>= 1; if (!(banderas & 256)) banderas = b[i++] | 0xff00;
    if (banderas & 1) pon(b[i++]);
    else { const a = b[i++], c = b[i++], pos = a | ((c & 0xf0) << 4), n = (c & 0x0f) + 3; for (let k = 0; k < n; k++) pon(ventana[(pos + k) & (N - 1)]); }
  }
  return Buffer.from(sal);
}

// Si un versículo quedó vacío porque la fuente lo pegó al anterior con su número («… 50 …»), se separa.
function separarPegados(vv) {
  vv.forEach((x, i) => {
    if (x || !i) return; const m = vv[i - 1].match(new RegExp(`^([\\s\\S]+?)\\s${i + 1}\\s+([\\s\\S]+)$`));
    if (m) { vv[i - 1] = m[1]; vv[i] = m[2]; }
  });
  return vv;
}

async function sword(modulo, id) {
  const zip = leerZip(await descargar(`${CROSSWIRE}${modulo}.zip`, join(CACHE_ANT, 'crosswire', `${modulo}.zip`)));
  const pieza = (fin) => zip[Object.keys(zip).find((k) => k.endsWith(fin))];
  const conf = pieza('.conf').toString('utf8');
  if (!/^DistributionLicense=Public Domain\s*$/m.test(conf)) throw new Error(`${modulo}: la licencia ya no dice dominio público`);
  if (/^Versification=(?!KJV)/m.test(conf)) throw new Error(`${modulo}: numeración no prevista`);
  const esLzss = /^CompressType=LZSS/m.test(conf), kjv = await versificacionKJV(), libros = {};
  for (const [t, lista] of [['ot', AT], ['nt', NT]]) {
    const bzs = pieza(`/${t}.bzs`), bzv = pieza(`/${t}.bzv`), bzz = pieza(`/${t}.bzz`);
    if (!bzz?.length || bzz.length < 100) continue; // testamento vacío
    const esperado = 2 + lista.reduce((s, l) => s + 1 + kjv[l].length + kjv[l].reduce((a, n) => a + n, 0), 0);
    if (bzv.length !== esperado * 10) throw new Error(`${modulo}/${t}: índice de ${bzv.length / 10}, se esperaban ${esperado}`);
    const bloques = {};
    const bloque = (i) => {
      if (bloques[i]) return bloques[i];
      const ini = bzs.readUInt32LE(i * 12), d = bzz.subarray(ini, ini + bzs.readUInt32LE(i * 12 + 4));
      return bloques[i] = esLzss ? lzss(d, bzs.readUInt32LE(i * 12 + 8)) : inflateSync(d);
    };
    const crudo = (k) => { const n = bzv.readUInt16LE(k * 10 + 8), o = bzv.readUInt32LE(k * 10 + 4); return n ? bloque(bzv.readUInt32LE(k * 10)).toString('utf8', o, o + n) : ''; };
    const leer = (k) => { const x = limpiar((ERRATAS[id] || []).reduce((t, [de, a]) => t.replace(de, a), sinMarcas(crudo(k)))); return x === '-' ? '' : x; }; // Scío marca con «-» lo que la Vulgata numera aparte
    let k = 2; // 0 = módulo, 1 = testamento; luego, por libro: portada, y por capítulo: encabezado + versículos
    for (const l of lista) {
      k++;
      libros[l] = kjv[l].map((n) => {
        k++; // encabezado del capítulo
        return separarPegados(Array.from({ length: n }, () => leer(k++)));
      });
    }
  }
  return ajustar(id, libros);
}

// ---------- Torres Amat, transcripción Emendatio (CC0) ----------
async function torresAmat() {
  const j = JSON.parse(await descargar('https://emendatio.reverdin.eu/scarica/es-torres-amat-1884.json', join(CACHE_ANT, 'emendatio', 'es-torres-amat-1884.json')));
  if (j.meta.licence !== 'CC0-1.0') throw new Error('Torres Amat: la licencia ya no es CC0');
  const libros = {};
  for (const [l, caps] of Object.entries(j.text)) {
    const cc = libros[l] = [];
    for (const [c, vs] of Object.entries(caps)) { const vv = cc[c - 1] = []; for (const [v, t] of Object.entries(vs)) vv[v - 1] = limpiar(t); }
  }
  // Ester y Daniel vienen con sus adiciones (ESG, DAG). Para el canon de 66 se saca además la parte protocanónica.
  const est = libros.ESG;
  if (est) { libros.EST = [...est.slice(0, 9), est[9].slice(0, 3)].map((c) => [...c]); libros.ESG = esterGriego(est); } // 10:4 en adelante son las adiciones
  const dan = libros.DAG;
  if (dan) { // Dn 3:24-90 (cántico de los tres jóvenes) y 13-14 son adiciones; 3:98-100 equivale a 4:1-3
    libros.DAN = dan.slice(0, 12).map((c) => [...c]);
    libros.DAN[2] = [...dan[2].slice(0, 23), ...dan[2].slice(90, 97)];
    libros.DAN[3] = [...dan[2].slice(97, 100), ...dan[3]];
  }
  if (libros.PSA) libros.PSA = salmosHebreos(libros.PSA, (await helloao('spa_r09')).PSA.map((c) => c.length));
  return ajustar('ta1884', libros);
}

// La Vulgata deja las adiciones de Ester al final (10:4-16:24). Las Biblias con el Ester griego las ponen donde van en el
// relato; se pasan a esos mismos versículos (los de la Biblia Libre para el Mundo) sin quitar ni cambiar texto.
function esterGriego(e) {
  const v = (c, a, b = a) => e[c - 1].slice(a - 1, b), une = (...t) => limpiar(t.flat().join(' ')), g = e.slice(0, 10).map((c) => [...c]);
  g[0][0] = une(v(11, 2, 12), v(12, 1, 6), v(1, 1));                       // sueño de Mardoqueo
  g[2][12] = une(v(3, 13), v(13, 1, 7));                                   // carta contra los judíos
  g[3][7] = une(v(4, 8), v(15, 1, 3));                                     // recado de Mardoqueo
  g[3].push(...v(13, 8, 18), ...v(14, 1, 19));                             // oraciones de Mardoqueo y de Ester
  g[4][0] = une(v(5, 1), v(15, 4, 14)); g[4][1] = une(v(5, 2), v(15, 15, 19)); // Ester ante el rey
  g[7][11] = une(v(8, 12), v(16, 1, 24));                                  // carta a favor de los judíos
  g[9].push(...v(11, 1));                                                  // nota final
  return g;
}

// Pasa los Salmos de la numeración de la Vulgata a la de Reina-Valera para poder compararlos lado a lado.
// Cuando el título va contado como versículo, se une al versículo 1: no se pierde texto.
function salmosHebreos(s, largos) {
  const de = (n) => s[n - 1] || [], sal = [];
  for (let h = 1; h <= 150; h++) {
    let v;
    if (h <= 8 || h >= 148) v = de(h);
    else if (h === 9) v = de(9).slice(0, 21); else if (h === 10) v = de(9).slice(21);
    else if (h === 114) v = de(113).slice(0, 8); else if (h === 115) v = de(113).slice(8);
    else if (h === 116) v = [...de(114), ...de(115)];
    else if (h === 147) v = [...de(146), ...de(147)];
    else v = de(h - 1);
    const sobra = v.length - largos[h - 1];
    // El 2 y el 4 parten distinto: van en AJUSTES.
    if (sobra > 0 && sobra <= 2 && ![2, 4, 116, 147].includes(h)) v = [limpiar(v.slice(0, sobra + 1).join(' ')), ...v.slice(sobra + 1)];
    sal.push([...v]);
  }
  return sal;
}

// ---------- Sagradas Escrituras, Versión Antigua (Gutenberg 6528) ----------
async function gutenbergSEV() {
  const crudo = (await descargar('https://www.gutenberg.org/cache/epub/6528/pg6528.txt', join(CACHE_ANT, 'sev_pg6528.txt'))).toString('utf8');
  if (!/puede ser usado libremente siempre y cuando su contenido\s+no sea alterado/.test(crudo)) throw new Error('SEV: no aparece el permiso del autor');
  const lineas = crudo.split(/\r?\n/).map((x) => x.trim());
  const fin = lineas.findIndex((x) => x.startsWith('*** END OF'));
  const libros = {}; let pos = -1, cap = 0, trozos = {};
  // Un libro nuevo empieza con su nombre en mayúsculas (a veces «1 SAMUEL»). Van en el orden del canon.
  const esTitulo = (x) => /^([123] )?[A-ZÁÉÍÓÚÑ]{3,}( [A-ZÁÉÍÓÚÑ]+)*$/.test(x) && !/^CAP[IÍ]TULO/.test(x);
  const inicio = lineas.indexOf('GÉNESIS');
  for (let i = inicio; i < fin; i++) {
    const x = lineas[i]; if (!x) continue;
    const c = x.match(/^CAP[IÍ]TULO\s+(\d+)\.?$/);
    if (c) { cap = +c[1]; trozos[CANON[pos]][cap - 1] = []; continue; }
    if (esTitulo(x) && (lineas.slice(i + 1, i + 6).some((y) => /^CAP[IÍ]TULO\s+1$/.test(y)) || lineas.slice(i + 1, i + 6).some((y) => /^1 /.test(y)))) { pos++; cap = 1; trozos[CANON[pos]] = [[]]; titulosSEV.push(x); continue; }
    trozos[CANON[pos]][cap - 1].push(x);
  }
  if (pos !== 65) throw new Error(`SEV: se hallaron ${pos + 1} libros, se esperaban 66 (${titulosSEV.join(', ')})`);
  for (const [l, caps] of Object.entries(trozos)) libros[l] = Array.from(caps, (c) => partirVersiculos((c || []).join('\n')));
  return libros;
}
const titulosSEV = [];

// Corta un capítulo por sus números, en orden. Casi siempre cada versículo abre renglón; a veces dos van seguidos.
function partirVersiculos(t) {
  const marcas = []; let desde = 0;
  for (let n = 1; ; n++) {
    const enLinea = new RegExp(`(^|\\n)${n}(?:\\s+)`, 'g'), suelto = new RegExp(`([\\s])${n}\\s+(?=[\\[¿¡(A-ZÁÉÍÓÚÑa-záéíóúñ])`, 'g');
    enLinea.lastIndex = suelto.lastIndex = desde;
    const sig = new RegExp(`(^|\\n)${n + 1}\\s+`, 'g'); sig.lastIndex = desde; const tope = sig.exec(t)?.index ?? Infinity;
    let m = enLinea.exec(t); if (!m || m.index > tope) { m = suelto.exec(t); if (m && m.index > tope) m = null; }
    if (!m) { if (tope === Infinity) break; marcas.push(null); continue; }
    desde = m.index + m[0].length - 1; marcas.push([m.index, m.index + m[0].length]);
  }
  return marcas.map((m, i) => { if (!m) return ''; const s = marcas.slice(i + 1).find(Boolean); return limpiar(t.slice(m[1], s ? s[0] : undefined)); });
}

// ---------- correcciones revisadas a mano ----------
// Basura de la digitalización: [lo que trae el módulo, lo que debe decir]. Solo marcas sueltas, letras de otro alfabeto y pegotes.
const PEGADO = [/,(?=\p{L})/gu, ', ']; // falta el espacio tras la coma
const ERRATAS = {
  scio1797: [PEGADO, [/dixére:Mirad/, 'dixére: Mirad'], [/\s*FIN DEL NUEVO TESTAMENTO DE N\. S\. J\. C\.\s*$/, ''], [/Maɛ/g, 'Mas'], [/ટ\s*/g, ''], [/ό/g, 'ó'], [/У/g, 'Y'], [/[șş]/g, 's'], [/ś/g, 's'], [/з/g, 's'], [/ṛ/g, 'r'], [/Ε/g, 'E'], [/Α/g, 'A'], [/ą/g, 'a'], [/ẹ/g, 'e'], [/ý/g, 'y']],
  rv1858: [[/Céfas;\./, 'Céfas;'], [/\s*\{[^}]*\}\s*$/, ''], [/~/g, ' '], [/[*^]/g, '']], // {nota final de la epístola} y llamadas de notas que no vienen
  peshitta: [[/V/g, 'ܡ'], [/\u0724/g, '\u0723']], // en Hebreos 6-7 la mem final quedó como una V latina; y toda sámek venía con el código de la forma final
  etheridge: [PEGADO, [/^3But/, 'But'], [/heavens 3\?/, 'heavens?'], [/fellowlabourer,1 /, 'fellowlabourer, '], [/confession of 6 Aloha/, 'confession of Aloha']],
  murdock: [PEGADO, [/\x0f/g, ' '], [/\s*\ufffd/g, ''], [/Jesus said to him: 1 tell/, 'Jesus said to him: I tell'], [/\[ \((?:III John|Romans|Revelation of John) \d+:\d+\) ([^\]]*?)\s*\]/, '$1'], [/ (?:10\)|\((?:l9|3l)\)) /, ' ']],
};

// Cambios de corte, en orden. Cada uno actúa sobre cómo quedó el capítulo tras el anterior:
//   corta libro c:v frase → desde la frase pasa al versículo siguiente (si está vacío lo llena; si no, abre uno nuevo)
//   une   libro c:v       → junta el versículo con el que sigue
//   vacio libro c:v       → abre un hueco: la edición no trae ese versículo
//   sube  libro c:n       → los n primeros versículos del capítulo pasan al final del anterior
//   baja  libro c:n       → los n últimos versículos del capítulo pasan al comienzo del siguiente
const AJUSTES = {
  rv1865: `
    corta 1CH 3:22 Los hijos de Naarias
    corta 2CH 33:10 por lo cual Jehová trajo
    corta PSA 13:5 Cantaré a Jehová
    corta JER 39:17 porque escapando te escaparé`,
  rv1858: `corta 2CO 13:12 Todos los santos`,
  scio1797: `
    une LUK 9:42
    corta LUK 9:43 Poned en vuestros corazones
    corta ACT 14:6 y allí predicaban
    corta ACT 19:40 Y habiendo dicho esto
    corta 2CO 13:12 Todos los Santos
    corta REV 20:7 y engañará las Gentes
    une REV 20:9
    corta REV 20:9 Y el diablo
    une REV 20:10`,
  murdock: `
    corta MAT 26:29 And they sang praises
    une MAT 26:45
    corta MAT 26:45 Arise, let us go
    corta MRK 4:9 And when they were by themselves
    corta MRK 8:18 When I broke
    corta MRK 9:30 For he taught
    corta MRK 11:18 And when it was evening
    corta LUK 18:34 And as they came near
    corta ACT 19:40 And having said these things
    corta ACT 20:16 And from Miletus
    corta 2CO 13:12 All the saints
    quita PHM 1:1
    corta COL 4:18 philemon1:01
    baja COL 4:1 PHM`,
  ta1884: `
    corta GEN 5:31 Pero Noé siendo
    vacio GEN 49:32
    corta GEN 50:22 y vió á los hijos de Ephraim
    vacio EXO 39:18
    vacio EXO 39:20
    une EXO 39:28
    une EXO 39:38
    corta EXO 40:13 y será su uncion
    vacio EXO 40:14
    une LEV 15:19
    vacio LEV 15:23
    corta LEV 26:45 Estos son los decretos
    corta NUM 11:34 Partidos en fin
    sube NUM 13:1
    une NUM 15:11
    vacio NUM 15:12
    vacio NUM 15:16
    une NUM 15:18
    une NUM 20:28
    corta NUM 27:3 ¿Por qué razon
    une NUM 27:8
    sube NUM 30:1
    une JOS 4:23
    une JOS 5:14
    corta JOS 21:36 y Jethson
    corta JOS 21:38 y Hesebon
    une JDG 5:31
    corta JDG 21:24 En aquellos dias no habia
    une 1SA 20:42
    sube 1SA 24:1
    une 1KI 22:43
    corta 1CH 11:32 Azmoth de Bauram
    une 1CH 11:35
    corta 1CH 11:46 Eliel, y Obed
    corta 1CH 20:7 Estos son los hijos de Rapha
    corta NEH 3:30 Tras éste, Melchias
    une NEH 7:43
    corta NEH 7:47 los hijos de Lebana
    corta NEH 12:33 Judas y Benjamin
    une JOB 16:4
    baja JOB 39:5
    baja JOB 40:9
    corta JOB 42:16 y murió ya
    une PSA 2:12
    une PSA 4:1
    une PSA 4:8
    corta PSA 4:5 Dicen muchos
    une PSA 4:6
    une PSA 13:2
    corta PSA 13:5 cantaré al Señor
    une PSA 44:1
    corta PSA 44:21 El hecho es
    une PSA 56:1
    corta PSA 56:10 En Dios tengo
    baja ECC 4:1
    sube ECC 7:1
    vacio SNG 1:1
    baja SNG 5:1
    une ISA 45:23
    corta JER 37:4 Entre tanto el ejército
    corta EZK 2:9 y le abrió
    une HOS 2:23
    sube HOS 14:1
    une AMO 6:10
    sube JON 2:1
    corta MIC 5:11 y quitaré de tus manos
    sube HAG 2:1
    corta MAT 17:14 le dijo: Señor
    corta MRK 4:40 Y quedaron sobrecogidos
    baja MRK 8:1
    une JHN 6:51
    corta JHN 11:56 Pero los pontífices
    corta ACT 7:55 Y dijo: Estoy
    corta ACT 14:6 y predicando
    corta ACT 19:40 Dicho esto
    corta 2CO 1:23 no es esto porque
    corta 2CO 13:12 Todos los santos
    corta 1TH 4:11 y que os porteis
    corta 2TH 2:10 Por eso Dios
    baja REV 12:1
    une REV 13:1
    corta REV 20:7 y saldrá, y engañará
    une REV 20:9
    corta REV 20:9 y el diablo
    une REV 20:10
    une WIS 2:24
    une WIS 5:13
    une WIS 6:1
    une WIS 6:21
    une WIS 9:18
    une WIS 11:5
    corta WIS 17:9 se morian de miedo
    corta WIS 19:12 pero sobre los Egypcios
    corta WIS 19:21 Así que, oh Señor
    une BAR 3:34
    vacio BAR 6:1
    une BAR 6:43
    vacio BAR 6:52
    baja DAG 3:3
    baja DAG 13:1
    une DAG 14:42
    une 1MA 1:4
    une 1MA 1:30
    une 1MA 1:45
    une 1MA 12:53
    une 1MA 13:52
    une 2MA 2:18
    une 2MA 12:45
    une 2MA 15:36`,
};
function ajustar(id, libros) {
  const usados = new Set();
  for (const linea of (AJUSTES[id] || '').split('\n').map((x) => x.trim()).filter(Boolean)) {
    const [, que, l, c, n, resto] = linea.match(/^(\w+) (\w+) (\d+):(\d+)(?: (.+))?$/), caps = libros[l], vv = caps[c - 1], i = n - 1;
    usados.add(vv);
    if (que === 'corta') {
      const p = vv[i].indexOf(resto);
      if (p <= 0 || vv[i].indexOf(resto, p + 1) > 0) throw new Error(`${id}: el corte «${linea}» no calza`);
      const cola = vv[i].slice(p); vv[i] = vv[i].slice(0, p).replace(/[\s—]+$/, '');
      if (vv[+n] === '') vv[+n] = cola; else vv.splice(+n, 0, cola);
    } else if (que === 'une') vv.splice(i, 2, limpiar(vv.slice(i, i + 2).join(' ')));
    else if (que === 'vacio') vv.splice(i, 0, '');
    else if (que === 'quita') vv[i] = ''; // solo lo usa murdock: Filemón 1:1 repite Tito 2:15 y el verdadero está pegado a Colosenses 4:18
    else if (que === 'sube') { caps[c - 2].push(...vv.splice(0, +n)); usados.add(caps[c - 2]); }
    else if (que === 'baja' && resto) libros[resto][0][0] = vv.splice(-n).join(' ').replace(/^philemon1:01 /, '');
    else if (que === 'baja') { caps[c].unshift(...vv.splice(-n)); usados.add(caps[c]); }
    else throw new Error(`${id}: ajuste desconocido «${linea}»`);
  }
  for (const vv of usados) while (vv.length && vv.at(-1) === '') vv.pop(); // huecos que quedaron al final tras repartir
  return libros;
}

// ---------- programa ----------
// El canon se compara con la numeración moderna; los deuterocanónicos, con la Biblia Libre para el Mundo.
const referencia = { ...(await helloao('spa_blm')), ...(await helloao('eng_kjv')) };
const basura = /[<>{}|\\^~*_=\ufffd\x00-\x1f\x7f]|&\w+;|\d/;
const pedidos = process.argv.slice(2);
let fallos = 0;
for (const v of VERSIONES.filter((x) => !pedidos.length || pedidos.includes(x.id))) {
  try {
    const libros = await v.traer(), carpeta = join(SALIDA, v.id), distintos = [], vacios = [], sucios = []; let nl = 0, nv = 0;
    await mkdir(carpeta, { recursive: true });
    for (const [l, caps] of Object.entries(libros)) {
      const limpio = Array.from(caps, (c) => Array.from(c || [], (x) => x || ''));
      const llenos = limpio.flat().filter(Boolean).length; if (!llenos) continue; // libro que la fuente no trae
      await writeFile(join(carpeta, `${l}.json`), JSON.stringify(limpio));
      nl++; nv += llenos;
      const ref = referencia[l];
      limpio.forEach((c, i) => { if (ref && c.length !== ref[i]?.length) distintos.push(`${l} ${i + 1} (${c.length}/${ref[i]?.length ?? 0})`); c.forEach((x, k) => { if (!x) vacios.push(`${l} ${i + 1}:${k + 1}`); else if (basura.test(x)) sucios.push(`${l} ${i + 1}:${k + 1}`); }); });
      if (ref && ref.length !== limpio.length) distintos.push(`${l}: ${limpio.length} capítulos, la referencia trae ${ref.length}`);
    }
    console.log(`\n${v.id} · ${v.n} · ${v.licencia}\n  ${nl} libros, ${nv} versículos`);
    if (distintos.length) console.log(`  capítulos con otra cantidad de versículos que la referencia (${distintos.length}): ${distintos.join(', ')}`);
    if (sucios.length) { if (v.id !== 'sev') fallos++; /* la de Stendal no se toca ni para quitar una errata */ console.error(`  versículos con marcas o números sueltos (${sucios.length}): ${sucios.slice(0, 40).join(', ')}`); }
    if (vacios.length) console.log(`  versículos vacíos en la fuente (${vacios.length}): ${vacios.slice(0, 80).join(', ')}${vacios.length > 80 ? '…' : ''}`);
  } catch (e) { fallos++; console.error(`\n${v.id}: FALLÓ · ${e.message}`); }
}
process.exitCode = fallos ? 1 : 0;
