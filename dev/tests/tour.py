"""Visite guidée : affichée une seule fois, sur ordinateur et sur mobile."""
from commun import *


async def principal(p, b):
    erreurs = []
    for nom, vp, mobile in (('ordinateur', {'width': 1440, 'height': 900}, False),
                            ('mobile', {'width': 390, 'height': 844}, True)):
        ctx = await b.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1)
        pg = await ctx.new_page()
        ecoute(pg, erreurs)
        await pg.goto(URL)
        await pg.wait_for_timeout(500)
        await sans_sw(pg)
        await pg.reload()
        await pg.wait_for_timeout(600)
        await pg.click('#wdemo')
        await pg.wait_for_timeout(1800)
        verifie(f'{nom} : visite affichée', await pg.evaluate("!!$('.tour')"))
        # les étapes dont l'élément est masqué (recherche clavier sur mobile) sont sautées par l'app
        n = 0
        while n < 12 and await pg.evaluate("!!$('.tour')"):
            await pg.screenshot(path=sortie(f'tour-{nom}{n}.png'))
            await pg.click('.tbox [data-k=n]')
            await pg.wait_for_timeout(450)
            n += 1
        total = await pg.evaluate("TOUR.length")
        verifie(f'{nom} : visite terminée', total - 1 <= n <= total, f'{n} étapes sur {total}')
        verifie(f'{nom} : fin mémorisée', await pg.evaluate("kvGet('tourDone')") == 1)
        await pg.reload()
        await pg.wait_for_timeout(2000)
        verifie(f'{nom} : pas réaffichée', await pg.evaluate("!$('.tour')"))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:5] or '')

lance(principal)
