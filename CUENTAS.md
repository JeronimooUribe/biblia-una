# Cuentas y servicios

Ninguna clave se escribe aquí.

| Servicio | Para qué | Cuenta | Dónde está la llave |
|---|---|---|---|
| GitHub Pages | Publicar la app: https://jeronimoouribe.github.io/biblia-una/ | JeronimooUribe (repo público biblia-una) | Sin llave: publica la Action del repo |
| Netlify | Servidor de la IA: https://una-biblia-ia.netlify.app/api/ia | La de Jerónimo (plan gratis, 300 créditos al mes compartidos con sus otros sitios) | Variables del sitio una-biblia-ia |
| Google AI Studio (Gemini) | IA principal, plan gratis | La del escuadrón de IAs | GEMINI_API_KEY en `IA-Local/orquestador/.env` y en las variables de Netlify |
| Groq | IA de respaldo, plan gratis | La del escuadrón de IAs | GROQ_API_KEY en el mismo .env y en Netlify |
| Claude (página privada) | Copia de prueba en Claude, con su propia IA | La de Jerónimo | No usa llave |
| bible.helloao.org, Zenodo | Fuentes de textos y léxico (solo al armar datos) | No piden cuenta | No usan llave |
