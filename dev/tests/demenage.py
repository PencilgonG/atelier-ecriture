"""Déménagement du site : les livres passent d'une adresse à l'autre (deux adresses locales), images comprises, sans rien écraser."""
import functools, http.server, threading
from commun import *

# deux adresses distinctes pour le navigateur : localhost (ancien site) et 127.0.0.1 sur un autre port (nouveau site)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(type('D', (http.server.SimpleHTTPRequestHandler,), {'log_message': lambda *a: None}), directory=str(RACINE)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
NOUVEAU = f'http://127.0.0.1:{srv.server_port}/'
ESSAI = "window.__demenagementEssai=%s"
LIVRES = "async()=>{const o=[];for(const m of await projAll()){const p=await projGet(m.id);o.push({id:p.id,titre:p.title,manque:p._missing,mots:DEM.motsDe(p),images:(await assetsOf(p.id)).length,couv:!!(await assetsOf(p.id)).find(a=>a.id===p.meta.cover)})}return o.sort((a,b)=>a.titre.localeCompare(b.titre))}"
IMAGE_JS = "async()=>{const c=document.createElement('canvas');c.width=300;c.height=400;c.getContext('2d').fillRect(20,20,200,300);const b=await new Promise(r=>c.toBlob(r,'image/png'));const a=await addAsset(new File([b],'couv.png',{type:'image/png'}),'couverture');P.meta.cover=a.id;await addAsset(new File([b],'carte.png',{type:'image/png'}),'carte');touch();await saveNow()}"


async def ouvre(ctx, url, cfg):
    if cfg not in getattr(ctx, '_cfg', ''):
        ctx._cfg = cfg
        await ctx.add_init_script(ESSAI % cfg)       # toutes les fenêtres du navigateur, y compris celle qu'ouvre le déménagement
    pg = await ctx.new_page()
    await pg.goto(url)
    await pg.wait_for_timeout(700)
    await sans_sw(pg)
    return pg


