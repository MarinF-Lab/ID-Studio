#!/usr/bin/env python3
"""Versiona los CSS/JS de index.html con una huella de su contenido (?v=hash).

Ejecutar antes de cada deploy (lo hace también el workflow de GitHub Actions):
    python3 tools/stamp-assets.py
Así firebase.json puede cachear .css/.js por un año: si un archivo cambia,
cambia su URL y el navegador descarga la versión nueva.
"""
import hashlib, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ["styles.css", "script.js", "projects.js", "content.js", "firebase.js", "vendor/lenis.min.js"]

def main():
    html_path = ROOT / "index.html"
    html = html_path.read_text(encoding="utf-8")
    for rel in ASSETS:
        digest = hashlib.sha256((ROOT / rel).read_bytes()).hexdigest()[:10]
        pattern = re.compile(r'((?:href|src|data-firebase)=")' + re.escape(rel) + r'(?:\?v=[0-9a-f]+)?(")')
        html, n = pattern.subn(rf"\g<1>{rel}?v={digest}\g<2>", html)
        if n == 0:
            sys.exit(f"No se encontró {rel} en index.html")
        print(f"{rel:24} v={digest}")
    # Versión de la página (huella de todo lo anterior): la web la compara con
    # version.json para avisar cuando hay una publicación más nueva.
    body = re.sub(r'<meta name="app-version" content="[0-9a-f]*">', '', html)
    ver = hashlib.sha256(body.encode("utf-8")).hexdigest()[:12]
    html, n = re.subn(r'(<meta name="app-version" content=")[0-9a-f]*(">)', rf"\g<1>{ver}\g<2>", html)
    if n == 0:
        sys.exit('Falta <meta name="app-version" content=""> en index.html')
    (ROOT / "version.json").write_text('{"v": "%s"}\n' % ver, encoding="utf-8")
    print(f"{'versión de la página':24} {ver}")
    html_path.write_text(html, encoding="utf-8")

if __name__ == "__main__":
    main()
