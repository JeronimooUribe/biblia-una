// El nombre de la app vive aquí, en index.html y en manifest.webmanifest. Las claves «una:» de lo guardado NO se cambian: ahí están las notas de la gente.
export const NOMBRE = 'Nerí';
export const ENLACE = 'https://jeronimoouribe.github.io/biblia-una/';
// En el PC de pruebas o dentro de Claude, lo que se comparte lleva el enlace público.
export const enlaceDe = (lib, c, v) => `${location.hostname.endsWith('github.io') ? location.origin + location.pathname : ENLACE}${lib ? `#${lib}-${c}${v ? '-' + v : ''}` : ''}`;
