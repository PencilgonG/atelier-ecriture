"""Mots inconnus du dictionnaire : faute certaine seulement si la correction proposée est toute proche, « À vérifier » sinon
(majuscule hors début de phrase, mot écrit 3 fois, mot proche d'une fiche, argot, mot composé) ; « Ajouter au lexique du livre » : plus jamais signalé.
Et l'ouverture de l'app sur « Mes livres », avec le nouveau texte de bienvenue. Phrases naturelles."""
from commun import *

CERTAINES = {'gymanse': 'gymnase', 'désinfectnt': 'désinfectant', 'sourrire': 'sourire', 'evenement': 'événement', 'ascenceur': 'ascenseur', 'disa': 'dit'}
PHRASES = [
    'Le gymanse sentait la gomme chaude et le désinfectnt.',                         # 0 : deux fautes de frappe
    'Elle lui adressa un sourrire, puis prit l’ascenceur sans se retourner.',        # 1
    'Ce fut un evenement dans le club, disa le gardien en riant.',                   # 2
    'Ils marchèrent jusqu’à Vallombreuse sans échanger un mot.',                     # 3 : majuscule hors début de phrase
    'Elle servit une chorba brûlante à toute l’équipe.',                         # 4 : mot rare
    'Le zorblak se dressait devant eux. Un zorblak immense. Aucun zorblak ne dormait.',  # 5 : écrit 3 fois
    'Elle retrouva Wannda près du filet.',                                           # 6 : proche de la fiche « Wanda »
]
LIT = """()=>LASTR.issues.filter(i=>i.t==='spell'||i.inconnu).map(i=>({w:i.w,t:i.t,pq:i.pourquoi||'',fix:(i.fix||[])[0]||''}))"""


