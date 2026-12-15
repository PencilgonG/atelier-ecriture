import asyncio
from playwright.async_api import async_playwright
URL="http://localhost:8765/"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERROR '+str(e)))
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_timeout(800)
        print('fonts:',await pg.evaluate("document.fonts.check('16px Literata')"), 'sw:',await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r)"))
        await pg.evaluate("kvSet('tourDone',1)");await pg.click('#wdemo'); await pg.wait_for_timeout(1000)
        await pg.click('.nav [data-v=manuscrit]'); await pg.wait_for_timeout(800)
        await pg.click('#ed p:last-child'); await pg.keyboard.press('End'); await pg.keyboard.press('Enter')
        await pg.keyboard.type('Les enfant sont partis. Elle se sont promener avec des chevals.')
        await pg.wait_for_timeout(4000)
        print('hl:',await pg.evaluate("[...CSS.highlights.keys()].map(k=>k+':'+CSS.highlights.get(k).size).join(' ')"), 'gl:',GLs:=await pg.evaluate("GL.state"))
        print('issues:',await pg.evaluate("LASTR.issues.filter(i=>i.t==='gram'||i.t==='spell').map(i=>i.t+':'+i.msg.slice(0,50)).join(' | ')"))
        # context menu on 'chevals'
        pos=await pg.evaluate("""(()=>{const h=ISS.find(x=>x.i.t==='spell');const r=h.r.getClientRects()[0];return [r.left+r.width/2,r.top+r.height/2]})()""")
        await pg.mouse.click(pos[0],pos[1],button='right'); await pg.wait_for_timeout(1500)
        print('menu:',(await pg.inner_text('.menu'))[:200].replace('\n',' | '))
        await pg.screenshot(path='shots/s-menu.png')
        await pg.click('.menu button:nth-child(3)'); await pg.wait_for_timeout(600)
        print('after fix:',await pg.evaluate("$('#ed').lastElementChild.textContent"))
        # relecture livre
        await pg.click('.nav [data-v=analyse]'); await pg.wait_for_timeout(500); await pg.click('#anav [data-t=err]'); await pg.wait_for_timeout(5000)
        print('glp:',await pg.inner_text('#glp')); await pg.screenshot(path='shots/s-err.png')
        # perf: big book
        await pg.evaluate("""(()=>{const base=allScenes().map(x=>x.s.html).join('');for(let c=0;c<30;c++){const ch={id:uid('c'),title:'Gros chapitre '+c,part:'',summary:'',scenes:[]};for(let k=0;k<4;k++)ch.scenes.push(Object.assign(newScene('S'+k),{html:base+base+base}));P.chapters.push(ch)}touch()})()""")
        await pg.wait_for_timeout(1500)
        print('words:',await pg.evaluate("totalWords()"))
        t=await pg.evaluate("(async()=>{const s=allScenes()[3].s;s.html+='<p>Un ajout.</p>';s._c=null;const t0=performance.now();await saveNow();return performance.now()-t0})()")
        print('save ms after 1 edit:',round(t))
        await pg.click('.nav [data-v=analyse]'); await pg.wait_for_timeout(300)
        t0=await pg.evaluate("performance.now()")
        await pg.wait_for_function("AN.gl===true",timeout=120000)
        print('book GL check s:',round((await pg.evaluate("performance.now()")-t0)/1000,1))
        await pg.screenshot(path='shots/s-big.png')
        print('ERRORS:',[e for e in errs if 'favicon' not in e][:6] or 'none')
        await b.close()
asyncio.run(main())
