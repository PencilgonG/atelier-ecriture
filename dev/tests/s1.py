"""Correcteur Grammalecte, menu de correction, et tenue sur un gros livre (environ 222 000 mots)."""
from commun import *


async def principal(p, b):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    pg = await ctx.new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    verifie('service worker installé', await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r)"))
    await ouvre_demo(pg, 'manuscrit')

    # fautes tapées au clavier
    await pg.click('#ed p:last-child')
    await pg.keyboard.press('End')
    await pg.keyboard.press('Enter')
    await pg.keyboard.type('Les enfant sont partis. Elle se sont promener avec des chevals.')
    await pg.wait_for_timeout(4000)
    verifie('Grammalecte démarré', await pg.evaluate("GL.state") == 'ready')
    n = await pg.evaluate("['gram','spell'].map(t=>LASTR.issues.filter(i=>i.t===t).length)")
    verifie('fautes de grammaire trouvées', n[0] >= 3, n[0])
    verifie('faute d’orthographe trouvée', n[1] >= 1, n[1])
    verifie('fautes surlignées', await pg.evaluate("CSS.highlights.has('hl-gram')&&CSS.highlights.has('hl-spell')"))

    # menu de correction sur « chevals »
    pos = await pg.evaluate("""(()=>{const h=ISS.find(x=>x.i.t==='spell');const r=h.r.getClientRects()[0];
      return [r.left+r.width/2,r.top+r.height/2]})()""")
    await pg.mouse.click(pos[0], pos[1], button='right')
    await pg.wait_for_timeout(1500)
    verifie('suggestions proposées', 'Remplacer par' in await pg.inner_text('.menu'))
    await pg.screenshot(path=sortie('s-menu.png'))
    await pg.click('.menu button:nth-child(3)')
    await pg.wait_for_timeout(600)
    fin = await pg.evaluate("$('#ed').lastElementChild.textContent")
    verifie('correction appliquée', 'chevals' not in fin and 'cheval' in fin, fin)

    # relecture du livre entier
    await pg.click('.nav [data-v=analyse]:visible')
    await pg.wait_for_timeout(500)
    await pg.click('#anav [data-t=err]')
    await pg.wait_for_function("AN.gl===true", timeout=60000)
    verifie('relecture du livre terminée', 'vérifiées' in await pg.inner_text('#glp'))
    await pg.screenshot(path=sortie('s-err.png'))

    # gros livre
    await pg.evaluate("""(()=>{const base=allScenes().map(x=>x.s.html).join('');for(let c=0;c<30;c++){
      const ch={id:uid('c'),title:'Gros chapitre '+c,part:'',summary:'',scenes:[]};
      for(let k=0;k<4;k++)ch.scenes.push(Object.assign(newScene('S'+k),{html:base+base+base}));P.chapters.push(ch)}touch()})()""")
    await pg.wait_for_timeout(1500)
    mots = await pg.evaluate("totalWords()")
    verifie('gros livre chargé', mots > 200000, f'{mots} mots')
    t = await pg.evaluate("""(async()=>{const s=allScenes()[3].s;s.html+='<p>Un ajout.</p>';s._c=null;
      const t0=performance.now();await saveNow();return performance.now()-t0})()""")
    verifie('enregistrement rapide', t < 500, f'{t:.0f} ms')
    await pg.evaluate("window.avant=AN.R;0")  # pour attendre la nouvelle analyse, pas l'ancienne
    t0 = await pg.evaluate("performance.now()")
    await pg.click('.nav [data-v=analyse]:visible')
    await pg.wait_for_function("AN.R!==window.avant&&AN.gl===true", timeout=120000)
    verifie('gros livre vérifié', True, f"{(await pg.evaluate('performance.now()') - t0) / 1000:.1f} s")
    await pg.screenshot(path=sortie('s-big.png'))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:6] or '')

lance(principal)
