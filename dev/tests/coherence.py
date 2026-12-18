"""Relecture → Cohérence : les quatre listes s'affichent, un clic mène au passage, « C'est voulu » retire la remarque."""
from commun import *

PASSE = 'Le vent soufflait sur la lande et la pluie tombait sans bruit. Elle marchait vite, elle pensait à son frère.'
TEXTE = [PASSE, 'Ce matin Wanda sortit. Plus tard Wanda revint, puis Wannda repartit avec la clé.', 'Il ouvre la porte, traverse le couloir et regarde dehors. Personne ne répond.',
         PASSE + ' Une lueur opalescente glissait.', PASSE + ' La brume opalescente montait. Elle chercha la clef.']
REMPLIT = """t=>{const e=$('#ed');e.innerHTML=t.map(x=>'<p>'+x+'</p>').join('');e.dispatchEvent(new Event('input',{bubbles:true}));
  flushEd();AN.scope='sc:'+CUR;AN.tab='err'}"""
LISTES = """$$('#abody .card').filter(c=>c.querySelector('.ilist')).map(c=>c.querySelector('h3').firstChild.textContent.trim()+':'
  +[...c.querySelectorAll('mark')].map(m=>m.textContent).join(','))"""


async def principal(p, b):
    pg = await (await b.new_context(viewport={'width': 1440, 'height': 900})).new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg, 'manuscrit')
    await pg.evaluate(REMPLIT, TEXTE)
    await pg.evaluate("go('analyse')")
    await pg.click('#anav [data-t=coh]')
    await pg.wait_for_selector('#abody .ilist', timeout=40000)
    lus = await pg.evaluate(LISTES)
    for attendu in ('Noms qui varient:Wannda', 'Passé ou présent:ouvre', 'Mots rares répétés:opalescente'):
        verifie(attendu, attendu in lus, lus if attendu not in lus else '')
    g = await pg.evaluate("$$('#graphies .rli').map(r=>r.querySelector('mark').textContent+':'+[...r.querySelectorAll('.rla button')].map(b=>b.textContent).join('/'))")
    verifie('Variantes d’orthographe:clef (Harmoniser / Garder les deux)', g == ['clef:Harmoniser/Garder les deux'], g)
    await pg.screenshot(path=sortie('coherence.png'))
    await pg.click('#abody .ilist .ii [data-ok]')
    await pg.wait_for_timeout(300)
    verifie('« C’est voulu » retire la remarque', not await pg.evaluate("$('#abody').textContent.includes('Wannda')"))
    await pg.click('#abody .ilist .ii q')
    await pg.wait_for_timeout(700)
    lu = await pg.evaluate("VIEW+':'+getSelection().toString()")
    verifie('un clic mène au passage', lu == 'manuscrit:ouvre', lu)
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:5] or '')

lance(principal)