async def principal(p, b):
    actif = '{actif:true,nouveau:"%s",ancien:"%s"}' % (NOUVEAU, URL)
    eteint = '{actif:false,nouveau:"%s",ancien:"%s"}' % (NOUVEAU, URL)
    erreurs = []

    # 0. sans feu vert : rien ne s'affiche, et le nouveau site n'accepte rien
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True, service_workers='block')
    pg = await ouvre(ctx, URL, eteint)
    ecoute(pg, erreurs)
    await ouvre_demo(pg, 'projet')
    verifie('sans feu vert : aucun bandeau', not await pg.query_selector('#demGo'))
    verifie('réglage du vrai site : éteint, bonnes adresses', await pg.evaluate("fetch('index.html').then(r=>r.text()).then(t=>/actif:false,\\s*nouveau:'https:\\/\\/atelier-ecriture\\.pages\\.dev\\/',\\s*ancien:'https:\\/\\/pencilgong\\.github\\.io\\/atelier-ecriture\\/'/.test(t)&&t.split('atelier-ecriture.pages.dev').length===2)"))
    await ctx.close()

    # 1. ancien site : deux livres, dont un avec images
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True, service_workers='block')
    pg = await ouvre(ctx, URL, actif)
    ecoute(pg, erreurs)
    await ouvre_demo(pg, 'projet')
    await pg.evaluate(IMAGE_JS)
    await pg.evaluate("async()=>{const p=newProject('Second livre','Zoé');p.chapters[0].scenes[0].html='<p>Elle écrivit trois mots, puis quatre autres encore.</p>';migrate(p);await projPut(p)}")
    avant = await pg.evaluate(LIVRES)
    verifie('ancien site : deux livres, images comprises', len(avant) == 2 and avant[0]['images'] == 2 and avant[0]['couv'], avant)
    await pg.evaluate("renderBanner()")
    await pg.wait_for_selector('#demGo')
    await pg.screenshot(path=sortie('demenage-bandeau.png'))

    # 2. le nouveau site a déjà un livre du même identifiant, modifié : il ne doit pas être écrasé
    n0 = await ouvre(ctx, NOUVEAU, actif)
    await n0.evaluate("async l=>{const p=newProject('Déjà là','');p.id=l;p.chapters[0].scenes[0].html='<p>Un texte écrit ici, à ne surtout pas perdre.</p>';migrate(p);await projPut(p)}", avant[1]['id'])
    await n0.close()

    # 3. déménagement
    async with ctx.expect_page() as np:
        await pg.click('#demGo')
    nv = await np.value
    ecoute(nv, erreurs)
    await pg.wait_for_selector('#demOK', timeout=60000)
    await nv.wait_for_selector('#demOK', timeout=20000)
    a, c = await pg.inner_text('.modal'), await nv.inner_text('#demV')
    total = sum(x['mots'] for x in avant)
    attendu = '2 livres, ' + f'{total:,}'.replace(',', '\u202f') + ' mots'
    verifie('les deux fenêtres affichent le même compte', attendu in a.replace('\xa0', '\u202f') and attendu in c.replace('\xa0', '\u202f') and 'concorde' in a, (attendu, a[:160], c[:120]))
    await pg.screenshot(path=sortie('demenage-ancien.png'))
    await nv.screenshot(path=sortie('demenage-nouveau.png'))
    apres = await nv.evaluate(LIVRES)
    par = {x['titre']: x for x in apres}
    d = avant[0]
    verifie('livre d’exemple arrivé entier, avec ses images et sa couverture', par[d['titre']]['mots'] == d['mots'] and par[d['titre']]['images'] == 2 and par[d['titre']]['couv'] and not par[d['titre']]['manque'], par.get(d['titre']))
    verifie('livre déjà présent : intact, la version reçue est à côté', len(apres) == 3 and par['Déjà là']['mots'] == 9 and 'Second livre (déménagé)' in par and par['Second livre (déménagé)']['mots'] == avant[1]['mots'], apres)
    verifie('copie de sécurité faite avant l’import', await nv.evaluate("tx('kv','readonly',s=>s.getAllKeys()).then(k=>k.some(x=>String(x).startsWith('avant-import:')))"))
    verifie('rien d’effacé sur l’ancien site', await pg.evaluate(LIVRES) == avant)
    await nv.click('#demO')
    await nv.wait_for_selector('.welcome .mgrid', timeout=20000)          # l'app s'ouvre sur « Mes livres »
    h = [await pg.evaluate('EDITEUR.hebergeur.nom'), await nv.evaluate('EDITEUR.hebergeur.nom')]
    verifie('mentions légales : GitHub sur l’ancienne adresse, Cloudflare sur la nouvelle', h == ['GitHub, Inc.', 'Cloudflare, Inc.'], h)
    verifie('le nouveau site s’ouvre sur les livres', not await nv.query_selector('#demV') and d['titre'] in await nv.inner_text('.welcome .mgrid'))

    # 4. recommencer ne crée pas de doublon
    await pg.click('.modal [data-f]')
    async with ctx.expect_page() as np:
        await pg.click('#demGo')
    nv2 = await np.value
    await pg.wait_for_selector('#demOK', timeout=60000)
    l2 = await nv2.evaluate(LIVRES)
    verifie('second déménagement : aucun doublon', len(l2) == 3 and sum(1 for x in l2 if x['titre'] == d['titre']) == 1, [x['titre'] for x in l2])
    await nv2.close()
    await pg.click('.modal [data-f]')

    # 5. origine vérifiée : un autre site ne peut ni recevoir ni envoyer
    autre = await ctx.new_page()
    await autre.goto(NOUVEAU.replace('127.0.0.1', 'localhost'))    # troisième adresse
    await autre.wait_for_timeout(1500)
    r = await autre.evaluate("""async u=>{const w=window.open(u+'#demenager');await new Promise(r=>setTimeout(r,2500));let recu=0;addEventListener('message',()=>recu++);w.postMessage({t:'dem-livre',i:0,n:1,livre:{project:{id:'pirate',title:'Pirate',chapters:[]},assets:[]}},'*');await new Promise(r=>setTimeout(r,1500));w.close();return recu}""", NOUVEAU)
    await autre.close()
    n3 = await ouvre(ctx, NOUVEAU, actif)
    verifie('un site inconnu ne peut rien déposer', r == 0 and not any(x['titre'] == 'Pirate' for x in await n3.evaluate(LIVRES)))

    # 6. repli : sauvegarde complète, importée à la main dans un navigateur neuf
    await pg.evaluate("DEM.repli('Essai.')")
    async with pg.expect_download() as dl:
        await pg.click('#demDl')
    f = sortie('tous-mes-livres.atelier.json')
    await (await dl.value).save_as(f)
    await ctx.close()
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
    nv = await ouvre(ctx, NOUVEAU, actif)
    ecoute(nv, erreurs)
    async with nv.expect_file_chooser() as fc:
        await nv.click('#wbk')
    await (await fc.value).set_files(f)
    await nv.wait_for_function("typeof P==='object'&&!!P&&!document.querySelector('.welcome')", timeout=20000)
    l3 = await nv.evaluate(LIVRES)
    verifie('repli par fichier : tous les livres, images comprises', [(x['titre'], x['mots'], x['images']) for x in l3] == [(x['titre'], x['mots'], x['images']) for x in avant], l3)
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:3] or '')
    await ctx.close()

lance(principal)
