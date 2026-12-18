"""Synchronisation : deux appareils et un faux Dropbox (aucune connexion réelle)."""
import json
from commun import *

STORE = {}   # chemin -> (contenu, révision)
REV = [0]


async def faux_dropbox(route):
    req = route.request
    url = req.url
    H = {'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'dropbox-api-result'}

    async def rep(statut, corps='', entetes=H):
        await route.fulfill(status=statut, headers=entetes, content_type='application/json',
                            body=corps if isinstance(corps, (str, bytes)) else json.dumps(corps))

    if req.method == 'OPTIONS':
        return await rep(200, '', {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*',
                                   'Access-Control-Allow-Methods': 'POST'})
    if 'oauth2/token' in url:
        return await rep(200, {'access_token': 'acc', 'refresh_token': 'ref', 'expires_in': 14400})
    if 'get_current_account' in url:
        return await rep(200, {'name': {'display_name': 'Sœur Test'}})
    if 'files/download' in url:
        f = json.loads(req.headers['dropbox-api-arg'])['path']
        if f not in STORE:
            return await rep(409, {'error_summary': 'path/not_found/'})
        contenu, rev = STORE[f]
        return await route.fulfill(status=200, body=contenu,
                                   headers=dict(H, **{'dropbox-api-result': json.dumps({'rev': rev, 'name': f})}))
    if 'files/upload' in url:
        arg = json.loads(req.headers['dropbox-api-arg'])
        f, mode = arg['path'], arg['mode']
        if isinstance(mode, dict):
            if mode['.tag'] == 'add' and f in STORE or \
               mode['.tag'] == 'update' and (f not in STORE or STORE[f][1] != mode['update']):
                return await rep(409, {'error_summary': 'path/conflict/'})
        REV[0] += 1
        STORE[f] = (req.post_data_buffer, f'r{REV[0]}')
        return await rep(200, {'rev': f'r{REV[0]}'})
    return await rep(404)


async def appareil(b, nom, erreurs):
    ctx = await b.new_context(viewport={'width': 1400, 'height': 900})
    await ctx.route('https://*.dropbox*.com/**', faux_dropbox)
    await ctx.route('https://www.dropbox.com/**', faux_dropbox)
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: erreurs.append(nom + ' : ' + str(e)))
    await pg.goto(URL)
    await pg.wait_for_timeout(500)
    await sans_sw(pg)
    await pg.evaluate("kvSet('tourDone',1)")
    return pg


async def modifie(pg, i, texte):
    await pg.evaluate("""async([i,t])=>{const s=allScenes()[i].s;s.html=s.html.replace('</p>',' '+t+'</p>');
      s._c=null;touch();await saveNow()}""", [i, texte])


async def synchronise(*appareils):
    for pg in appareils:
        await pg.evaluate("SYNC.run()")
        await pg.wait_for_timeout(1500)


async def principal(p, b):
    erreurs = []
    # appareil A : retour de connexion Dropbox, puis premier envoi
    A = await appareil(b, 'A', erreurs)
    await A.evaluate("localStorage.setItem('dbx-pkce',JSON.stringify({v:'verif',s:'ST',key:'kk',view:'projet'}))")
    await A.goto(URL + '?code=abc&state=ST')
    await A.wait_for_timeout(1500)
    verifie('A : connexion terminée, adresse nettoyée', 'code=' not in A.url, A.url)
    verifie('A : compte reconnu', await A.evaluate("SYNC.cfg().then(c=>c&&c.account)") == 'Sœur Test')
    await A.click('#wdemo')
    await A.wait_for_timeout(4000)
    verifie('A : livre envoyé', '/index.json' in STORE and any(f.endswith('.atelier.json') for f in STORE), sorted(STORE))

    # appareil B : récupération du livre
    B = await appareil(b, 'B', erreurs)
    await B.evaluate("kvSet('dbx',{key:'kk',refresh:'ref',access:'acc',exp:Date.now()+3e6})")
    await B.reload()
    await B.wait_for_timeout(1200)
    await B.click('text=Récupérer depuis Dropbox')
    await B.wait_for_timeout(800)
    await B.click('[data-rb]')
    await B.wait_for_timeout(2500)
    mots = [await x.evaluate("totalWords()") for x in (A, B)]
    verifie('B : livre récupéré en entier', mots[0] == mots[1] > 0, mots)

    # modifications de scènes différentes : les deux sont gardées
    await modifie(A, 0, 'AAA-edit')
    await modifie(B, 1, 'BBB-edit')
    await synchronise(A, B, A)
    for nom, pg in (('A', A), ('B', B)):
        r = await pg.evaluate("[allScenes()[0].s.html.includes('AAA-edit'),allScenes()[1].s.html.includes('BBB-edit')]")
        verifie(f'{nom} : a les deux modifications', r == [True, True], r)

    # même scène modifiée des deux côtés : la plus récente gagne, l'autre va dans l'historique
    await modifie(A, 2, 'CONF-A')
    await A.wait_for_timeout(50)
    await modifie(B, 2, 'CONF-B')
    await synchronise(A, B, A)
    for nom, pg in (('A', A), ('B', B)):
        r = await pg.evaluate("""(()=>{const s=allScenes()[2].s;return [s.html.includes('CONF-B'),s.html.includes('CONF-A'),
          s.snapshots.some(x=>x.html.includes('CONF-A'))]})()""")
        verifie(f'{nom} : conflit réglé sans rien perdre', r == [True, False, True], r)

    # suppression d'une scène sur B
    avant = await A.evaluate("allScenes().length")
    await B.evaluate("""(async()=>{const id=allScenes()[3].s.id;const c=P.chapters.find(c=>c.scenes.some(s=>s.id===id));
      c.scenes.splice(c.scenes.findIndex(s=>s.id===id),1);touch();await saveNow()})()""")
    await synchronise(B, A)
    n = [await x.evaluate("allScenes().length") for x in (A, B)]
    verifie('suppression transmise', n == [avant - 1] * 2, n)

    etat = await A.evaluate("SYNC.status()")
    verifie('état final sans erreur', etat['state'] == 'ok' and not etat['lastErr'], etat)
    verifie('indicateur de synchronisation visible', await A.evaluate("!$('#syncst').hidden"))
    await A.click('.nav [data-v=reglages]:visible')
    await A.wait_for_timeout(800)
    await A.screenshot(path=sortie('n-sync.png'))
    verifie('compte affiché dans les Réglages', 'Sœur Test' in await A.inner_text('#syncCard'))
    verifie('aucune erreur JavaScript', not erreurs, erreurs or '')

lance(principal)
