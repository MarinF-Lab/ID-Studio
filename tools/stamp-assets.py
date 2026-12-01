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
    html_path.write_text(html, encoding="utf-8")

if __name__ == "__main__":
    main()
