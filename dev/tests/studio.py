"""Studio couverture : ouverture, images, recadrage, titre, quatrième, tranche, ISBN, photo, gabarit PDF, vitrine, enregistrement, hors ligne."""
import base64, json, re, struct, zlib
import pypdfium2 as pdfium
from commun import *

# images d'essai, dessinées dans la page puis enregistrées sur le disque
DESSIN = """async([w,h,type,flou])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');if(flou)x.filter='blur('+flou+'px)';x.fillStyle='#2e1a36';x.fillRect(0,0,w,h);const r=(a,b,q,k)=>{x.fillStyle=k;x.beginPath();x.arc(a*w,b*h,q*w,0,7);x.fill()};r(.86,.2,.4,'#d6456a');r(.28,.44,.13,'#f3d6dc');r(.52,.28,.045,'#faf7f4');
  x.strokeStyle='#faf7f4';x.lineWidth=w/300;for(let i=0;i<24;i++){x.beginPath();x.moveTo(w*.08,h*(.6+i*.008));x.lineTo(w*(.4+((i*7)%11)/30),h*(.6+i*.008));x.stroke()}return c.toDataURL(type,.92)}"""
PRET = "()=>typeof STUDIO!=='undefined'&&STUDIO.ouvert()&&STUDIO._.V&&STUDIO._.C.pages!=null&&STUDIO._.pageUn"
MM = 72 / 25.4


# la mise en page d'impression de l'app (Paged.js), pour compter ses pages
IMPRESSION = """()=>{const o=Object.assign({chapNum:'chapitre',chapTitles:true,sep:'*',titlePage:true,toc:true,drafts:true,font:'Literata',fontSize:11,recto:false,noIndentFirst:true,only:null},P.meta.exp||{},{paper:'poche'});
  const f=$$('style')[0].textContent.split(String.fromCharCode(10)).filter(l=>l.startsWith('@font-face')).join(' '),S='script';
  return '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><base href="'+location.origin+location.pathname+'"><style>'+f+'</style><style>'+printCss(o,true)+'</style><'+S+'>window.PagedConfig={auto:true,after:()=>{window.fini=document.querySelectorAll(".pagedjs_page").length}}</'+S+'><'+S+' src="vendor/paged.polyfill.min.js"></'+S+'></head><body>'+bookPrintBody(o)+'</body></html>'}"""
LONG = """()=>{const t='Le gymnase sentait la gomme chaude et le désinfectant. Inès posa son sac contre le mur, sortit le filet de son étui et commença à le tendre entre les deux poteaux, sans regarder personne. ';
  P.chapters.forEach((c,i)=>c.scenes.forEach((s,j)=>{s.html=Array.from({length:60},(_,k)=>'<p>'+t.repeat(1+(k*7+i+j)%4)+'</p>').join('');s._c=null}));P.meta.couv.fmt='poche';return STUDIO._.compte()}"""


async def fabrique(pg, nom, w, h, typ='image/jpeg', flou=0):
    u = await pg.evaluate(DESSIN, [w, h, typ, flou])
    f = SORTIE / nom
    f.write_bytes(base64.b64decode(u.split(',')[1]))
    return str(f)


async def choisir(pg, sel, fichier):
    async with pg.expect_file_chooser() as fc:
        await pg.click(sel)
    await (await fc.value).set_files(fichier)
    await pg.wait_for_function("!document.querySelector('.st-ch')&&document.querySelector('.st-v canvas')", timeout=20000)
    await pg.wait_for_timeout(900)


def boites(b):
    """Boîtes d'une page PDF, en mm, lues dans le fichier."""
    t = b.decode('latin1')
    o = {k: [float(v) / MM for v in re.search('/' + k + r'\[([^\]]*)\]', t).group(1).split()] for k in ('MediaBox', 'TrimBox', 'BleedBox')}
    o['pages'] = len(re.findall(r'/Type/Page/', t))
    return o


