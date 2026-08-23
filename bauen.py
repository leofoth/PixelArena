#!/usr/bin/env python3
"""
Packt Pixel Arena in eine einzige HTML-Datei.

Warum: Beim Hochladen über die GitHub-Weboberfläche gehen Unterordner
leicht verloren. Eine einzelne Datei kann man nicht falsch hochladen —
und sie lässt sich auch per Mail oder USB-Stick weitergeben.

    python3 bauen.py

erzeugt  pixelarena-einzeldatei.html  im selben Ordner.
Die Quelldateien in css/ und js/ bleiben unangetastet; dort wird
weiterentwickelt.
"""

import pathlib
import re
import sys

HIER = pathlib.Path(__file__).resolve().parent
ZIEL = HIER / 'pixelarena-einzeldatei.html'


def lies(pfad: pathlib.Path) -> str:
    if not pfad.exists():
        sys.exit(f'Fehlt: {pfad.relative_to(HIER)}')
    return pfad.read_text(encoding='utf-8')


def bauen() -> None:
    html = lies(HIER / 'index.html')

    # --- Stylesheet einsetzen ---
    def stil_ersetzen(treffer):
        datei = treffer.group(1)
        return '<style>\n' + lies(HIER / datei) + '\n</style>'

    html, n_stil = re.subn(
        r'<link[^>]*rel=["\']stylesheet["\'][^>]*href=["\']([^"\']+)["\'][^>]*>',
        stil_ersetzen, html)

    # --- Skripte einsetzen ---
    def skript_ersetzen(treffer):
        datei = treffer.group(1)
        inhalt = lies(HIER / datei)
        # Ein </script> im Quelltext würde die Datei sonst vorzeitig beenden
        inhalt = inhalt.replace('</script>', '<\\/script>')
        return f'<!-- {datei} -->\n<script>\n{inhalt}\n</script>'

    html, n_skript = re.subn(
        r'<script src=["\']([^"\']+)["\']></script>',
        skript_ersetzen, html)

    ZIEL.write_text(html, encoding='utf-8')

    groesse = ZIEL.stat().st_size / 1024
    print(f'{ZIEL.name} gebaut — {n_stil} Stylesheet, {n_skript} Skripte, {groesse:.0f} KB')
    if n_stil != 1 or n_skript < 8:
        sys.exit('Achtung: Es wurde nicht alles eingesetzt — bitte index.html prüfen.')


if __name__ == '__main__':
    bauen()
