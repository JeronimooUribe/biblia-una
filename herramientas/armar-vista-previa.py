# Arma app/vista-previa.jpg (la foto del enlace en WhatsApp) y app/icono-mascara-512.png (ícono que Android recorta).
# Uso: python herramientas/armar-vista-previa.py   (necesita Chrome y `pip install pillow`)
import os, pathlib, subprocess, tempfile
from PIL import Image
RAIZ = pathlib.Path(__file__).resolve().parent.parent
CHROME = next(p for p in [r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'] if os.path.exists(p))
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
    png = os.path.join(t, 'v.png')
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', f'--user-data-dir={t}/perfil', '--window-size=1400,900', '--virtual-time-budget=4000', f'--screenshot={png}', (RAIZ / 'herramientas/vista-previa.html').as_uri()], check=True, timeout=50, capture_output=True)
    Image.open(png).convert('RGB').crop((0, 0, 1200, 630)).save(RAIZ / 'app/vista-previa.jpg', quality=88, optimize=True)
icono = Image.open(RAIZ / 'app/icono-512.png').convert('RGB').resize((430, 430), Image.LANCZOS)
fondo = Image.new('RGB', (512, 512), '#ffffff'); fondo.paste(icono, (41, 41)); fondo.save(RAIZ / 'app/icono-mascara-512.png', optimize=True)
