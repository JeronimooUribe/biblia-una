# Baja las letras y los íconos y deja en app/ solo lo que se usa: app/fuentes/*.woff2 y app/css/letras.css.
# Uso: python herramientas/armar-letras.py   (necesita `pip install fonttools brotli`)
# Correrlo al usar un ícono nuevo. Los que se nombran en index.html o en app/js entran solos; EXTRA son los que se escriben por partes.
import pathlib, re, subprocess, sys, tempfile, urllib.request
APP = pathlib.Path(__file__).resolve().parent.parent / 'app'
PH = 'https://unpkg.com/@phosphor-icons/web@2.1.1/src/bold/'
GF = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400..700&family=Literata:opsz,wght@7..72,400..700&family=Noto+Serif+Hebrew:wght@400..700&display=swap'
CONJUNTOS = {('Figtree', 'latin'), ('Literata', 'latin'), ('Literata', 'greek'), ('Literata', 'greek-ext'), ('Literata', 'latin-ext'), ('Noto Serif Hebrew', 'hebrew')}
EXTRA = set('sun,sun-horizon,share-network,whatsapp-logo,download-simple,image,highlighter-circle,highlighter,check,check-circle,calendar-check,wifi-slash,device-mobile,export,plus-square,house,copy,play,heart,arrow-counter-clockwise,book-bookmark,book-open,lightbulb,dots-three-vertical,translate,cloud-check,list,puzzle-piece,chat-circle-text,arrow-right,caret-left'.split(','))
def bajar(u):  # con navegador moderno, Google entrega woff2
    return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36'}), timeout=40).read()
src = ''.join(p.read_text('utf8') for p in [APP / 'index.html', *sorted((APP / 'js').glob('*.js')), *sorted((APP / 'data').glob('planes.json'))])
todos = dict(re.findall(r'\.ph-bold\.ph-([a-z0-9-]+):before\s*\{\s*content:\s*"\\([0-9a-f]+)"', bajar(PH + 'style.css').decode()))
usa = sorted(n for n in todos if n in EXTRA or re.search(r"['\"]" + re.escape(n) + r"['\"]", src) or re.search('ph-' + re.escape(n) + r'["\s]', src))
if EXTRA - set(todos): sys.exit(f'No existen estos íconos: {EXTRA - set(todos)}')
out = APP / 'fuentes'; out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as t:
    f = pathlib.Path(t) / 'ph.woff2'; f.write_bytes(bajar(PH + 'Phosphor-Bold.woff2'))
    subprocess.check_call([sys.executable, '-m', 'fontTools.subset', str(f), '--unicodes=' + ','.join('U+' + todos[n] for n in usa), '--flavor=woff2', '--layout-features=', f'--output-file={out / "iconos.woff2"}'])
res = '/* Letras e íconos propios: nada se pide a otros servidores. Figtree, Literata y Noto Serif Hebrew (SIL OFL 1.1); Phosphor Icons (MIT), solo los que se usan. Se arma con herramientas/armar-letras.py */\n'
for sub, cara in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', bajar(GF).decode(), re.S):
    fam = re.search(r"family: '([^']+)'", cara)[1]
    if (fam, sub) not in CONJUNTOS: continue
    n = f'{fam.split()[0].lower()}-{sub}.woff2'
    (out / n).write_bytes(bajar(re.search(r'url\((.*?)\)', cara)[1]))
    res += re.sub(r'url\(.*?\)', f'url(../fuentes/{n})', cara) + '\n'
res += '@font-face { font-family: "Phosphor-Bold"; src: url(../fuentes/iconos.woff2) format("woff2"); font-display: block; }\n.ph-bold { font-family: "Phosphor-Bold" !important; font-style: normal; font-weight: normal; line-height: 1; speak: never; text-transform: none; -webkit-font-smoothing: antialiased; }\n'
res += ''.join(f'.ph-{n}::before {{ content: "\\{todos[n]}"; }}\n' for n in usa)
(APP / 'css/letras.css').write_text(res, encoding='utf8', newline='\n')
print(len(usa), 'íconos;', ', '.join(f'{p.name} {p.stat().st_size}' for p in sorted(out.glob('*.woff2'))))
