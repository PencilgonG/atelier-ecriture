import asyncio, json, time
from playwright.async_api import async_playwright
STORE={}; REV=[0]
async def handler(route):
    req=route.request; url=req.url
    if req.method=='OPTIONS':
        return await route.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST'})
    H={'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'dropbox-api-result'}
    if 'oauth2/token' in url:
        return await route.fulfill(status=200,headers=H,content_type='application/json',body=json.dumps({'access_token':'acc','refresh_token':'ref','expires_in':14400}))
    if 'get_current_account' in url:
        return await route.fulfill(status=200,headers=H,content_type='application/json',body=json.dumps({'name':{'display_name':'Sœur Test'}}))
    if 'files/download' in url:
        arg=json.loads(req.headers['dropbox-api-arg']);p=arg['path']
        if p not in STORE: return await route.fulfill(status=409,headers=H,content_type='application/json',body=json.dumps({'error_summary':'path/not_found/'}))
        d,rev=STORE[p];h=dict(H);h['dropbox-api-result']=json.dumps({'rev':rev,'name':p})
        return await route.fulfill(status=200,headers=h,body=d)
    if 'files/upload' in url:
        arg=json.loads(req.headers['dropbox-api-arg']);p=arg['path'];mode=arg['mode']
        if isinstance(mode,dict):
            if mode['.tag']=='add' and p in STORE: return await route.fulfill(status=409,headers=H,content_type='application/json',body='{"error_summary":"path/conflict/"}')
            if mode['.tag']=='update' and (p not in STORE or STORE[p][1]!=mode['update']): return await route.fulfill(status=409,headers=H,content_type='application/json',body='{"error_summary":"path/conflict/"}')
        REV[0]+=1;rev='r%d'%REV[0];STORE[p]=(req.post_data_buffer,rev)
        return await route.fulfill(status=200,headers=H,content_type='application/json',body=json.dumps({'rev':rev}))
    return await route.fulfill(status=404,headers=H,body='')
async def device(b,name,errs):
    ctx=await b.new_context(viewport={'width':1400,'height':900});await ctx.route('https://*.dropbox*.com/**',handler);await ctx.route('https://www.dropbox.com/**',handler)
    pg=await ctx.new_page();pg.on('pageerror',lambda e:errs.append(name+': '+str(e)))
    await pg.goto('http://localhost:8765/?t='+name);await pg.wait_for_timeout(500)
    await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r&&r.unregister())");return pg
async def edit(pg,idx,text):
    await pg.evaluate(f"""(async()=>{{const s=allScenes()[{idx}].s;s.html=s.html.replace('</p>',' {text}</p>');s._c=null;touch();await saveNow()}})()""")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);errs=[]
        A=await device(b,'A',errs)
        # OAuth redirect flow on A
        await A.evaluate("localStorage.setItem('dbx-pkce',JSON.stringify({v:'verif',s:'ST',key:'kk',view:'projet'}))")
        await A.goto('http://localhost:8765/?code=abc&state=ST');await A.wait_for_timeout(1500)
        print('A url clean:',A.url,'| cfg:',await A.evaluate("SYNC.cfg().then(c=>c&&c.account)"))
        await A.click('#wdemo');await A.wait_for_timeout(4000)
        print('A store after first sync:',sorted(STORE.keys()))
        B=await device(b,'B',errs)
        await B.evaluate("kvSet('dbx',{key:'kk',refresh:'ref',access:'acc',exp:Date.now()+3e6})");await B.reload();await B.wait_for_timeout(1200)
        btns=await B.inner_text('.welcome');print('B welcome has dropbox btn:','Récupérer depuis Dropbox' in btns)
        await B.click('text=Récupérer depuis Dropbox');await B.wait_for_timeout(800);await B.click('[data-rb]');await B.wait_for_timeout(2500)
        print('B opened:',await B.evaluate("P&&P.title"),await B.evaluate("totalWords()"))
        # disjoint edits
        await edit(A,0,'AAA-edit');await edit(B,1,'BBB-edit')
        await A.evaluate("SYNC.run()");await A.wait_for_timeout(1500);await B.evaluate("SYNC.run()");await B.wait_for_timeout(1500);await A.evaluate("SYNC.run()");await A.wait_for_timeout(1500)
        for n,pg in (('A',A),('B',B)):print(n,'has both:',await pg.evaluate("[allScenes()[0].s.html.includes('AAA-edit'),allScenes()[1].s.html.includes('BBB-edit')]"))
        # conflicting edits on same scene
        await edit(A,2,'CONF-A');await A.wait_for_timeout(50);await edit(B,2,'CONF-B')
        await A.evaluate("SYNC.run()");await A.wait_for_timeout(1500);await B.evaluate("SYNC.run()");await B.wait_for_timeout(1500);await A.evaluate("SYNC.run()");await A.wait_for_timeout(1500)
        for n,pg in (('A',A),('B',B)):print(n,'conflict:',await pg.evaluate("(()=>{const s=allScenes()[2].s;return [s.html.includes('CONF-B'),s.html.includes('CONF-A'),s.snapshots[0]&&s.snapshots[0].label,s.snapshots[0]&&s.snapshots[0].html.includes('CONF-A')]})()"))
        # deletion propagation: delete scene 3 on B
        await B.evaluate("(async()=>{const c=P.chapters.find(c=>c.scenes.some(s=>s.id===allScenes()[3].s.id));c.scenes.splice(c.scenes.findIndex(s=>s.id===allScenes()[3].s.id),1);touch();await saveNow()})()")
        await B.evaluate("SYNC.run()");await B.wait_for_timeout(1500);await A.evaluate("SYNC.run()");await A.wait_for_timeout(1500)
        print('scene counts A/B:',await A.evaluate("allScenes().length"),await B.evaluate("allScenes().length"))
        print('status:',await A.evaluate("SYNC.status()"),'| syncst visible:',await A.evaluate("!$('#syncst').hidden"))
        await A.click('.nav [data-v=reglages]');await A.wait_for_timeout(800);await A.screenshot(path='/home/claude/atelier/shots/n-sync.png');print('card:',(await A.inner_text('#syncCard'))[:120].replace('\n',' | '))
        print('ERR',errs or 'none');await b.close()
asyncio.run(main())
