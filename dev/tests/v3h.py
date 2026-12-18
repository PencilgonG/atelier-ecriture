"""Parcours général : frappe, relecture guidée, lecture à voix haute, commentaire, image, exports, réglages."""
from commun import *


async def principal(p, b):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    pg = await ctx.new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(500)
    await sans_sw(pg)
    await pg.reload()
    await pg.wait_for_timeout(800)
    await ouvre_demo(pg, 'manuscrit')

    # frappe : tiret, guillemets et points de suspension typographiques
    await pg.click('#ed p:last-child')
    await pg.keyboard.press('End')
    await pg.keyboard.press('Enter')
    await pg.keyboard.type('- Sa va ? Il a manger trop vite... "Bon" dit-il.')
    await pg.wait_for_timeout(1200)
    tape = await pg.evaluate("$('#ed').lastElementChild.textContent")
    verifie('typographie à la frappe', tape.startswith('—') and '…' in tape and '«' in tape and '"' not in tape, tape)

    # relecture guidée
    await pg.click('#tgI')                    # la fiche de scène est repliée en mode Écrire
    await pg.click('#itabs [data-t=review]')
    await pg.click('#rqOut summary')          # les mesures et outils de la scène sont repliés sous les remarques
    await pg.wait_for_timeout(300)
    await pg.click('#rvGo')
    await pg.wait_for_timeout(500)
    m1 = await pg.inner_text('#revbar .msg b')
    total = int((await pg.inner_text('#revbar .cnt')).split('/')[1])
    verifie('relecture guidée ouverte', total > 1, f'{total} remarques')
    await pg.click('#rvN')
    await pg.wait_for_timeout(300)
    verifie('remarque suivante', await pg.inner_text('#revbar .msg b') != m1)
    await pg.click('#rvI')
    await pg.wait_for_timeout(500)
    reste = int((await pg.inner_text('#revbar .cnt')).split('/')[1])
    verifie('remarque ignorée', reste < total and await pg.evaluate("curS().ign.length") == 1, f'{reste} restantes')
    await pg.screenshot(path=sortie('r-review.png'))
    await pg.click('#rvX')

    # lecture à voix haute
    await pg.click('#ed p')
    await pg.evaluate("readAloud()")
    await pg.wait_for_timeout(600)
    verifie('lecture à voix haute', await pg.evaluate("!!$('#readbar')&&CSS.highlights.has('hl-read')"))
    await pg.evaluate("stopRead()")

    # commentaire
    await pg.evaluate("""(()=>{const t=$('#ed').children[1].firstChild;const r=document.createRange();
      r.setStart(t,5);r.setEnd(t,20);const s=getSelection();s.removeAllRanges();s.addRange(r)})()""")
    await pg.click('#cmB')
    await pg.wait_for_timeout(300)
    await pg.keyboard.type('Vérifier ce passage')
    await pg.wait_for_timeout(900)
    verifie('commentaire ajouté', await pg.evaluate("curS().comments.some(c=>c.text==='Vérifier ce passage')"))
    await pg.screenshot(path=sortie('r-comment.png'))

    # image
    await pg.click('#ed p:nth-child(2)')
    await pg.click('#plusB')
    await pg.click('.menu button:has-text("Insérer une image")')
    await pg.wait_for_timeout(300)
    async with pg.expect_file_chooser() as fc:
        await pg.click('#dz')
    await (await fc.value).set_files(IMAGE)
    await pg.wait_for_timeout(1500)
    verifie('image insérée', await pg.evaluate("$$('#ed figure.fig img').some(i=>i.naturalWidth>0)&&ASSETS.size===1"))
    await pg.evaluate("(async()=>{const a=[...ASSETS.values()][0];a.caption='Le gymnase';await assetPut(a)})()")
    await pg.wait_for_timeout(1200)
    verifie('image enregistrée à part du texte',
            await pg.evaluate("curS().html.includes('figure')&&!curS().html.includes('data:image')"))
    await pg.screenshot(path=sortie('r-img.png'))

    # exports (depuis le manuscrit, le menu est un rail : la famille « Suivre et publier » ouvre la liste de ses pages)
    await pg.click('#navr [data-grp="Suivre et publier"]')
    await pg.click('.menu button:has-text("Export et import")')
    await pg.wait_for_timeout(400)
    for k in ['docx', 'ms', 'epub', 'md', 'html', 'bible', 'syn', 'json']:
        async with pg.expect_download() as d:
            await pg.click(f'[data-x={k}]')
        dl = await d.value
        f = sortie(f"export_{k}.{dl.suggested_filename.split('.')[-1]}")
        await dl.save_as(f)
        verifie(f'export {k}', os.path.getsize(f) > 500, f'{os.path.getsize(f)} octets')

    # fiche personnage
    await pg.click('.nav [data-v=personnages]:visible')
    await pg.wait_for_timeout(400)
    await pg.click('.ccard')
    await pg.wait_for_timeout(400)
    await pg.screenshot(path=sortie('r-char.png'))

    # réglages : changement de genre, espace masqué
    await pg.click('.nav [data-v=reglages]:visible')
    await pg.wait_for_timeout(500)
    await pg.select_option('#gen', 'fantasy')
    await pg.wait_for_timeout(300)
    await pg.click('#ok')
    await pg.wait_for_timeout(500)
    verifie('genre changé', await pg.evaluate("P.genreKey") == 'fantasy')
    await pg.click('[data-mod=relations]')
    await pg.wait_for_timeout(300)
    verifie('espace « relations » masqué', not await pg.evaluate("!!$('#navl [data-v=relations]')"))
    await pg.click('.nav [data-v=structure]:visible')
    await pg.wait_for_timeout(600)
    await pg.screenshot(path=sortie('r-structure-fantasy.png'))

    # recherche générale
    await pg.keyboard.press('Control+k')
    await pg.keyboard.type('gymnase')
    await pg.wait_for_timeout(300)
    verifie('recherche Ctrl K', 'Gymnase Coubertin' in await pg.inner_text('.pal .res'))
    await pg.keyboard.press('Escape')

    # glossaire en infobulle
    await pg.click('.nav [data-v=analyse]:visible')
    await pg.wait_for_timeout(1000)
    await pg.hover('[data-g=mattr]')
    await pg.wait_for_timeout(200)
    verifie('infobulle du glossaire', 'Richesse lexicale' in await pg.inner_text('#tip'))

    # fenêtre étroite et polices
    await pg.set_viewport_size({'width': 1024, 'height': 760})
    await pg.click('.nav [data-v=manuscrit]:visible')
    await pg.wait_for_timeout(500)
    await pg.screenshot(path=sortie('r-1024.png'))
    polices = await pg.evaluate("[...new Set([...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family))]")
    verifie('polices chargées', any('Literata' in x for x in polices) and any('DM Sans' in x for x in polices), polices)
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:5] or '')

lance(principal)
