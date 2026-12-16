"""Petit modèle neuronal : mêmes avis que pendant l'apprentissage, passage en arrière-plan, frappe fluide, rien sur iPhone ni iPad."""
import json
from commun import *

REF = json.load(open(ICI / 'correction' / 'neurone-reference.json', encoding='utf8'))
IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
IPHONE = IPAD.replace('iPad; CPU OS', 'iPhone; CPU iPhone OS')


async def ecrit(pg, paras):
    await pg.evaluate("t=>{const e=$('#ed');e.innerHTML=t.map(x=>'<p>'+x.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</p>').join('');e.dispatchEvent(new Event('input',{bubbles:true}));flushEd()}", paras)


async def principal(p, b):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
    pg = await ctx.new_page()
    erreurs, vus = [], []
    ecoute(pg, erreurs)
    pg.on('request', lambda r: vus.append(r.url))
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg, 'manuscrit')

    # 1. mêmes avis que le modèle d'origine
    r = await pg.evaluate("""ref=>new Promise(ok=>{const w=new Worker('neurone.js'),t0=performance.now();w.onmessage=e=>{if(e.data.err)return ok({err:e.data.err});let n=0,d=0,max=0,signe=0;
      ref.forEach((x,k)=>x.a.forEach(([s,,l],i)=>{const y=e.data.r[k][i];n++;if(!y||y[0]!==s){d++;return}const m=y[2].find(z=>z[0]===l[0][0]);if(!m){d++;return}const g=Math.abs(m[1]-l[0][1]);max=Math.max(max,g);if((m[1]>2)!==(l[0][1]>2))signe++}));w.terminate();ok({n,d,max,signe,ms:Math.round(performance.now()-t0)})};w.postMessage({id:1,paras:ref.map(x=>x.t)})})""", REF)
    verifie('avis identiques à ceux de l’apprentissage', not r.get('err') and r['d'] <= r['n'] * .002 and r['signe'] <= r['n'] * .002, r)

    # 2. une faute que les règles seules ne voient pas, dans l'éditeur
    await ecrit(pg, ['Elle entra dans la pièce, posa son sac et regarda les photos que sa mère avait accroché au mur.', 'Les rideaux, que le vent soulevait doucement, laissait passer la lumière.', 'Il aurait voulu lui parlé de tout cela, mais il n’osait pas.'])
    await pg.evaluate('runHL()')
    await pg.wait_for_function("GL.neurone.etat==='ready'&&!GL.neurone.tourne&&!GL.neurone.reste", timeout=60000)
    await pg.wait_for_timeout(900)
    f = await pg.evaluate("ISS.filter(h=>h.i.t==='gram').map(h=>h.i.fix[0])")
    verifie('fautes vues après la relecture du modèle', all(x in f for x in ('accrochées', 'laissaient', 'parler')), f)

    # 3. gros livre : passage complet en arrière-plan, puis seulement le paragraphe modifié
    gros = [x['t'] for x in REF]
    n = await pg.evaluate("""t=>{window._env=0;const P0=Worker.prototype.postMessage;Worker.prototype.postMessage=function(m,...r){if(m&&m.paras&&!m.m&&!m.avis)window._env+=m.paras.length;return P0.call(this,m,...r)};
      const L=[];let mots=0;for(let i=0;mots<100000;i++)for(const x of t){const y=x+' Page '+i+'.';L.push(y);mots+=y.split(' ').length}window._gros=L;window._t0=performance.now();window._regles=0;
      GL.check(L).then(()=>{window._regles=performance.now()-_t0});return[L.length,mots]}""", gros)
    await pg.wait_for_function('window._regles>0', timeout=240000)
    # frappe pendant que le modèle travaille
    await pg.click('#ed p')
    await pg.keyboard.press('End')
    await pg.evaluate("""()=>{window._lat=[];window._lo=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>_lo.push(Math.round(e.duration)))).observe({entryTypes:['longtask']});
      $('#ed').addEventListener('keydown',()=>{const t=performance.now();requestAnimationFrame(()=>setTimeout(()=>_lat.push(performance.now()-t),0))},true)}""")
    reste0 = await pg.evaluate('GL.neurone.reste')
    await pg.keyboard.type(' Elle hésita longtemps avant de refermer la porte derrière elle, puis elle descendit.', delay=45)
    lat = sorted(await pg.evaluate('_lat'))
    reste1 = await pg.evaluate('GL.neurone.reste')
    verifie('le modèle travaille pendant la frappe', reste0 > reste1 > 0, (reste0, reste1))
    verifie('frappe fluide pendant le passage (95 % des touches sous 50 ms)', lat[int(len(lat) * .95)] < 50, f'médiane {lat[len(lat)//2]:.0f} ms, 95 % {lat[int(len(lat)*.95)]:.0f} ms, pire {lat[-1]:.0f} ms ; tâches longues {await pg.evaluate("_lo.length")}')
    await pg.wait_for_function('!GL.neurone.tourne&&!GL.neurone.reste', timeout=400000)
    t = await pg.evaluate('[_regles/1000,(performance.now()-_t0)/1000,_env]')
    verifie('livre de 100 000 mots relu en entier en arrière-plan', t[2] >= n[0], f'{n[0]} paragraphes, {n[1]} mots ; règles {t[0]:.0f} s, modèle fini à {t[1]:.0f} s')
    await pg.evaluate("()=>{window._env=0;const L=_gros.slice();L[5]=L[5]+' Il sourit.';window._fin=0;GL.check(L).then(()=>window._fin=1)}")
    await pg.wait_for_function('_fin&&!GL.neurone.tourne&&!GL.neurone.reste', timeout=60000)
    e = await pg.evaluate('_env')
    verifie('ensuite, seul le paragraphe modifié est relu', 1 <= e <= 3, e)
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:4] or '')
    await ctx.close()

    # 4. iPhone, iPad : ni téléchargé, ni chargé
    for nom, ua in (('iPhone', IPHONE), ('iPad', IPAD)):
        c = await b.new_context(user_agent=ua, viewport={'width': 390, 'height': 800}, has_touch=True)
        q = await c.new_page()
        u = []
        q.on('request', lambda r: u.append(r.url))
        await q.goto(URL)
        await q.wait_for_timeout(600)
        await sans_sw(q)
        res = await q.evaluate("GL.start(),GL.check(['Les enfants joue dans la cour.']).then(r=>r[0].g.length)")
        await q.wait_for_timeout(4000)
        verifie(nom + ' : les règles marchent, le modèle n’est pas téléchargé', res > 0 and not any(x in y for y in u for x in ('neurone-1', 'neurone-mots', 'vendor/ort')), await q.evaluate('GL.neurone.etat'))
        await c.close()

lance(principal)
