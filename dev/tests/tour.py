import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);errs=[]
        for name,vp,mobile in (('d',{'width':1440,'height':900},False),('m',{'width':390,'height':844},True)):
            ctx=await b.new_context(viewport=vp,is_mobile=mobile,has_touch=mobile,device_scale_factor=2 if mobile else 1);pg=await ctx.new_page();pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8765/?t=tour'+name);await pg.wait_for_timeout(500);await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r&&r.unregister())");await pg.reload();await pg.wait_for_timeout(600)
            await pg.click('#wdemo');await pg.wait_for_timeout(1800)
            print(name,'tour shown:',await pg.evaluate("!!$('.tour')"))
            for i in range(8):
                await pg.screenshot(path=f'/home/claude/atelier/shots/tour-{name}{i}.png')
                await pg.click('.tbox [data-k=n]');await pg.wait_for_timeout(450)
            print(name,'tour ended:',await pg.evaluate("!$('.tour')"),await pg.evaluate("kvGet('tourDone')"))
            await pg.reload();await pg.wait_for_timeout(2000);print(name,'not shown again:',await pg.evaluate("!$('.tour')"))
        print('ERR',errs or 'none');await b.close()
asyncio.run(main())
