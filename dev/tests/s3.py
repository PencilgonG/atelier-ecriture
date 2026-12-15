import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        iphone=p.devices['iPhone 14']
        ctx=await b.new_context(**{k:v for k,v in iphone.items() if k!='default_browser_type'})
        pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8765/?v=2"); await pg.wait_for_timeout(1200)
        # update SW to newest
        await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r&&r.unregister())"); await pg.evaluate("caches.keys().then(k=>Promise.all(k.map(x=>caches.delete(x))))"); await pg.reload(); await pg.wait_for_timeout(1200)
        if await pg.query_selector('#wdemo'): await pg.evaluate("kvSet('tourDone',1)");await pg.click('#wdemo'); await pg.wait_for_timeout(1200)
        await pg.screenshot(path='shots/m2-dash.png')
        await pg.click('#navB'); await pg.wait_for_timeout(300); await pg.click('.nav [data-v=manuscrit]'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='shots/m2-ms.png')
        await pg.evaluate("P.settings.hl='all';runHL()"); await pg.wait_for_timeout(3000)
        pos=await pg.evaluate("""(()=>{const h=ISS.find(x=>x.r.getBoundingClientRect().top>150);const r=h.r.getClientRects()[0];return [r.left+r.width/2,r.top+r.height/2,h.i.msg]})()""")
        print(pos);await pg.touchscreen.tap(pos[0],pos[1]); await pg.wait_for_timeout(1200)
        print('menu on tap:',await pg.evaluate("!!$('.menu')"),await pg.evaluate("matchMedia('(pointer:coarse)').matches")); await pg.screenshot(path='shots/m2-tap.png')
        await pg.keyboard.press('Escape')
        await pg.click('#navB'); await pg.wait_for_timeout(300); await pg.click('.nav [data-v=structure]'); await pg.wait_for_timeout(1200); await pg.screenshot(path='shots/m2-structure.png')
        print(errs or 'ok'); await b.close()
asyncio.run(main())
