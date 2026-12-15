"""Outils partagés par les tests : adresse, navigateur, dossier de sortie, vérifications."""
import asyncio, os, pathlib, sys, traceback
from playwright.async_api import async_playwright

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent.parent
SORTIE = ICI / 'sortie'          # captures et exports, ignorés par git
URL = os.environ.get('ATELIER_URL', 'http://localhost:8765/')
IMAGE = str(RACINE / 'icons' / 'icon-512.png')
SORTIE.mkdir(exist_ok=True)

_echecs = []


def verifie(nom, ok, detail=''):
    """Note une vérification ; le test échoue à la fin si l'une d'elles est fausse."""
    print(('  ok    ' if ok else '  ÉCHEC ') + nom + (f' : {detail}' if detail != '' else ''), flush=True)
    if not ok:
        _echecs.append(nom)


def sortie(nom):
    return str(SORTIE / nom)


def ecoute(pg, erreurs):
    """Récolte les erreurs JavaScript de la page."""
    pg.on('pageerror', lambda e: erreurs.append('PAGEERROR ' + str(e)))
    pg.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)


async def sans_sw(pg):
    """Retire le service worker, pour tester les fichiers actuels et non une version en cache."""
    await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r&&r.unregister())")


async def ouvre_demo(pg, vue=None):
    """Ouvre le livre d'exemple sans la visite guidée (elle bloquerait les clics)."""
    await pg.evaluate("kvSet('tourDone',1)")
    await pg.click('#wdemo')
    await pg.wait_for_timeout(1000)
    if vue:
        await pg.click(f'.nav [data-v={vue}]')
        await pg.wait_for_timeout(800)


def lance(principal):
    """Démarre Chrome, exécute principal(p, navigateur) et sort avec le code 1 en cas d'échec."""
    async def tout():
        async with async_playwright() as p:
            b = await p.chromium.launch(channel=os.environ.get('ATELIER_NAVIGATEUR', 'chrome'))
            try:
                await principal(p, b)
            finally:
                await b.close()
    try:
        asyncio.run(tout())
    except Exception:
        traceback.print_exc()
        _echecs.append('arrêt brutal')
    sys.exit(1 if _echecs else 0)
