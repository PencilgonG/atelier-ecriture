import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':1600,'height':950},accept_downloads=True)
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERROR '+str(e)))
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto("http://localhost:8765/?t=9"); await pg.wait_for_timeout(600)
        await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r&&r.unregister())"); await pg.reload(); await pg.wait_for_timeout(800)
        await pg.click('#wdemo'); await pg.wait_for_timeout(1000)
        await pg.click('.nav [data-v=manuscrit]'); await pg.wait_for_timeout(1500)
        # synonymes via clic droit sur "gomme"
        pos=await pg.evaluate("""(()=>{const t=$('#ed p').firstChild;const i=t.data.indexOf('gomme');const r=document.createRange();r.setStart(t,i+1);r.setEnd(t,i+2);const b=r.getBoundingClientRect();return[b.left,b.top+b.height/2]})()""")
        await pg.mouse.click(pos[0],pos[1],button='right'); await pg.wait_for_timeout(2500)
        print('syn menu:',(await pg.inner_text('.menu'))[:160].replace('\n',' | ') if await pg.query_selector('.menu') else 'NONE')
        await pg.keyboard.press('Escape'); await pg.mouse.click(10,10)
        # footnote
        await pg.evaluate("""(()=>{const t=$('#ed p').firstChild;const r=document.createRange();r.setStart(t,20);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)})()""")
        await pg.click('#fnB'); await pg.wait_for_timeout(300); await pg.fill('#pv','Le gymnase a été construit en 1972.'); await pg.click('#ok'); await pg.wait_for_timeout(800)
        print('fn:',await pg.evaluate("$$('#ed sup.fn').length"), await pg.evaluate("JSON.stringify(curS().fns)"))
        # typo undo
        await pg.click('#ed p'); await pg.evaluate("fixTypoScene()"); await pg.wait_for_timeout(500)
        a=await pg.evaluate("$('#ed').textContent.includes('l’avait')"); await pg.evaluate("$('#ed').focus();document.execCommand('undo')"); await pg.wait_for_timeout(300)
        print('typo fixed:',a,'undone:',await pg.evaluate("$('#ed').textContent.includes(\"l'avait\")"))
        # replace across italics
        await pg.evaluate("""(()=>{const s=curS();s.html=s.html.replace('désinfectant','dés<i>infec</i>tant');s._c=null;renderEditor(true)})()"""); await pg.wait_for_timeout(300)
        await pg.keyboard.press('Control+h'); await pg.wait_for_timeout(200); await pg.fill('#fq','désinfectant'); await pg.fill('#fr','javel'); await pg.wait_for_timeout(200)
        print('found across italics:',await pg.inner_text('#fres .small')); await pg.click('#fall'); await pg.wait_for_timeout(600); await pg.keyboard.press('Escape')
        print('replaced:',await pg.evaluate("$('#ed').textContent.includes('javel')"))
        # margin
        await pg.evaluate("P.settings.hl='all';runHL()"); await pg.wait_for_timeout(3500)
        await pg.evaluate("UI.insp=false;$('#ms').classList.add('noi');renderMargin()"); await pg.wait_for_timeout(500)
        print('margin items:',await pg.evaluate("$$('#marg .mw').length")); await pg.screenshot(path='shots/n-margin.png')
        # voix
        await pg.click('.nav [data-v=analyse]'); await pg.wait_for_timeout(1500); await pg.click('#anav [data-t=voix]'); await pg.wait_for_timeout(600)
        print('voix:',(await pg.inner_text('#abody'))[:300].replace('\n',' | ')); await pg.screenshot(path='shots/n-voix.png')
        # exports
        await pg.click('.nav [data-v=export]'); await pg.wait_for_timeout(500)
        for k in ['docx','epub','md']:
            async with pg.expect_download() as d: await pg.click(f'[data-x={k}]')
            dl=await d.value; await dl.save_as(f'/home/claude/atelier/out2_{k}')
        async with ctx.expect_page() as np: await pg.click('[data-x=pdf]')
        w=await np.value; await w.wait_for_timeout(6000)
        print('paged pages:',await w.evaluate("document.querySelectorAll('.pagedjs_page').length"),'toc:',await w.evaluate("[...document.querySelectorAll('.toc li a')].map(a=>getComputedStyle(a,'::after').content).slice(0,3).join(',')"))
        await w.screenshot(path='shots/n-paged.png',full_page=False)
        print('ERRORS:',[e for e in errs if 'favicon' not in e][:5] or 'none')
        await b.close()
asyncio.run(main())
