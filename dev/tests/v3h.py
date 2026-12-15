import asyncio
from playwright.async_api import async_playwright
URL="http://localhost:8765/?t=3"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERROR '+str(e)))
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_FAILED' not in m.text else None)
        await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
        await pg.goto(URL); await pg.wait_for_timeout(500); await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r&&r.unregister())"); await pg.reload(); await pg.wait_for_timeout(800); await pg.evaluate("kvSet('tourDone',1)");await pg.click('#wdemo'); await pg.wait_for_timeout(900)
        await pg.click('.nav [data-v=manuscrit]'); await pg.wait_for_timeout(700)
        # frappe
        await pg.click('#ed p:last-child'); await pg.keyboard.press('End'); await pg.keyboard.press('Enter')
        await pg.keyboard.type('- Sa va ? Il a manger trop vite... "Bon" dit-il.')
        await pg.wait_for_timeout(1200)
        print('typed:',await pg.evaluate("$('#ed').lastElementChild.textContent"))
        # relecture guidée
        await pg.click('#itabs [data-t=review]'); await pg.wait_for_timeout(300)
        await pg.click('#rvGo'); await pg.wait_for_timeout(500)
        print('review1:',await pg.inner_text('#revbar .msg b'), await pg.inner_text('#revbar .cnt'))
        await pg.click('#rvN'); await pg.wait_for_timeout(300); print('review2:',await pg.inner_text('#revbar .msg b'))
        await pg.click('#rvI'); await pg.wait_for_timeout(500); print('after ignore:',await pg.inner_text('#revbar .cnt'), 'ign=',await pg.evaluate("curS().ign.length"))
        await pg.screenshot(path='shots/r-review.png')
        await pg.click('#rvX')
        # lecture voix haute
        await pg.click('#ed p'); await pg.evaluate("readAloud()"); await pg.wait_for_timeout(600)
        print('readbar:', await pg.evaluate("!!$('#readbar')"), 'hl-read:',await pg.evaluate("CSS.highlights.has('hl-read')"))
        await pg.screenshot(path='shots/r-read.png'); await pg.evaluate("stopRead()")
        # commentaire
        await pg.evaluate("""(()=>{const p=$('#ed').children[1];const t=p.firstChild;const r=document.createRange();r.setStart(t,5);r.setEnd(t,20);const s=getSelection();s.removeAllRanges();s.addRange(r)})()""")
        await pg.click('#cmB'); await pg.wait_for_timeout(300); await pg.keyboard.type('Vérifier ce passage'); await pg.wait_for_timeout(900)
        print('comments:',await pg.evaluate("curS().comments.map(c=>c.text+'|'+c.q).join(' ; ')"), 'spans:',await pg.evaluate("$$('#ed span.cm').length"))
        await pg.screenshot(path='shots/r-comment.png')
        # image
        await pg.click('#ed p:nth-child(2)')
        await pg.click('#imgB'); await pg.wait_for_timeout(300)
        async with pg.expect_file_chooser() as fc: await pg.click('#dz')
        await (await fc.value).set_files('/tmp/test-img.jpg'); await pg.wait_for_timeout(1500)
        print('figs:',await pg.evaluate("$$('#ed figure.fig img').map(i=>i.naturalWidth).join(',')"), 'assets',await pg.evaluate("ASSETS.size"))
        await pg.evaluate("(async()=>{const a=[...ASSETS.values()][0];a.caption='Le gymnase';await assetPut(a)})()")
        await pg.wait_for_timeout(1200); await pg.screenshot(path='shots/r-img.png')
        print('saved html has fig:', await pg.evaluate("curS().html.includes('figure')"), 'no dataurl:', await pg.evaluate("!curS().html.includes('data:image')"))
        # exports
        await pg.click('.nav [data-v=export]'); await pg.wait_for_timeout(400)
        for k in ['docx','ms','epub','md','html','bible','syn','json']:
            async with pg.expect_download() as d: await pg.click(f'[data-x={k}]')
            dl=await d.value; await dl.save_as('/home/claude/atelier/out_'+k+'_'+dl.suggested_filename.split('.')[-1]); 
        await pg.evaluate("window.print=()=>{}"); await pg.click('[data-x=pdf]'); await pg.wait_for_timeout(500)
        await pg.pdf(path='/home/claude/atelier/out_print.pdf',prefer_css_page_size=True)
        # perso champs
        await pg.click('.nav [data-v=personnages]'); await pg.wait_for_timeout(400); await pg.click('.ccard'); await pg.wait_for_timeout(400); await pg.screenshot(path='shots/r-char.png')
        # réglages : changer genre -> fantasy
        await pg.click('.nav [data-v=reglages]'); await pg.wait_for_timeout(500)
        await pg.select_option('#gen','fantasy'); await pg.wait_for_timeout(300); await pg.click('#ok'); await pg.wait_for_timeout(500)
        print('genre:',await pg.evaluate("P.genreKey+' / '+P.structure+' / '+P.tracks.map(t=>t.l).join(',')+' / fields '+P.cfields.length"))
        await pg.click('[data-mod=relations]'); await pg.wait_for_timeout(300)
        print('nav has relations:',await pg.evaluate("!!$('.nav [data-v=relations]')"))
        await pg.click('.nav [data-v=structure]'); await pg.wait_for_timeout(600); await pg.screenshot(path='shots/r-structure-fantasy.png')
        # palette
        await pg.keyboard.press('Control+k'); await pg.keyboard.type('gymnase'); await pg.wait_for_timeout(300)
        print('pal:',(await pg.inner_text('.pal .res'))[:160].replace('\n',' | ')); await pg.keyboard.press('Escape')
        # glossaire infobulle
        await pg.click('.nav [data-v=analyse]'); await pg.wait_for_timeout(1000)
        await pg.hover('[data-g=mattr]'); await pg.wait_for_timeout(200); print('gloss:',(await pg.inner_text('#tip'))[:80])
        await pg.screenshot(path='shots/r-gloss.png')
        # mini nav + narrow
        await pg.set_viewport_size({'width':1024,'height':760}); await pg.click('.nav [data-v=manuscrit]'); await pg.wait_for_timeout(500); await pg.screenshot(path='shots/r-1024.png')
        print('fonts loaded:',await pg.evaluate("[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family+' '+f.weight).join(', ')"));print('ERRORS:',errs or 'none')
        await b.close()
asyncio.run(main())
