"""Relecture : catégories (rangée de boutons, filtre, infobulle) et réglage « Narrateur au ton oral »."""
from commun import *

TEXTE = ['Elle savait pas ou aller.', 'Les enfants joue dans la cour.', 'Il à mangé la pome.', 'Les lettres qu’il avait écrit dormaient là.']


async def principal(p, b):
    pg = await (await b.new_context(viewport={'width': 1440, 'height': 900})).new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg, 'manuscrit')
    await pg.evaluate("""t=>{const e=$('#ed');e.innerHTML=t.map(x=>'<p>'+x+'</p>').join('');e.dispatchEvent(new Event('input',{bubbles:true}));flushEd();AN.scope='sc:'+CUR;AN.tab='err'}""", TEXTE)

    async def relecture():
        await pg.evaluate("go('analyse')")
        await pg.wait_for_function("AN.gl&&$('#cats')", timeout=30000)
        return await pg.evaluate("Object.fromEntries($$('#cats [data-cat]').map(b=>[b.dataset.cat,+b.querySelector('b').textContent]))")

    n = await relecture()
    verifie('boutons par catégorie avec leur nombre', all(n.get(c) for c in ('homophones', 'accords', 'participes', 'orthographe', 'negation')), n)
    verifie('« Tout » = somme des catégories', n[''] == sum(v for k, v in n.items() if k), n[''])
    await pg.click('#cats [data-cat=homophones]')
    tags = await pg.evaluate("$$('#abody .ilist .ii .bdg .l').map(x=>x.textContent)")
    verifie('le filtre ne garde que la catégorie', len(tags) == n['homophones'] and set(tags) == {'Homophones'}, tags)
    vides = await pg.evaluate("AN.R.issues.filter(i=>catVisible(i)&&!(explique(i)||'').trim()).length")
    verifie('chaque remarque a une explication', vides == 0, vides)
    await pg.screenshot(path=sortie('categories.png'))
    await pg.set_viewport_size({'width': 390, 'height': 800})
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=sortie('categories-mobile.png'))
    verifie('pas de débordement sur téléphone', await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    await pg.set_viewport_size({'width': 1440, 'height': 900})
    await pg.evaluate("go('reglages')")
    await pg.wait_for_timeout(400)
    case = await pg.query_selector('[data-s=oral]')
    verifie('case « Narrateur au ton oral »', bool(case))
    await case.click()
    n2 = await relecture()
    verifie('ton oral : négation plus signalée, le reste inchangé', 'negation' not in n2 and n2['homophones'] == n['homophones'] and n2['accords'] == n['accords'], n2)
    await pg.evaluate("go('manuscrit')")
    await pg.wait_for_function("ISS.some(h=>h.i.cat==='homophones'||catOf(h.i)==='homophones')", timeout=20000)
    pos = await pg.evaluate("(()=>{const b=ISS.find(h=>catOf(h.i)==='homophones').r.getBoundingClientRect();return[b.left+b.width/2,b.top+b.height/2]})()")
    await pg.mouse.move(*pos)
    await pg.wait_for_timeout(200)
    tip = await pg.evaluate("$('#tip').textContent")
    verifie('infobulle : catégorie et explication', tip.lstrip('✕ ').startswith('Homophones') and len(tip) > 40, tip)
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:5] or '')

lance(principal)
