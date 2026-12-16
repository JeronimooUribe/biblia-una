// La edición de Stendal solo se puede usar sin alterarla: lo que muestra la app debe ser, letra por letra, lo del archivo original.
// Solo se quitan los números de versículo, los títulos de libro y capítulo y los saltos de línea.
import { readFileSync } from 'node:fs';
const lee = (r) => readFileSync(new URL('../' + r, import.meta.url), 'utf8');
const pegado = (t) => t.replace(/\d+/g, '').replace(/\s+/g, '');
const crudo = lee('fuentes/cache/antiguas/sev_pg6528.txt').split(/\r?\n/).map((x) => x.trim());
const desde = crudo.indexOf('GÉNESIS'), hasta = crudo.findIndex((x) => x.startsWith('*** END OF'));
const LIBRO = /^([123] )?[A-ZÁÉÍÓÚÑ]{3,}( [A-ZÁÉÍÓÚÑ]+)*$/;
const fuente = pegado(crudo.slice(desde, hasta).filter((x) => !LIBRO.test(x) && !/^CAP[IÍ]TULO\s+\d+\.?$/.test(x)).join('\n'));
const libros = JSON.parse(lee('app/data/indice.json')).libros.slice(0, 66);
const app = pegado(libros.map((l) => JSON.parse(lee(`app/data/v/antiguas/${l.id}.json`)).sev.flat().join('\n')).join('\n'));
if (fuente !== app) {
  let i = 0; while (fuente[i] === app[i]) i++;
  console.log(`STENDAL CAMBIÓ en la letra ${i} de ${fuente.length} (${app.length} en la app)\n  original: …${fuente.slice(i - 60, i + 120)}\n  app:      …${app.slice(i - 60, i + 120)}`); process.exitCode = 1;
} else console.log(`Stendal: ${app.length} letras, iguales al original`);
