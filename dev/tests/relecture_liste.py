"""Relecture : une seule remarque par faute, titre et conseil séparés, et la remarque disparaît partout dès que la faute est corrigée."""
from commun import *

TEXTE = ['Elle resta prêt de la porte.', 'A la fin, son coeur battait fort.', 'Tu est venu hier soir.', 'Il marchait lentement vers la mer.', 'Il était face face à elle.']
REMPLIT = "t=>{const e=$('#ed');e.innerHTML=t.map(x=>'<p>'+x+'</p>').join('');e.dispatchEvent(new Event('input',{bubbles:true}));flushEd();AN.scope='sc:'+CUR;AN.cat=''}"
FAUTES = "()=>AN.R.issues.filter(i=>['gram','spell','err','typo','doute'].includes(i.t)&&!i.minor).map(i=>i.p+':'+sceneParas(findScene(i.u).s)[i.p].slice(i.s,i.e))"


async def principal(p, b):
    pg = await (await b.new_context(viewport={'width': 1440, 'height': 900})).new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg, 'manuscrit')
    await pg.evaluate(REMPLIT, TEXTE)

    async def relecture(onglet='err'):
        await pg.evaluate("o=>{AN.tab=o;go('analyse')}", onglet)
        await pg.wait_for_function("AN.gl&&!GL.neurone.tourne&&!GL.neurone.reste", timeout=60000)
        await pg.wait_for_timeout(900)
        return sorted(await pg.evaluate(FAUTES))

    liste = await relecture()
    verifie('une remarque par faute', liste == ['0:prêt', '1:A', '1:coeur', '2:est', '4:face face'], liste)
    await pg.evaluate("AN.tab='voc';anBody()")
    t = await pg.evaluate("$$('#abody .ii .small.muted').map(x=>x.textContent.trim())")
    verifie('titre et conseil séparés à l’écran', 'Adverbe en -ment — Un verbe plus précis peut le remplacer' in t, t)
    # correction de même longueur (prêt → près) : la liste gardée en mémoire ne doit pas resservir
    await pg.evaluate("go('manuscrit')")
    await pg.wait_for_function("ISS.some(h=>h.r.toString()==='prêt')", timeout=30000)
    await pg.evaluate("()=>{const h=ISS.find(h=>h.r.toString()==='prêt');applyFix(h,'près')}")
    await pg.wait_for_timeout(1500)
    verifie('corrigé : plus souligné dans le texte', await pg.evaluate("!ISS.some(h=>h.i.p===0)"), await pg.evaluate("ISS.filter(h=>h.i.p===0).map(h=>h.i.msg)"))
    liste = await relecture()
    verifie('corrigé : plus dans la liste de Relecture', liste == ['1:A', '1:coeur', '2:est', '4:face face'], liste)
    await pg.evaluate("()=>{const s=curS();RELIRE.remplace(s,2,3,6,'es')}")
    await pg.evaluate("go('projet')")
    liste = await relecture()
    verifie('corrigé depuis « Relire tout le livre » : disparaît aussi', liste == ['1:A', '1:coeur', '4:face face'], liste)
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:3] or '')

lance(principal)
