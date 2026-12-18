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
    pg.on('pageerror', lambda e: erreurs.append('PAGEERROR ' + str(e) + ' @ ' + ' < '.join(x.strip()[:90] for x in (getattr(e, 'stack', '') or '').split(chr(10))[1:4])))
    pg.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)


# Mesure du texte affiché (partagée par navigation.py et design.py). Les couleurs passent par un canevas : tous les formats sont lus
# (rgb(), color(srgb …) produit par color-mix, etc.). Renvoie {contraste, petit, accent} : listes d'exemples fautifs.
TEXTE = """(decor)=>{const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),memo=new Map(),
  rgba=c=>{if(memo.has(c))return memo.get(c);cv.clearRect(0,0,1,1);cv.fillStyle='#000';cv.fillStyle=c;cv.fillRect(0,0,1,1);const d=[...cv.getImageData(0,0,1,1).data];memo.set(c,d);return d},
  lum=d=>{const v=d.slice(0,3).map(x=>x/255).map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]},
  fond=e=>{for(;e;e=e.parentElement){const s=getComputedStyle(e);if(s.backgroundImage!=='none'&&!s.backgroundImage.includes('gradient(90deg,transparent'))return null;const d=rgba(s.backgroundColor);if(d[3]>242)return d}return[255,255,255,255]},
  r={contraste:[],petit:[],accent:[]},dec=decor?rgba(decor).join():'';
  for(const e of document.querySelectorAll('body *')){if(e.closest('#print-root,svg text,canvas,.cover,.st-sc,.st-fe,.hidden,[hidden]'))continue;
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.data.trim().length>1))continue;const s=getComputedStyle(e);
    if(s.visibility==='hidden'||s.display==='none'||!e.getClientRects().length||+s.opacity<.05)continue;const b=e.getBoundingClientRect();if(b.width<2||b.height<2)continue;
    const ou=(e.id?'#'+e.id:e.className&&typeof e.className==='string'?'.'+e.className.split(' ')[0]:e.tagName.toLowerCase())+' « '+e.textContent.trim().slice(0,28)+' »',t=parseFloat(s.fontSize);
    if(t<12.99)r.petit.push(t+' '+ou);
    const c=rgba(s.color);if(dec&&c.join()===dec)r.accent.push(ou);
    const f=fond(e);if(!f)continue;const a=lum(c),g=lum(f),k=(Math.max(a,g)+.05)/(Math.min(a,g)+.05);if(k<(t>=24||t>=18.5&&+s.fontWeight>=700?3:4.5))r.contraste.push(k.toFixed(2)+' '+ou)}
  for(const k in r)r[k]=[...new Set(r[k])].slice(0,8);return r}"""
CONTRASTE = "()=>(" + TEXTE + ")('').contraste"


async def sans_sw(pg):
    """Retire le service worker, pour tester les fichiers actuels et non une version en cache."""
    await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r&&r.unregister())")


async def ouvre_demo(pg, vue=None):
    """Ouvre le livre d'exemple sans la visite guidée (elle bloquerait les clics)."""
    await pg.evaluate("kvSet('tourDone',1)")
    await pg.click('#wdemo')
    await pg.wait_for_timeout(1000)
    if vue:
        await pg.click(f'.nav [data-v={vue}]:visible')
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