async def principal(p, b):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    pg = await ctx.new_page()
    erreurs, vus = [], []
    ecoute(pg, erreurs)
    pg.on('request', lambda r: vus.append(r.url))
    await pg.goto(URL)
    await pg.wait_for_timeout(900)
    await ouvre_demo(pg, 'projet')
    await pg.evaluate("P.meta.cover&&(P.meta.cover='')")
    verifie('three.js et Studio pas chargés avant l’ouverture', not any('three-' in u for u in vus) and not await pg.evaluate("typeof STUDIO!=='undefined'"))
    net = await fabrique(pg, 'couv-nette.jpg', 2000, 2900)
    petite = await fabrique(pg, 'couv-petite.jpg', 1200, 1760)
    floue = await fabrique(pg, 'couv-floue.jpg', 2000, 2900, flou=9)
    png = await fabrique(pg, 'couv-dos.png', 1800, 2600, 'image/png')

    # 1. état vide
    await pg.click('#cov')
    await pg.wait_for_function(PRET, timeout=30000)
    duree = await pg.evaluate('STUDIO.duree')
    verifie('ouverture en moins de 2 secondes', duree < 2000, f'{duree} ms')
    verifie('état vide : invitation et export éteint', await pg.is_visible('.st-in h2') and await pg.is_disabled('[data-export]'))
    await pg.wait_for_timeout(500)
    await pg.screenshot(path=sortie('studio-vide.png'))
    await pg.click('[data-conseils]')
    await pg.keyboard.press('Escape')

    # 2. image avant, alertes
    await choisir(pg, '.st-in [data-choix=avant]', petite)
    al = await pg.inner_text('.st-al')
    verifie('image trop petite : alerte avec les bons chiffres', '1 200 × 1 760 px' in al.replace(' ', ' ') and '1 724 × 2 492 px' in al.replace(' ', ' ') and 'environ 209 dpi' in al, al[:160])
    await pg.screenshot(path=sortie('studio-alerte.png'))
    await pg.click('[data-garde]')
    verifie('« La garder quand même » retire l’alerte', not await pg.query_selector('.st-al'))
    await choisir(pg, '[data-choix=avant]', floue)
    verifie('image floue : alerte « pas assez nette »', 'Pas assez nette' in (await pg.inner_text('#st-g')))
    await choisir(pg, '[data-choix=avant]', net)
    verifie('image nette et assez grande : aucune alerte', not await pg.query_selector('.st-al'), await pg.evaluate("$('.st-al')?.textContent||''"))
    a = await pg.evaluate("(()=>{const a=ASSETS.get(P.meta.cover);return[a.w,a.h,a.data.length]})()")
    verifie('image gardée à sa pleine résolution', a[:2] == [2000, 2900], a)

    # 3. pages et tranche
    e = await pg.evaluate("({p:P.meta.couv.pages,t:$('#st-ep').textContent,s:$('#st-src').textContent})")
    att = round(e['p'] * .064 + .6 + 1e-9, 1)
    verifie('épaisseur calculée depuis les pages du manuscrit', e['p'] >= 6 and e['p'] % 2 == 0 and e['t'] == f'{att:.1f} mm'.replace('.', ','), e)
    await pg.evaluate("()=>{P.author=P.author||'Camille Aubry';P.meta.couv.pages=320;}")
    await pg.click('[data-epoui]')
    await pg.fill('#st-mm', '18,5')
    await pg.wait_for_timeout(400)
    r = await pg.evaluate("({ep:STUDIO._.ep(),t:$('#st-ep').textContent,s:$('#st-src').textContent,m:Math.round($('#st-mini').width/3*10)/10})")
    verifie('épaisseur de l’imprimeur : tout suit', r['ep'] == 18.5 and r['t'] == '18,5 mm' and 'imprimeur' in r['s'] and abs(r['m'] - 18.5) < .4, r)

    # 4. titre, quatrième, code-barres
    await pg.evaluate("()=>{P.title='Au-dessus du filet';P.pitch.back=('Inès a tout gagné, sauf le droit de se tromper. Quand l’équipe masculine s’installe dans son gymnase, elle découvre que le plus dur n’est pas de sauter plus haut. '.repeat(6)).trim();}")
    for k in ('moderne', 'romantique', 'classique', 'elegante'):
        await pg.click(f'[data-set=ts][data-v={k}]')
        await pg.wait_for_timeout(150)
        h = await pg.evaluate("""()=>{const f=STC.FORMATS[P.meta.couv.fmt];return STUDIO._.textesAvant().every(e=>{const l=STUDIO._.larg(e.t,e)-(e.ls||0);return e.x>=5&&e.x+l<=f.w-5+.01&&e.y-e.sz*.8>=5&&e.y+e.sz*.25<=f.h-5})}""")
        verifie(f'titre « {k} » dans la zone de sécurité', h)
    long = await pg.evaluate("""()=>{const t=P.title;P.title='L’extraordinaire anticonstitutionnellement longue histoire des voyageuses du bout du monde retrouvé';const f=STC.FORMATS[P.meta.couv.fmt],ok=STUDIO._.textesAvant().every(e=>e.x>=5&&e.x+STUDIO._.larg(e.t,e)-(e.ls||0)<=f.w-5+.01&&e.y-e.sz*.8>=5);P.title=t;return ok}""")
    verifie('titre très long : rapetissé, jamais coupé', long)
    await pg.click('[data-set=bs][data-v=classique]')
    await pg.wait_for_timeout(900)
    verifie('choisir un style de quatrième montre le dos', await pg.evaluate("P.meta.couv.vue==='dos'&&Math.round(Math.cos(STUDIO._.V.ry*Math.PI/180))===-1"))
    await pg.fill('#st-isbn', '978-2-07-036822-4')
    verifie('ISBN faux : message clair', 'dernier chiffre' in await pg.inner_text('#st-im'))
    await pg.fill('#st-isbn', '978-2-07-0368')
    verifie('ISBN trop court : message clair', '(tu en as 10)' in await pg.inner_text('#st-im'))
    await pg.screenshot(path=sortie('studio-dos.png'))
    await pg.fill('#st-isbn', '978-2-07-036822-8')
    verifie('ISBN juste : code-barres ajouté', 'ajouté' in await pg.inner_text('#st-im'))
    n = await pg.evaluate("$('#st-n').textContent")
    await pg.fill('#st-q4', 'Trop court.')
    verifie('compteur de signes en direct', 'un peu court' in await pg.inner_text('#st-n') and 'idéal 800' in n, n)
    await pg.evaluate("()=>{P.pitch.back=('Inès a tout gagné, sauf le droit de se tromper. Quand l’équipe masculine s’installe dans son gymnase, elle découvre que le plus dur n’est pas de sauter plus haut. '.repeat(6)).trim()}")
    await choisir(pg, '[data-choix=arriere]', png)

    # 5. recadrage
    await pg.click('[data-rec=avant]')
    q0 = await pg.inner_text('.st-ql')
    await pg.fill('#cr-z', '150')
    q1 = await pg.inner_text('.st-ql')
    bx = await (await pg.query_selector('#cz')).bounding_box()
    await pg.mouse.move(bx['x'] + 300, bx['y'] + 300)
    await pg.mouse.down()
    await pg.mouse.move(bx['x'] + 360, bx['y'] + 280, steps=4)
    await pg.mouse.up()
    await pg.screenshot(path=sortie('studio-recadrage.png'))
    await pg.click('.st-dlg [data-ok]')
    k = await pg.evaluate('P.meta.couv.cad_avant')
    d = lambda t: int(re.search(r'\((\d+) dpi\)', t).group(1))
    verifie('recadrage : dpi en direct, zoom et place gardés', abs(d(q0) / 1.5 - d(q1)) < 3 and k['z'] == 1.5 and k['x'] < .5, (q0, q1, k))
    await pg.click('[data-rec=avant]')
    await pg.click('[data-re]')
    await pg.click('.st-dlg [data-ok]')

    # 6. vues, formats, réglages
    await pg.evaluate("$('.studio details').open=true")
    for v in ('face', 'dos', 'tranche', 'ouvert', 'etagere'):
        await pg.click(f'.st-vu [data-vue={v}]')
        await pg.wait_for_timeout(950)
        await pg.screenshot(path=sortie(f'studio-{v}.png'))
    mots = await pg.evaluate("STUDIO._.pageUn.mots.slice(0,12).map(m=>m.t).join(' ')")
    debut = await pg.evaluate("sceneText(P.chapters[0].scenes[0]).trim().split(/\\s+/).slice(0,4).join(' ')")
    tout = await pg.evaluate("STUDIO._.pageUn.mots.map(m=>m.t).join(' ')")
    verifie('vue « Ouvert » : la vraie première page', 'Chapitre 1' in mots and debut.split()[0] in tout, (mots, debut))
    await pg.click('[data-raz]')
    await pg.click('[data-set=fin][data-v=brillante]')
    await pg.wait_for_timeout(900)
    await pg.screenshot(path=sortie('studio-principal.png'))
    await pg.click('[data-set=couv][data-v=rigide]')
    await pg.check('#st-gd')
    await pg.click('.st-am [data-amb=biblio]')
    await pg.wait_for_timeout(700)
    await pg.screenshot(path=sortie('studio-biblio.png'))
    await pg.uncheck('#st-gd')
    s = await pg.evaluate("()=>{const c=$('#st-livre'),r=c.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,STUDIO._.V.ry]}")
    await pg.mouse.move(s[0], s[1])
    await pg.mouse.down()
    await pg.mouse.move(s[0] + 100, s[1], steps=5)
    await pg.mouse.up()
    verifie('la souris tourne le livre', abs(await pg.evaluate('STUDIO._.V.ry') - s[2] - 45) < 1)
    i0 = await pg.evaluate('STUDIO._.V.images')
    await pg.wait_for_timeout(1200)
    verifie('au repos, rien ne tourne en boucle', await pg.evaluate('STUDIO._.V.images') - i0 <= 1)
    await pg.click('[data-set=couv][data-v=souple]')
    await pg.click('.st-am [data-amb=bois]')
    await pg.click('[data-raz]')
    await pg.wait_for_timeout(900)

    # 7. photo
    await pg.click('[data-export]')
    await pg.screenshot(path=sortie('studio-export.png'))
    await pg.click('[data-e=png]')
    async with pg.expect_download(timeout=60000) as dl:
        await pg.click('#ex-go')
    f = await (await dl.value).path()
    o = open(f, 'rb').read()
    w, h = struct.unpack('>II', o[16:24])
    open(sortie('studio-photo.png'), 'wb').write(o)
    verifie('photo PNG de 3 000 points', o[:4] == b'\x89PNG' and w == 3000 and 2000 < h < 4000, (w, h))

    # 8. gabarit, dans les trois formats
    for fmt, (W, H), T in (('poche', (110, 178), 18.5), ('grand', (155, 240), 18.5), ('broche', (140, 205), 18.5)):
        await pg.click(f'[data-set=fmt][data-v={fmt}]')
        await pg.wait_for_timeout(700)
        r = await pg.evaluate("async()=>{const r=await STUDIO._.fabrique(()=>{});let s='';for(let i=0;i<r.bytes.length;i+=32768)s+=String.fromCharCode(...r.bytes.subarray(i,i+32768));return btoa(s)}")
        o = base64.b64decode(r)
        (SORTIE / f'gabarit-{fmt}.pdf').write_bytes(o)
        z = boites(o)
        tw, th = z['TrimBox'][2] - z['TrimBox'][0], z['TrimBox'][3] - z['TrimBox'][1]
        bw, bh = z['BleedBox'][2] - z['BleedBox'][0], z['BleedBox'][3] - z['BleedBox'][1]
        d = pdfium.PdfDocument(o)                 # ouvert par un vrai lecteur de PDF
        taille = [v / MM for v in d[0].get_size()]
        verifie(f'gabarit {fmt} : s’ouvre, une page à la bonne taille', len(d) == 1 and abs(taille[0] - 2 * W - T - 46) < .01 and abs(taille[1] - H - 46) < .01, [round(v, 2) for v in taille])
        d.close()
        verifie(f'gabarit {fmt} : dimensions exactes', abs(tw - 2 * W - T) < .01 and abs(th - H) < .01 and abs(bw - tw - 6) < .01 and abs(bh - H - 6) < .01 and z['pages'] == 1, f'rogné {tw:.2f} × {th:.2f} mm, avec coupe {bw:.2f} × {bh:.2f} mm, {len(o)//1024} Ko')
    jpg = open(net, 'rb').read()
    verifie('image d’origine, intacte, dans le PDF', jpg in o)
    await pg.click('[data-export]')
    await pg.click('[data-e=pdf]')
    await pg.click('#ex-go')
    await pg.wait_for_timeout(250)
    await pg.screenshot(path=sortie('studio-progression.png'))
    await pg.wait_for_selector('.st-ap', timeout=60000)
    t = await pg.inner_text('.st-ap')
    verifie('aperçu : cotes calculées et note RVB', '298,5 × 205 mm' in t and '304,5 × 211 mm' in t and 'RVB' in t and 'CMJN' in t)
    await pg.screenshot(path=sortie('studio-gabarit.png'))
    async with pg.expect_download() as dl:
        await pg.click('.st-ap [data-t]')
    verifie('PDF téléchargé', (await dl.value).suggested_filename.endswith('.pdf'))
    await pg.keyboard.press('Escape')

    # 9. vitrine
    await pg.click('[data-vitrine]')
    await pg.wait_for_timeout(700)
    await pg.screenshot(path=sortie('studio-vitrine.png'))
    verifie('vitrine : commandes réduites', await pg.is_visible('[data-photo]') and not await pg.is_visible('.st-top'))
    await pg.keyboard.press('Escape')
    await pg.wait_for_timeout(300)
    verifie('Échap quitte la vitrine, pas le Studio', await pg.is_visible('.st-top') and await pg.evaluate('STUDIO.ouvert()'))

    # 10. enregistré, sauvegardé, repris
    await pg.click('[data-x]')
    await pg.wait_for_function('!STUDIO.ouvert()')
    await pg.wait_for_timeout(1500)
    verifie('tableau de bord : couverture composée', await pg.evaluate("ASSETS.get(P.meta.couvRendu)?.kind==='rendu'&&$('#cov').style.backgroundImage.length>1000"))
    sv = await pg.evaluate("backupJSON().then(t=>{const j=JSON.parse(t);return{c:j.project.meta.couv.ep,f:j.project.meta.couv.isbn,a:[j.project.meta.cover,j.project.meta.coverBack,j.project.meta.couvRendu].every(i=>j.assets.some(a=>a.id===i))}})")
    verifie('tout est dans la sauvegarde', sv['c'] == '18,5' and sv['a'] and '978' in sv['f'], sv)
    cl = await pg.evaluate("async()=>{const j=JSON.parse(await backupJSON()),p=copieLivre(j.project);await projPut(p);await cloneAssets(j.assets,p);const q=await projGet(p.id),l=new Set((await assetsOf(p.id)).map(a=>a.id));await projDel(p.id);return[q.meta.cover,q.meta.coverBack,q.meta.couvRendu,q.meta.couv.cad_avant.id].every(i=>l.has(i))}")
    verifie('copie d’un livre : ses images suivent', cl)
    await pg.reload()
    await pg.wait_for_timeout(1300)
    await pg.screenshot(path=sortie('studio-reload.png'))
    await pg.wait_for_timeout(1500)
    await pg.evaluate("go('projet')")
    await pg.click('#cov')
    await pg.wait_for_function(PRET, timeout=30000)
    verifie('rouvert : réglages retrouvés', await pg.evaluate("$('#st-ep').textContent==='18,5 mm'&&$('#st-isbn').value.startsWith('978')&&P.meta.couv.fin==='brillante'"), await pg.evaluate('STUDIO.duree'))

    # nombre de pages : celui de la vraie mise en page d'impression, à 2 % près
    await pg.evaluate(LONG)
    mien = await pg.evaluate('P.meta.couv.pages')
    html = await pg.evaluate(IMPRESSION)
    q = await ctx.new_page()
    await q.goto(URL + 'manifest.webmanifest')
    await q.set_content(html)
    await q.wait_for_function('window.fini', timeout=120000)
    vrai = await q.evaluate('window.fini')
    await q.close()
    verifie('nombre de pages = celui de l’impression', vrai > 40 and abs(mien - vrai) <= max(1, vrai * .02), f'{mien} pages, impression {vrai}')

    # 11. hors ligne, une fois ouvert en ligne
    await pg.evaluate("navigator.serviceWorker.ready.then(()=>1)")
    await pg.click('[data-x]')
    await pg.reload()
    await pg.wait_for_timeout(1300)
    await pg.screenshot(path=sortie('studio-reload.png'))
    await pg.wait_for_function('navigator.serviceWorker.controller', timeout=20000)
    await pg.evaluate("go('projet')")
    await pg.click('#cov')
    await pg.wait_for_function(PRET, timeout=30000)
    await pg.wait_for_timeout(500)
    await pg.click('[data-x]')
    await ctx.set_offline(True)
    await pg.reload()
    await pg.wait_for_timeout(1300)
    await pg.screenshot(path=sortie('studio-reload.png'))
    await pg.wait_for_timeout(1200)
    await pg.evaluate("go('projet')")
    await pg.click('#cov')
    await pg.wait_for_function(PRET, timeout=30000)
    verifie('hors ligne : le Studio s’ouvre avec la 3D', await pg.evaluate("!!STUDIO._.V&&!$('#st-att')"))
    await ctx.set_offline(False)
    await pg.click('[data-x]')

    # 12. la frappe ailleurs n'est pas ralentie
    await pg.evaluate("go('manuscrit')")
    await pg.wait_for_selector('#ed p')
    await pg.click('#ed p')
    await pg.evaluate("()=>{window._lat=[];$('#ed').addEventListener('keydown',()=>{const t=performance.now();requestAnimationFrame(()=>setTimeout(()=>_lat.push(performance.now()-t),0))},true)}")
    await pg.keyboard.type('Elle hésita longtemps avant de refermer la porte derrière elle.', delay=40)
    lat = sorted(await pg.evaluate('_lat'))
    verifie('frappe fluide après usage du Studio', lat[int(len(lat) * .95)] < 50, f'95 % sous {lat[int(len(lat)*.95)]:.0f} ms')
    verifie('rien n’est parti vers un autre site', not [u for u in vus if not u.startswith(URL) and not u.startswith(('data:', 'blob:'))], [u[:80] for u in vus if not u.startswith(URL) and not u.startswith(('data:', 'blob:'))][:3])
    e = [x for x in erreurs if 'ERR_INTERNET_DISCONNECTED' not in x]
    verifie('aucune erreur JavaScript', not e, e[:4] or '')

lance(principal)
