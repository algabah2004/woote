"""Prépare une copie autonome du diaporama et du film pour un ordinateur sans réseau."""
from base64 import b64encode
from pathlib import Path
import re
from zipfile import ZipFile, ZIP_DEFLATED

racine = Path(__file__).resolve().parent.parent
site = "https://algabah2004.github.io/woote/"
destination = racine / "sortie" / "Woote.html"
destination.parent.mkdir(exist_ok=True)
types = {"svg": "image/svg+xml", "jpg": "image/jpeg", "woff2": "font/woff2", "mp4": "video/mp4", "vtt": "text/vtt"}


def lire(nom):
    return (racine / nom).read_text(encoding="utf-8")


def inclure(match):
    fichier = racine / match[0]
    contenu = b64encode(fichier.read_bytes()).decode("ascii")
    return "data:" + types[fichier.suffix[1:]] + ";base64," + contenu


# Les suffixes de version du site ne font pas partie des fichiers intégrés.
page = re.sub(r'(medias/presentation\.(?:jpg|mp4|vtt))\?v=[a-zA-Z0-9_-]+', r'\1', lire("pitch.html"))
page = re.sub(r'  <a class="copie"[^\n]+\n', "", page)
page = re.sub(r'<link rel="stylesheet" href="pitch\.css[^"]*">', lambda _: '<style>' + lire("pitch.css") + '</style>', page)
page = re.sub(r'<script defer src="src/pitch\.js[^"]*"></script>', "", page)
page = page.replace("</body>", "<script>" + lire("src/pitch.js") + "</script></body>")
page = page.replace('href="index.html"', f'href="{site}"')
for nom in ("village.html", "bureau.html", "credits.html"):
    page = page.replace('href="' + nom, 'href="' + site + nom)
page = page.replace('href="medias/presentation.mp4"', 'href="__LIEN_FILM__"')
page = re.sub(r'(?:medias|polices)/[a-z-]+\.(?:jpg|woff2|vtt|mp4|svg)', inclure, page)
page = page.replace("__LIEN_FILM__", site + "medias/presentation.mp4")
destination.write_text(page, encoding="utf-8")
with ZipFile(racine / "medias/Woote-jury.zip", "w", ZIP_DEFLATED) as archive:
    archive.write(destination, "Woote.html")
    archive.writestr("Credits.html", lire("credits.html").replace("<head>", f'<head><base href="{site}">'))
    archive.write(racine / 'polices/LICENCE-wix-madefor.txt', 'Licence-polices.txt')