async def principal(p, b):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
    pg = await ctx.new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(900)

    # écran de bienvenue
    t = await pg.inner_text('.welcome')
    verifie('bienvenue : « Tes livres restent sur ton ordinateur. », plus de « pas de compte, pas d’abonnement »', 'Tes livres restent sur ton ordinateur.' in await pg.inner_text('.mdeb') and 'compte' not in t.lower() and 'abonnement' not in t.lower(), t[:160])
    await pg.screenshot(path=sortie('bienvenue.png'))

    await pg.evaluate("kvSet('tourDone',1)")
    await pg.fill('#wt', 'Le Tournoi')
    await pg.click('#wgo')
    await pg.wait_for_selector('#ptitle')
    await pg.evaluate("""(t)=>{P.characters.push({id:'h1',name:'Wanda Rivel',color:'#3567d6',aliases:''});const s=allScenes()[0].s;s.html=t.map(x=>'<p>'+x+'</p>').join('');touch();go('manuscrit')}""", PHRASES)
    await pg.wait_for_selector('#ed')
    await pg.wait_for_function("typeof LASTR==='object'&&LASTR&&GL.state==='ready'&&LASTR.issues.some(i=>i.t==='spell'||i.inconnu)", timeout=60000)
    await pg.wait_for_timeout(1500)
    l = await pg.evaluate(LIT)
    par = {x['w']: x for x in l}
    faux = {w: par.get(w) for w, c in CERTAINES.items() if not par.get(w) or par[w]['t'] != 'spell' or par[w]['fix'] != c}
    verifie('fautes certaines : accent, inversion, lettre en trop ou en moins, lettre voisine, verbe inventé ; bonne correction en premier', not faux, faux or sorted(par))
    d = {w: (par.get(w) or {}).get('t') + ':' + (par.get(w) or {}).get('pq', '') if par.get(w) else None for w in ('Vallombreuse', 'chorba', 'zorblak', 'Wannda')}
    verifie('« À vérifier » : majuscule hors début de phrase, mot rare, mot écrit 3 fois, mot proche d’une fiche', d == {'Vallombreuse': 'doute:majuscule', 'chorba': 'doute:éloigné', 'zorblak': 'doute:répété', 'Wannda': 'doute:majuscule'} or (d['Vallombreuse'], d['zorblak']) == ('doute:majuscule', 'doute:répété') and all(v and v.startswith('doute:') for v in d.values()), d)
    hl = await pg.evaluate("({faute:CSS.highlights.has('hl-spell')?CSS.highlights.get('hl-spell').size:0,doute:CSS.highlights.has('hl-doute')?CSS.highlights.get('hl-doute').size:0})")
    verifie('dans le texte : les fautes en souligné plein, les doutes en pointillé', hl['faute'] == len(CERTAINES) and hl['doute'] >= 4, hl)

    # graphies anciennes, parlers en dialogue, particules de noms, mots coupés par un tiret de PDF
    await pg.evaluate("""(t)=>{const s=allScenes()[0].s;s.html+=t.map(x=>'<p>'+x+'</p>').join('');touch();go('projet');go('manuscrit')}""", [
        'Le poëte relisait le dénoûment de sa pièce devant ses enfans.',
        '— Oui, mossieu, zé souis là, dit le marchand. Pfff, quelle chaleur.',
        'Elle admirait Leonardo da Vinci et Ludwig van Beethoven.',
        'Des étoiles bril- lantes couvraient les mai- sons du village.'])
    await pg.wait_for_selector('#ed')
    await pg.wait_for_function("typeof LASTR==='object'&&LASTR&&LASTR.issues.some(i=>i.coupe)&&LASTR.issues.some(i=>i.ancienne)", timeout=60000)
    await pg.wait_for_timeout(800)
    n = await pg.evaluate("""()=>{const t=edBlocks($('#ed')).map(b=>b.textContent),L=LASTR.issues.filter(i=>i.t==='spell'||i.inconnu).map(i=>({mot:t[i.p].slice(i.s,i.e),t:i.t,pq:i.pourquoi||i.regle||'',fix:(i.fix||[])[0]||'',msg:i.msg,cat:catOf(i),badge:catTag(i).replace(/<[^>]+>/g,'')}));return Object.fromEntries(L.map(x=>[x.mot,x]))}""")
    anc = {k: (n.get(k) or {}).get('t', '') + ':' + (n.get(k) or {}).get('cat', '') + ':' + (n.get(k) or {}).get('fix', '') for k in ('poëte', 'dénoûment', 'enfans')}
    verifie('graphies anciennes : « Orthographe ancienne ou variante », jamais faute certaine', anc == {'poëte': 'doute:variante:poète', 'dénoûment': 'doute:variante:dénouement', 'enfans': 'doute:variante:enfants'} and n['poëte']['badge'].startswith('Æ') and 'ce n’est pas une faute' in n['poëte']['msg'], anc)
    verifie('dans un dialogue : parler imité et onomatopée « À vérifier »', all(n.get(k) and n[k]['t'] == 'doute' for k in ('mossieu', 'zé', 'Pfff')), {k: n.get(k) and n[k]['t'] + ':' + n[k]['pq'] for k in ('mossieu', 'zé', 'souis', 'Pfff')})
    verifie('particule d’un nom propre (da, van) : jamais signalée', 'da' not in n and 'van' not in n, sorted(n))
    c = {k: n.get(k) and (n[k]['t'], n[k]['fix'], n[k]['msg'][:10]) for k in ('bril- lantes', 'mai- sons')}
    verifie('mot coupé par un tiret de fin de ligne : faute certaine « Mot coupé », la correction recolle', c == {'bril- lantes': ('spell', 'brillantes', 'Mot coupé '), 'mai- sons': ('spell', 'maisons', 'Mot coupé ')}, c)
    await pg.evaluate("(()=>{const ed=$('#ed');[...ed.children].slice(-4).forEach(p=>p.remove());onEdInput();flushEd()})()")
    await pg.wait_for_function("!LASTR.issues.some(i=>i.coupe||i.ancienne)", timeout=30000)

    # Réviser : badge, proposition, « Ajouter au lexique du livre »
    await pg.click('#msSeg [data-m=reviser]')
    await pg.wait_for_function("RQL.length>0&&document.querySelectorAll('.rqm').length===RQL.length", timeout=20000)
    k = await pg.evaluate("RQL.findIndex(h=>h.mot==='chorba')")
    await pg.evaluate(f"rqVa({k})")
    await pg.wait_for_selector('.rqi.on [data-rql]')
    r = await pg.evaluate("({badge:$('.rqi.on .bdg').innerText.replace(/\\n/g,''),texte:$('.rqi.on .rqx').textContent,boutons:$$('.rqi.on .rqa>button').map(b=>b.textContent)})")
    verifie('un doute : badge « ? À vérifier », explication, bouton « Ajouter au lexique du livre »', r['badge'] == '?À vérifier' and 'nom propre, mot rare ou faute de frappe' in r['texte'] and r['boutons'] == ['Voir dans le texte', 'Ajouter au lexique du livre', 'Ignorer'], r)
    await pg.screenshot(path=sortie('inconnus-reviser.png'))
    await pg.click('.rqi.on [data-rql]')
    await pg.wait_for_function("!RQL.some(h=>h.mot==='chorba')&&P.dict.includes('chorba')", timeout=15000)
    await pg.wait_for_timeout(1500)
    verifie('ajouté au lexique : « chorba » n’est plus signalé', not any(x['w'] == 'chorba' for x in await pg.evaluate(LIT)))
    k = await pg.evaluate("RQL.findIndex(h=>h.mot==='gymanse')")
    await pg.evaluate(f"rqVa({k})")
    await pg.wait_for_selector('#rqF [data-fx]')
    f = await pg.evaluate("({badge:$('.rqi.on .bdg').innerText.replace(/\\n/g,''),prop:$('#rqF [data-fx]').textContent,texte:$('.rqi.on .rqx').textContent})")
    verifie('une faute certaine : badge ✕, « faute de frappe probable », correction proposée', f['badge'].startswith('✕') and f['prop'] == 'gymnase' and 'faute de frappe probable' in f['texte'], f)
    await pg.click('#rqF [data-fx]')
    await pg.wait_for_function("$('#ed').textContent.includes('Le gymnase sentait')", timeout=15000)
    verifie('… appliquée d’un clic', True)

    # Relecture : fautes certaines d'un côté, mots à vérifier de l'autre, avec le bouton du lexique
    await pg.evaluate("flushEd();go('analyse')")
    await pg.wait_for_function("AN.R&&AN.gl&&!!document.querySelector('#abody .relh')", timeout=60000)
    await pg.wait_for_timeout(500)
    c = await pg.evaluate("""()=>{const c=anCompte();return{fautes:c.fautes.filter(i=>i.t==='spell').map(i=>i.w).sort(),doutes:c.doutes.filter(i=>i.inconnu).map(i=>i.w).sort(),tuiles:$$('.relt>div').map(d=>d.innerText.replace(/\\n+/g,' ')),
      lex:$$('#corriger .rli.doute [data-ld]').map(b=>b.textContent+':'+b.dataset.ld)}}""")
    verifie('Relecture : les fautes de frappe comptent comme fautes, les mots à vérifier non', c['fautes'] == sorted(set(CERTAINES) - {'gymanse'}) and 'Vallombreuse' in c['doutes'] and 'zorblak' in c['doutes'] and 'chorba' not in c['doutes'], c)
    verifie('… et « Ajouter au lexique du livre » est proposé sur les mots à vérifier', c['lex'] and all(x.startswith('Ajouter au lexique du livre:') for x in c['lex']), c['lex'])
    await pg.screenshot(path=sortie('inconnus-relecture.png'))
    mot = c['lex'][0].split(':')[1]
    await pg.click('#corriger .rli.doute [data-ld]')
    await pg.wait_for_timeout(500)
    verifie(f'« {mot} » ajouté depuis la Relecture : il disparaît de la liste', await pg.evaluate(f"P.dict.includes({mot!r})&&!anCompte().doutes.some(i=>i.w==={mot!r})"))
    await pg.click('#anav [data-ta="err#doutes"]')
    await pg.wait_for_selector('#doutes .ii')
    verifie('page « À vérifier » : bouton du lexique sur chaque mot inconnu', await pg.evaluate("$$('#doutes .ii').filter(e=>e.querySelector('[data-dict]')).length") >= 1)

    # après rechargement : le lexique tient, et l'app rouvre le livre là où on était (l'adresse désigne la page)
    await pg.evaluate("flushEd();saveNow()")
    await pg.wait_for_timeout(600)
    await pg.reload()
    await pg.wait_for_function("typeof P==='object'&&P&&VIEW==='analyse'&&!document.querySelector('.welcome')", timeout=30000)
    verifie('rechargement sur une page du livre : on y revient directement', await pg.evaluate("P.title") == 'Le Tournoi')
    await pg.wait_for_function("AN.R&&AN.gl", timeout=60000)
    apres = await pg.evaluate("AN.R.issues.filter(i=>i.t==='spell'||i.inconnu).map(i=>i.w)")
    verifie('lexique du livre : « chorba » et le mot ajouté ne remontent plus jamais', 'chorba' not in apres and mot not in apres and await pg.evaluate("P.dict.length") == 2, apres)

    # ouverture de l'app (sans adresse) : « Mes livres », « Continuer d'écrire » à un clic, objectif modifiable
    await pg.goto(URL)
    await pg.wait_for_selector('.welcome .mrep', timeout=30000)
    o = await pg.evaluate("({livre:typeof P==='object'&&!!P,titre:$('.mtop h1').textContent,rep:$('.mrep h2').textContent,cont:!!$('#wcont'),crayon:!!$('#wobjB'),obj:$('#wobj').textContent})")
    verifie('l’app s’ouvre sur « Mes livres », pas sur le dernier livre', o['livre'] is False and o['titre'] == 'Bon retour à l’atelier' and o['rep'] == 'Le Tournoi' and o['cont'] and o['crayon'], o)
    await pg.screenshot(path=sortie('ouverture-mes-livres.png'))
    await pg.click('#wobjB')
    await pg.fill('#woJ', '650')
    await pg.click('#woOk')
    await pg.wait_for_function("document.querySelector('#wobj')&&document.querySelector('#wobj').textContent.includes('/ 650')")
    verifie('objectif du jour modifié depuis l’accueil, sans ouvrir le livre', await pg.evaluate("projAll().then(l=>l[0].settings.goalDaily)") == 650 and await pg.evaluate("typeof P==='object'&&!!P") is False)
    await pg.click('#wcont')
    await pg.wait_for_selector('#ed')
    verifie('« Continuer d’écrire » : un clic, et on écrit', await pg.evaluate("VIEW==='manuscrit'&&P.settings.goalDaily===650&&$('#ed').textContent.includes('gymnase')"))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:4] or '')


lance(principal)
