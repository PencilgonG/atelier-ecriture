"""iPhone simulé : navigation et menu de correction au toucher."""
from commun import *


async def principal(p, b):
    iphone = {k: v for k, v in p.devices['iPhone 14'].items() if k != 'default_browser_type'}
    pg = await (await b.new_context(**iphone)).new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(1200)
    await sans_sw(pg)
    await ouvre_demo(pg)
    await pg.screenshot(path=sortie('m2-dash.png'))
    await pg.click('#tabbar [data-tb=ecrire]')      # téléphone : onglets en bas
    await pg.wait_for_timeout(1500)
    verifie('manuscrit ouvert', await pg.is_visible('#ed'))
    await pg.screenshot(path=sortie('m2-ms.png'))

    await pg.evaluate("P.settings.hl='all';runHL()")
    await pg.wait_for_timeout(3000)
    pos = await pg.evaluate("""(()=>{const h=ISS.find(x=>x.r.getBoundingClientRect().top>150);
      const r=h.r.getClientRects()[0];return [r.left+r.width/2,r.top+r.height/2,h.i.msg]})()""")
    await pg.touchscreen.tap(pos[0], pos[1])
    await pg.wait_for_timeout(1200)
    verifie('écran tactile reconnu', await pg.evaluate("matchMedia('(pointer:coarse)').matches"))
    verifie('menu ouvert au toucher', await pg.evaluate("!!$('.menu')"), pos[2])
    await pg.screenshot(path=sortie('m2-tap.png'))
    await pg.keyboard.press('Escape')

    await pg.click('#tabbar [data-tb=construire]')
    await pg.wait_for_timeout(300)
    await pg.click('.feuille button:has-text("Structure et intrigue")')
    await pg.wait_for_timeout(1200)
    verifie('vue Structure ouverte', await pg.evaluate("VIEW") == 'structure')
    await pg.screenshot(path=sortie('m2-structure.png'))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:5] or '')

lance(principal)
