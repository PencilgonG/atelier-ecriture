import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);ctx=await b.new_context();pg=await ctx.new_page()
        await pg.goto('http://localhost:8765/');await pg.wait_for_timeout(3000)
        await pg.evaluate("fetch('data/synonymes.json').then(r=>r.ok)");await pg.wait_for_timeout(1500)
        await ctx.set_offline(True);await pg.reload();await pg.wait_for_timeout(1500)
        print('offline ok:',await pg.evaluate("!!document.querySelector('.welcome,#app .nav')"),await pg.evaluate("caches.keys()"),await pg.evaluate("fetch('data/synonymes.json').then(r=>r.ok,()=>false)"))
        await b.close()
asyncio.run(main())
