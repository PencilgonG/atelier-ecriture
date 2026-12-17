"""Dupliquer un livre, ou ouvrir une sauvegarde comme copie : l'original et la copie gardent chacun tout leur texte."""
from commun import *


async def principal(p, b):
    pg = await (await b.new_context(viewport={'width': 1440, 'height': 900})).new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg, 'reglages')
    LIT = "async id=>{const p=await projGet(id);return{manque:p._missing,mots:p.chapters.flatMap(c=>c.scenes).reduce((a,s)=>a+sceneWords(s),0),ids:p.chapters.flatMap(c=>c.scenes.map(s=>s.id)),suite:p.meta.lastScene||''}}"
    o = await pg.evaluate('P.id')
    avant = await pg.evaluate(LIT, o)
    await pg.click(f'[data-dup="{o}"]')
    await pg.wait_for_function("projAll().then(l=>l.length===2)", timeout=10000)
    await pg.wait_for_timeout(500)
    c = await pg.evaluate("o=>projAll().then(l=>l.find(p=>p.id!==o).id)", o)
    a, k = await pg.evaluate(LIT, o), await pg.evaluate(LIT, c)
    verifie('original intact après la copie', a['manque'] == 0 and a['mots'] == avant['mots'], (avant['mots'], a['mots'], a['manque']))
    verifie('copie complète', k['manque'] == 0 and k['mots'] == avant['mots'], (k['mots'], k['manque']))
    verifie('aucune scène partagée', not set(a['ids']) & set(k['ids']))
    verifie('la copie reprend à la même scène, la sienne', not k['suite'] or k['suite'] in k['ids'], k['suite'])
    await pg.evaluate('async c=>{await projDel(c)}', c)
    a = await pg.evaluate(LIT, o)
    verifie('supprimer la copie ne touche pas l’original', a['manque'] == 0 and a['mots'] == avant['mots'], a['mots'])
    r = await pg.evaluate("async()=>{const t=await backupJSON(),vieux=ask;window._n=0;const f=new File([t],'s.json');const pr=importBackup(f);await new Promise(r=>setTimeout(r,500));const b=[...document.querySelectorAll('.ov button')].find(x=>!/Remplacer/.test(x.textContent));b.click();const q=await pr;return q.id}")
    a, k = await pg.evaluate(LIT, o), await pg.evaluate(LIT, r)
    verifie('sauvegarde ouverte comme copie : les deux livres complets', r != o and a['manque'] == 0 and k['manque'] == 0 and a['mots'] == k['mots'] == avant['mots'], (a, k))
    await pg.reload()
    await pg.wait_for_timeout(1500)
    verifie('après rechargement : aucune scène incomplète', 'incomplètes' not in await pg.inner_text('body'))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:3] or '')

lance(principal)
