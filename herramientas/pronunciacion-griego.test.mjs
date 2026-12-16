// Prueba de pronunciacion-griego.mjs.  Ejecutar:  node herramientas/pronunciacion-griego.test.mjs
import { pronunciarGriego } from './pronunciacion-griego.mjs';

// [griego, pronunciación esperada]
const CASOS = [
  // Palabras básicas
  ['λόγος', 'lógos'],
  ['θεός', 'theós'],
  ['Θεοῦ', 'theú'],
  ['Κύριος', 'kírios'],
  ['Ἰησοῦς', 'iesús'],
  ['Ἰησοῦ', 'iesú'],
  ['Χριστός', 'jristós'],
  ['Χριστοῦ', 'jristú'],
  ['ἀγάπη', 'agápe'],
  ['πνεῦμα', 'pnéuma'],
  ['ἁμαρτία', 'hamartía'],
  ['μαθητεύσατε', 'mathetéusate'],
  ['βαπτίζοντες', 'baptídsontes'],
  ['ἄνθρωπος', 'ánthropos'],
  ['πορευθέντες', 'poreuthéntes'],
  ['Βίβλος', 'bíblos'],
  ['γενέσεως', 'guenéseos'],
  ['Δαυὶδ', 'dauíd'],
  ['Ἀβραάμ', 'abraám'],
  // Espíritu áspero
  ['υἱός', 'huiós'],
  ['υἱοῦ', 'huiú'],
  ['ὁ', 'ho'],
  ['ἡ', 'he'],
  ['οὗτος', 'hútos'],
  ['αἷμα', 'háima'],
  ['εὑρίσκω', 'heurísko'],
  ['ὑπό', 'hipó'],
  ['ὕδωρ', 'hídor'],
  ['ἵνα', 'hína'],
  ['ἅγιος', 'háguios'],
  ['ῥῆμα', 'réma'],
  ['Ῥαββί', 'rabbí'],
  // Gamma
  ['ἄγγελος', 'ánguelos'],
  ['εὐαγγέλιον', 'euanguélion'],
  ['ἐγώ', 'egó'],
  ['γυνή', 'guiné'],
  ['γῆ', 'gue'],
  ['γάρ', 'gar'],
  ['ἄγκυρα', 'ánkira'],
  ['σπλάγχνα', 'splánjna'],
  ['ἐλέγξει', 'elénxei'],
  ['λέγουσιν', 'légusin'],
  ['γινώσκω', 'guinósko'],
  // Diptongos y acento
  ['καί', 'kai'],
  ['εἶπεν', 'éipen'],
  ['οἶκος', 'óikos'],
  ['βασιλεία', 'basiléia'],
  ['βασιλεύς', 'basiléus'],
  ['οὐρανός', 'uranós'],
  ['οὐρανοῖς', 'uranóis'],
  ['δοῦλος', 'dúlos'],
  ['αὐτός', 'autós'],
  ['αὐτοῦ', 'autú'],
  ['ποιέω', 'poiéo'],
  ['Ἰουδαίας', 'iudáias'],
  ['ηὐξήθη', 'euxéthe'],
  ['δικαιοσύνη', 'dikaiosíne'],
  // Diéresis
  ['Ἠσαΐας', 'esaías'],
  ['πρωΐ', 'proí'],
  ['Μωϋσῆς', 'moisés'],
  ['Καϊάφας', 'kaiáfas'],
  ['πραΰς', 'praís'],
  // Iota suscrita y marcas mudas
  ['ᾅδης', 'hádes'],
  ['τῷ', 'to'],
  ['ζῳοποιέω', 'dsoopoiéo'],
  ['κἀγώ', 'kagó'],
  // Consonantes
  ['ζωή', 'dsoé'],
  ['ψυχή', 'psijé'],
  ['θάλασσα', 'thálassa'],
  ['ἐκκλησία', 'ekklesía'],
  ['ἀλλά', 'alá'],
  ['βάλλω', 'bálo'],
  ['Φαρισαῖοι', 'farisáioi'],
  ['ὀφθαλμός', 'ofthalmós'],
  ['ξένος', 'xénos'],
  ['σάρξ', 'sarx'],
  ['ἐχθρός', 'ejthrós'],
  // Sin acento (proclíticas / enclíticas) y monosílabos: sin tilde
  ['ἐν', 'en'],
  ['εἰς', 'eis'],
  ['ἐκ', 'ek'],
  ['οὐκ', 'uk'],
  ['μου', 'mu'],
  ['ἐστιν', 'estín'],
  ['τόν', 'ton'],
  ['τῆς', 'tes'],
  ['δέ', 'de'],
  ['διά', 'diá'],
  // Elisión, puntuación y dos acentos
  ['ἀλλ’', 'al'],
  ['δι’', 'di'],
  ['μετ’', 'met'],
  ['λόγος,', 'lógos'],
  ['θεός·', 'theós'],
  ['τίς;', 'tis'],
  ['[ὁ]', 'ho'],
  ['πνεῦμά', 'pnéuma'],
  ['ἄνθρωπός', 'ánthropos'],
  // Mayúsculas y varias palabras
  ['ΙΗΣΟΥΣ', 'iesús'],
  ['Ἐν ἀρχῇ ἦν ὁ Λόγος', 'en arjé en ho lógos'],
  ['κάτω¦κύψας', 'káto kípsas'],
  ['ὅ¦τι', 'ho ti'],
  ['Ἁρ¦μαγεδών', 'har maguedón'],
  ['μή‿', 'me'],
  ['', ''],
  // Añadidos por la revisión: enclíticas sin acento escrito → tilde en la última sílaba
  ['εἰμι', 'eimí'],
  ['ἐγώ εἰμι', 'egó eimí'],
  ['εἰσιν', 'eisín'],
  ['ἐστε', 'esté'],
  ['ἐσμεν', 'esmén'],
  ['τινες', 'tinés'],
  ['τινων', 'tinón'],
  ['ποτε', 'poté'],
  ['φησιν', 'fesín'],
  ['Μή¦Ποτε', 'me poté'],
  ['Γαββαθα', 'gabbathá'],
  ['Ραββουνι', 'rabbuní'],
  ['Ἱερα‿', 'hierá'],
  // Monosílabos con diptongo: siguen sin tilde
  ['καὶ', 'kai'],
  ['εἰς', 'eis'],
  ['οἱ', 'hoi'],
  ['τρεῖς', 'treis'],
  // Letreros en mayúsculas sin acentos (la cruz, Apocalipsis 17 y 19, Hechos 17)
  ['ΟΥΤΟΣ ΕΣΤΙΝ ΙΗΣΟΥΣ Ο ΒΑΣΙΛΕΥΣ ΤΩΝ ΙΟΥΔΑΙΩΝ', 'hútos estín iesús ho basiléus ton iudáion'],
  ['Ο ΝΑΖΩΡΑΙΟΣ', 'ho nadsoráios'],
  ['ΒΑΒΥΛΩΝ Η ΜΕΓΑΛΗ Η ΜΗΤΗΡ ΤΩΝ ΠΟΡΝΩΝ', 'babilón he megále he méter ton pornón'],
  ['ΒΔΕΛΥΓΜΑΤΩΝ', 'bdeligmáton'],
  ['ΒΑΣΙΛΕΥΣ ΒΑΣΙΛΕΩΝ ΚΑΙ ΚΥΡΙΟΣ ΚΥΡΙΩΝ', 'basiléus basiléon kai kírios kiríon'],
  ['ΑΓΝΩΣΤΩ ΘΕΩ', 'agnósto theó'],
  ['ΧΡΙΣΤΟΣ', 'jristós'],
  ['Αναθεμα', 'anáthema'],
  ['εἰκοσι', 'éikosi'],
  ['ἱνα‿', 'hína'],
  ['ὁ', 'ho'],
  // Theta doble y hiato en nombre hebreo
  ['Μαθθαῖος', 'mattháios'],
  ['Μαθθὰτ', 'matthát'],
  ['Ἐφραὶμ', 'efraím'],
  ['Ἐφραίμ', 'efraím'],
  // Términos y nombres conocidos (control de regresión)
  ['ἠλὶ ἠλὶ λεμὰ σαβαχθάνι', 'elí elí lemá sabajtháni'],
  ['Ἱερουσαλήμ', 'hierusalém'],
  ['Μελχισέδεκ', 'meljisédek'],
  ['Ἁλληλουϊά', 'haleluiá'],
  ['Καφαρναούμ', 'kafarnaúm'],
  ['Βεελζεβοὺλ', 'beeldsebúl'],
  ['τετέλεσται', 'tetélestai'],
  ['ὀργυιὰς', 'orgüiás'],
  ['κἀγώ', 'kagó'],
  ['δ’', 'd'],
];

