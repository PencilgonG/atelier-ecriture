"""Correction dans le manuscrit : clic droit sur une faute, premier choix du menu, texte corrigé."""
from commun import *

# (texte fautif, partie à cliquer, texte attendu après le premier choix)
CAS = [
    ('Elle leva la tete vers lui.', 'tete', 'Elle leva la tête vers lui.'),
    ('Il savait qu’elle viendra demain.', 'viendra', 'Il savait qu’elle viendrait demain.'),
    ('Les lettres qu’il avait écrit dormaient là.', 'écrit', 'Les lettres qu’il avait écrites dormaient là.'),
    ('Elle voulait pas partir.', 'voulait', 'Elle ne voulait pas partir.'),
    ('Il faisait nuit.Personne ne parlait.', 'P', 'Il faisait nuit. Personne ne parlait.'),
    ('Il se tut , puis sortit.', ' ,', 'Il se tut, puis sortit.'),
    ('Attendez... murmura-t-il.', '...', 'Attendez… murmura-t-il.'),
    ('Il a pris le le train.', 'le le', 'Il a pris le train.'),
]


async def principal(p, b):
    pg = await (await b.new_context(viewport={'width': 1440, 'height': 900})).new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg, 'manuscrit')
    for texte, faute, attendu in CAS:
        await pg.keyboard.press('Escape')
        await pg.evaluate("""async t=>{P.settings.hl='all';const e=$('#ed');e.innerHTML='';const p=document.createElement('p');p.textContent=t;e.appendChild(p);
          e.dispatchEvent(new Event('input',{bubbles:true}));flushEd();await runHL()}""", texte)
        try:
            await pg.wait_for_function("([t,f])=>{const a=t.indexOf(f);return ISS.some(h=>h.i.s<a+f.length&&h.i.e>a&&(h.i.t==='spell'||h.i.fix))}",
                                       arg=[texte, faute], timeout=20000)
        except Exception:
            verifie(texte, False, 'faute non surlignée')
            continue
        pos = await pg.evaluate("""([t,f])=>{const n=$('#ed').firstChild.firstChild,a=t.indexOf(f),r=document.createRange();
          r.setStart(n,a);r.setEnd(n,a+f.length);const b=r.getBoundingClientRect();return[b.left+Math.min(3,b.width/2),b.top+b.height/2]}""", [texte, faute])
        await pg.mouse.click(*pos, button='right')
        await pg.wait_for_selector('.menu button:nth-of-type(2)', timeout=5000)
        await pg.click('.menu button:nth-of-type(2)')
        await pg.wait_for_timeout(200)
        lu = (await pg.evaluate("$('#ed').textContent"))
        verifie(f'{texte} → corrigé', lu == attendu, lu)
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:5] or '')

lance(principal)
