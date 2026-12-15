"""« À vérifier » : les doutes du modèle de contexte sont à part, hors des totaux, et « C'est voulu » les retire."""
from commun import *

TEXTE = ["Il habitait une grande salle ou quatre messieurs écrivaient autour d’une large table verte.",
         "La nuit tombait. Les enfants dormait déjà."]
REMPLIT = """t=>{const e=$('#ed');e.innerHTML=t.map(x=>'<p>'+x+'</p>').join('');e.dispatchEvent(new Event('input',{bubbles:true}));
  flushEd();AN.scope='sc:'+CUR;AN.tab='err';AN.cat=''}"""


async def principal(p, b):
    pg = await (await b.new_context(viewport={'width': 1440, 'height': 1000})).new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg, 'manuscrit')
    await pg.evaluate(REMPLIT, TEXTE)
    await pg.wait_for_function("CSS.highlights.has('hl-doute')&&CSS.highlights.has('hl-gram')", timeout=40000)
    soulignes = await pg.evaluate("[...CSS.highlights.get('hl-doute')].map(r=>r.toString())")
    verifie('souligné à part dans le texte', soulignes == ['ou'], soulignes)
    await pg.screenshot(path=sortie('doutes-texte.png'))
    await pg.evaluate("go('analyse')")
    await pg.wait_for_selector('#doutes .ii', timeout=40000)
    liste = await pg.evaluate("$$('#doutes mark').map(m=>m.textContent)")
    verifie('liste « À vérifier »', liste == ['ou'], liste)
    total = await pg.evaluate("[AN.R.cats.gram,$('#cats b').textContent]")
    verifie('hors des totaux', total == [1, '1'], total)
    await pg.locator('#doutes').scroll_into_view_if_needed()
    await pg.screenshot(path=sortie('doutes.png'))
    await pg.set_viewport_size({'width': 390, 'height': 800})
    verifie('tient sur un téléphone', await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    await pg.click('#doutes [data-ok]')
    await pg.wait_for_timeout(300)
    verifie('« C’est voulu » la retire', await pg.evaluate("!$('#doutes')"))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:5] or '')

lance(principal)