// Cuenta los grupos de vocales de un trozo de la salida. Un monosílabo tiene un solo grupo
// («kai», «treis»); si hay dos o más grupos, la palabra tiene varias sílabas y exige tilde.
function gruposDeVocales(seg) {
  return (seg.replace(/gu(?=[eéií])/g, 'g').match(/[aeiouáéíóúü]+/g) || []).length;
}

let fallos = 0;
for (const [griego, esperado] of CASOS) {
  const obtenido = pronunciarGriego(griego);
  if (obtenido !== esperado) {
    fallos++;
    console.log(`FALLA  ${griego}  →  «${obtenido}»  (se esperaba «${esperado}»)`);
  }
}

// La salida solo puede tener letras del español en minúscula, tildes, ü y espacios.
const PERMITIDO = /^[a-zñáéíóúü ]*$/;
for (const [griego] of CASOS) {
  const obtenido = pronunciarGriego(griego);
  if (!PERMITIDO.test(obtenido)) {
    fallos++;
    console.log(`FALLA  ${griego}  →  «${obtenido}»  tiene caracteres no permitidos`);
  }
}

// Ninguna palabra lleva dos tildes, y ninguna de varias sílabas se queda sin tilde.
for (const [griego] of CASOS) {
  for (const seg of pronunciarGriego(griego).split(' ')) {
    const tildes = (seg.match(/[áéíóú]/g) || []).length;
    if (tildes > 1 || (tildes === 0 && gruposDeVocales(seg) > 1)) {
      fallos++;
      console.log(`FALLA  ${griego}  →  «${seg}»  tildes: ${tildes}`);
    }
  }
}

console.log(`${CASOS.length} casos, ${fallos} fallos`);
if (fallos) process.exit(1);
console.log('PRUEBA OK');
