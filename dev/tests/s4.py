"""Notes de bas de page, typographie annulable, remplacement, marge, voix des personnages, exports."""
import zipfile
from commun import *


async def principal(p, b):
    # écran large : la marge ne s'affiche que s'il reste 230 px à droite de la page
    ctx = await b.new_context(viewport={'width': 1920, 'height': 1000}, accept_downloads=True)
    pg = await ctx.new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(600)
    await sans_sw(pg)
    await pg.reload()
    await pg.wait_for_timeout(800)
    await ouvre_demo(pg, 'manuscrit')
    await pg.wait_for_timeout(700)

    # note de bas de page
    await pg.evaluate("""(()=>{const t=$('#ed p').firstChild;const r=document.createRange();r.setStart(t,20);
      r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)})()""")
    await pg.click('#plusB')
    await pg.click('.menu button:has-text("Note de bas de page")')
    await pg.wait_for_timeout(300)
    await pg.fill('#pv', 'Le gymnase a été construit en 1972.')
    await pg.click('#ok')
    await pg.wait_for_timeout(800)
    verifie('appel de note inséré', await pg.evaluate("$$('#ed sup.fn').length") == 1)
    verifie('texte de la note enregistré', 'construit en 1972' in await pg.evaluate("JSON.stringify(curS().fns)"))

    # correction typographique puis annulation (le livre d'exemple est désormais sans défaut : on en tape un)
    await pg.click('#ed p')
    await pg.keyboard.press('Control+End')
    await pg.evaluate("document.execCommand('insertText',false,\" Elle l'avait dit.\")")
    await pg.wait_for_timeout(300)
    verifie('apostrophe droite tapée', await pg.evaluate("$('#ed').textContent.includes(\"l'avait dit\")"))
    await pg.evaluate("fixTypoScene()")
    await pg.wait_for_timeout(500)
    verifie('typographie corrigée', await pg.evaluate("$('#ed').textContent.includes('l’avait')"))
    await pg.evaluate("$('#ed').focus();document.execCommand('undo')")
    await pg.wait_for_timeout(300)
    verifie('correction annulable', await pg.evaluate("$('#ed').textContent.includes(\"l'avait\")"))

    # rechercher / remplacer un mot coupé par de l'italique
    await pg.evaluate("""(()=>{const s=curS();s.html=s.html.replace('désinfectant','dés<i>infec</i>tant');
      s._c=null;renderEditor(true)})()""")
    await pg.wait_for_timeout(300)
    await pg.keyboard.press('Control+h')
    await pg.wait_for_timeout(200)
    await pg.fill('#fq', 'désinfectant')
    await pg.fill('#fr', 'javel')
    await pg.wait_for_timeout(200)
    trouve = await pg.inner_text('#fres .small')
    verifie('mot trouvé à travers l’italique', trouve.startswith('1 résultat'), trouve)
    await pg.click('#fall')
    await pg.wait_for_timeout(600)
    await pg.keyboard.press('Escape')
    verifie('mot remplacé', await pg.evaluate("$('#ed').textContent.includes('javel')"))

    # remarques dans la marge
    await pg.evaluate("P.settings.hl='all';runHL()")
    await pg.wait_for_timeout(3500)
    await pg.evaluate("UI.insp=false;$('#ms').classList.add('noi');renderMargin()")
    await pg.wait_for_timeout(500)
    n = await pg.evaluate("$$('#marg .mw').length")
    verifie('remarques dans la marge', n > 0, n)
    await pg.screenshot(path=sortie('n-margin.png'))

    # voix des personnages
    await pg.click('.nav [data-v=analyse]:visible')
    await pg.wait_for_timeout(1500)
    await pg.click('#anav [data-t=voix]')
    await pg.wait_for_timeout(600)
    verifie('voix des personnages', 'répliques ont pu être attribuées' in await pg.inner_text('#abody'))
    await pg.screenshot(path=sortie('n-voix.png'))

    # exports : la note doit s'y retrouver
    await pg.click('.nav [data-v=export]:visible')
    await pg.wait_for_timeout(500)
    for k in ['docx', 'epub', 'md']:
        async with pg.expect_download() as d:
            await pg.click(f'[data-x={k}]')
        f = sortie(f'notes.{k}')
        await (await d.value).save_as(f)
        if k == 'md':
            texte = open(f, encoding='utf8').read()
        else:
            with zipfile.ZipFile(f) as z:
                texte = ''.join(z.read(x).decode('utf8', 'ignore') for x in z.namelist() if x.endswith(('xml', 'html')))
        verifie(f'note présente dans l’export {k}', 'construit en 1972' in texte)
    async with ctx.expect_page() as np:
        await pg.click('[data-x=pdf]')
    w = await np.value
    await w.wait_for_timeout(6000)
    n = await w.evaluate("document.querySelectorAll('.pagedjs_page').length")
    verifie('PDF mis en pages', n >= 5, f'{n} pages')
    toc = await w.evaluate("[...document.querySelectorAll('.toc li a')].map(a=>getComputedStyle(a,'::after').content)")
    verifie('numéros de page au sommaire', toc and all('target-counter' in x for x in toc), len(toc))
    await w.screenshot(path=sortie('n-paged.png'))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:5] or '')

lance(principal)
