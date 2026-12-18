"""Accueil « Mes livres » (première visite, carte « Reprendre », bibliothèque, objectif du jour, bas de page) et tableau de bord v2
(menu avec le titre du livre, barre du haut, 4 chiffres, prochaines actions, étape, avancement par chapitre). Aucun texte perdu."""
from commun import *

MOTS = "allScenes().reduce((a,x)=>a+sceneWords(x.s),0)"


async def principal(p, b):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
    pg = await ctx.new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(900)
    await sans_sw(pg)

    # première visite : formulaire de création, pas de bibliothèque
    t = await pg.inner_text('.welcome')
    verifie('première visite : titre, formulaire, import, exemple', all(x in t for x in ('Ton atelier d’écriture', 'Titre du livre', 'Commencer mon livre', 'Importer un brouillon Word', 'Ouvrir une sauvegarde', 'Explorer un exemple')) and not await pg.query_selector('.mgrid'), t[:80])
    verifie('bas de page : « Tes livres restent sur ton ordinateur. » et liens légaux', 'Tes livres restent sur ton ordinateur.' in await pg.inner_text('.mf') and await pg.query_selector('.mf a[href="#/mentions"]') and await pg.query_selector('.mf a[href="#/confidentialite"]'))
    verifie('une seule action principale', await pg.evaluate("$$('.welcome .btn.pri').length") == 1)
    await pg.screenshot(path=sortie('v2-e2-premiere-visite.png'))
    await pg.click('#wAide')
    verifie('Aide : explique où sont les livres', 'Tout reste chez toi' in await pg.inner_text('.modal'))
    await pg.keyboard.press('Escape')

    await pg.evaluate("kvSet('tourDone',1)")
    await pg.fill('#wt', 'Les Heures bleues')
    await pg.select_option('#wg', 'romance')
    await pg.click('#wgo')
    await pg.wait_for_selector('#ptitle')
    verifie('création : le livre s’ouvre sur son tableau de bord', await pg.evaluate("P.title==='Les Heures bleues'&&VIEW==='projet'&&!$('.welcome')"))

    # le menu : retour aux livres, titre, nombre de mots et étape
    m = await pg.evaluate("({retour:$('#navHome').innerText.trim(),titre:$('#ptitle b').textContent,meta:$('#nmeta').textContent,icones:$$('.nav .ni>svg').filter(e=>e.getClientRects().length).length,groupes:$$('.navg').map(e=>e.textContent)})")
    verifie('menu : « Mes livres », titre du livre, mots et étape ; libellés sans icône', m['retour'] == 'Mes livres' and m['titre'] == 'Les Heures bleues' and m['meta'].startswith('0 mots · ') and m['icones'] == 0 and m['groupes'] == ['Écrire', 'Construire', 'Relire', 'Suivre et publier'], m)

    # un livre d'exemple en plus, puis l'accueil
    await pg.click('#navHome')
    await pg.wait_for_selector('.welcome .mgrid')
    verifie('« Mes livres » a son adresse', await pg.evaluate("location.hash") == '#/livres')
    await pg.click('#wdemo')
    await pg.wait_for_function("P&&P.meta.demo===true&&!document.querySelector('.welcome')")
    mots = await pg.evaluate(MOTS)
    sc = await pg.evaluate("allScenes()[1].s.id")
    await pg.evaluate(f"openScene('{sc}')")
    await pg.wait_for_selector('#ed')
    await pg.click('#navLogo')               # dans le manuscrit, le menu est un rail : le logo mène à « Mes livres »
    await pg.wait_for_selector('.welcome .mrep')
    t = await pg.inner_text('.mrep')
    verifie('carte « Reprendre » : livre le plus récent, scène en cours, extrait, mots et étape', 'REPRENDRE LÀ OÙ TU EN ÉTAIS' in t.upper() and 'Au-dessus du filet' in t and 'Chapitre 1, « Deux équipes, un terrain »' in t and f'{mots} mots · étape 2 sur 8, premier jet' in t, t)
    g = await pg.evaluate("({titre:$('.mtop h1').textContent,nb:$('.mlh h2').textContent,livres:$$('.mgrid [data-open]').map(e=>e.querySelector(':scope>b').textContent+' | '+e.querySelector(':scope>span:last-child').textContent),nouveau:$('#wnew').innerText,obj:$('#wobj').textContent,pri:$$('.welcome .btn.pri').length})")
    verifie('bibliothèque : 2 livres, le plus récent d’abord, « Nouveau livre », objectif du jour', g['titre'] == 'Bon retour à l’atelier' and g['nb'] == 'Mes livres · 2' and g['livres'] == [f'Au-dessus du filet | {mots} mots · aujourd’hui', 'Les Heures bleues | 0 mots · aujourd’hui'] and 'Nouveau livre' in g['nouveau'] and g['obj'] == '0 / 500 mots aujourd’hui' and g['pri'] == 1, g)
    await pg.screenshot(path=sortie('v2-e2-mes-livres.png'), full_page=False)
    await pg.click('#wtri [data-k=titre]')
    await pg.wait_for_timeout(300)
    verifie('classement par titre', await pg.evaluate("$$('.mgrid [data-open]>b').map(e=>e.textContent)") == ['Au-dessus du filet', 'Les Heures bleues'] and await pg.evaluate("$('#wtri .on').textContent") == 'Titre')
    await pg.click('#wtri [data-k=recents]')
    await pg.wait_for_timeout(300)

    # objectif du jour, avec le crayon : livre ouvert
    await pg.click('#wobjB')
    await pg.fill('#woJ', '750')
    await pg.click('#woOk')
    await pg.wait_for_function("document.querySelector('#wobj')&&document.querySelector('#wobj').textContent.includes('/ 750')")
    verifie('crayon : l’objectif du jour change (livre ouvert)', await pg.evaluate("P.settings.goalDaily") == 750 and '/ 750 aujourd’hui' in await pg.evaluate("$('#ring').textContent"))

    # « Continuer d'écrire » : la scène où l'on s'était arrêté
    await pg.click('#wcont')
    await pg.wait_for_selector('#ed')
    verifie('« Continuer d’écrire » rouvre la scène en cours', await pg.evaluate(f"VIEW==='manuscrit'&&CUR==='{sc}'&&!$('.welcome')") and await pg.evaluate("location.hash") == f'#/manuscrit/{sc}')
    await pg.evaluate("history.back()")
    await pg.wait_for_selector('.welcome .mgrid')
    verifie('retour du navigateur : on revient à « Mes livres »', await pg.evaluate("location.hash") == '#/livres')
    await pg.evaluate("history.back()")
    await pg.wait_for_function("!document.querySelector('.welcome')")
    verifie('… puis au livre', await pg.evaluate("VIEW==='manuscrit'"))

    # l'autre livre s'ouvre, le premier garde tout son texte ; objectif modifié sur un livre fermé
    await pg.click('#navLogo')
    await pg.wait_for_selector('.welcome .mgrid')
    await pg.click('.mgrid [data-open]:has-text("Les Heures bleues")')
    await pg.wait_for_function("P&&P.title==='Les Heures bleues'&&!document.querySelector('.welcome')")
    await pg.click('#navHome')
    await pg.wait_for_selector('.welcome .mrep')
    verifie('la carte « Reprendre » suit le dernier livre ouvert', 'Les Heures bleues' in await pg.inner_text('.mrep h2'))
    await pg.click('.mgrid [data-open]:has-text("Au-dessus du filet")')
    await pg.wait_for_function("P&&P.meta.demo===true&&!document.querySelector('.welcome')")
    verifie('aucun texte perdu en passant d’un livre à l’autre', await pg.evaluate(MOTS) == mots and await pg.evaluate("P.settings.goalDaily") == 750, await pg.evaluate(MOTS))
    autre = await pg.evaluate("projAll().then(l=>l.find(p=>p.title==='Les Heures bleues').id)")
    await pg.evaluate(f"localStorage.setItem('atelier-ouverts',JSON.stringify({{'{autre}':Date.now()+60000}}))")   # l'autre livre passe pour le plus récent, sans être ouvert
    await pg.click('#navHome')
    await pg.wait_for_selector('.welcome .mrep')
    await pg.click('#wobjB')
    await pg.fill('#woJ', '300')
    await pg.click('#woOk')
    await pg.wait_for_function("document.querySelector('#wobj')&&document.querySelector('#wobj').textContent.includes('/ 300')")
    o = await pg.evaluate(f"projGet('{autre}').then(p=>[p.settings.goalDaily,p.title,p.chapters.length])")
    verifie('crayon sur un livre fermé : seul son objectif change, le livre ouvert n’est pas touché', o[0] == 300 and o[1] == 'Les Heures bleues' and await pg.evaluate("P.settings.goalDaily") == 750 and await pg.evaluate(MOTS) == mots, o)

    # changer de livre PENDANT un enregistrement : aucune scène de l'autre livre ne doit disparaître (ancien défaut, corrigé)
    await pg.keyboard.press('Escape')
    demo = await pg.evaluate("P.id")
    r = await pg.evaluate(f"""(async()=>{{const s=allScenes()[2].s;s.html+='<p>Phrase ajoutée juste avant de changer de livre.</p>';touch();const a=saveNow(),b=openProject('{autre}');await a;await b;
      const etranger=[...SIG.keys()].filter(k=>!allScenes().some(x=>x.s.id===k)).length;
      for(let i=0;i<3;i++){{P.chapters[0].scenes[0].html+='<p>Une ligne dans l’autre livre.</p>';touch();await saveNow()}}
      const d=await projGet('{demo}'),o=await projGet('{autre}');
      return{{manquantes:d._missing,scenes:d.chapters.flatMap(c=>c.scenes).length,phrase:d.chapters.flatMap(c=>c.scenes)[2].html.includes('juste avant de changer de livre'),autre:o._missing,lignes:(o.chapters[0].scenes[0].html.match(/autre livre/g)||[]).length,etranger,sig:SIG_PID===P.id}}}})()""")
    verifie('changer de livre pendant un enregistrement : les deux livres gardent toutes leurs scènes', r == {'manquantes': 0, 'scenes': 5, 'phrase': True, 'autre': 0, 'lignes': 3, 'etranger': 0, 'sig': True}, r)
    await pg.evaluate(f"(async()=>{{await openProject('{demo}');const s=allScenes()[2].s;s.html=s.html.replace('<p>Phrase ajoutée juste avant de changer de livre.</p>','');touch();await saveNow()}})()")
    verifie('… et aucun message « scènes incomplètes »', not await pg.query_selector('.ov') and await pg.evaluate(MOTS) == mots, await pg.evaluate(MOTS))
    await pg.evaluate("accueil()")
    await pg.wait_for_selector('.welcome .mgrid')

    # thème depuis l'accueil, nouveau livre depuis la carte
    await pg.click('#wRegl')
    await pg.click('#wth [data-t=sepia]')
    verifie('Réglages de l’accueil : le thème change', await pg.evaluate("document.documentElement.dataset.theme") == 'sepia')
    await pg.click('#wth [data-t=light]')
    await pg.keyboard.press('Escape')
    await pg.click('#wnew')
    await pg.fill('#nt', 'Troisième')
    await pg.click('#nok')
    await pg.wait_for_function("P&&P.title==='Troisième'&&!document.querySelector('.welcome')")
    verifie('« Nouveau livre » : titre, genre, c’est tout', await pg.evaluate("projAll().then(l=>l.length)") == 3)

    # tableau de bord
    await pg.click('#navHome')
    await pg.wait_for_selector('.welcome .mgrid')
    await pg.click('.mgrid [data-open]:has-text("Au-dessus du filet")')
    await pg.wait_for_function("P&&P.meta.demo===true&&!document.querySelector('.welcome')")
    await pg.evaluate("PJ='apercu';go('projet')")
    await pg.wait_for_selector('.kpis')
    await pg.wait_for_timeout(1500)          # les chiffres finissent de défiler
    jour = await pg.evaluate("todayWords()")
    d = await pg.evaluate("""()=>({fil:$('#crumbs').innerText.replace(/\\n/g,' '),chiffres:$$('.kpis .kpi').map(k=>k.innerText.replace(/\\n+/g,' | ').replace(/\\u202f/g,' ')),cartes:$$('#pjb .card h3').map(h=>h.textContent),chapitres:$$('.chbars .r').map(r=>r.innerText.replace(/\\n+/g,' | ')),
      pri:$$('#view .btn.pri').length,etat:$('.etat').innerText.replace(/\\n/g,' '),copie:$('#bkp').innerText,recherche:$('#pal span').textContent,hauteurFil:$('#crumbs').getBoundingClientRect().height,barre:$('.topbar').scrollWidth<=$('.topbar').clientWidth+1,crayon:!!$('#kpiJ svg')})""")
    verifie('barre du haut : fil sur une ligne, recherche, état + objectif, copie de sécurité', d['fil'] == 'Au-dessus du filet › Tableau de bord' and d['hauteurFil'] <= 30 and d['barre'] and d['etat'] == f'Enregistré {jour} / 750 aujourd’hui' and d['copie'] == 'Copie de sécurité : jamais' and d['recherche'] == 'Chercher, aller à…', d)
    verifie('4 chiffres : mots du livre, mots du jour (crayon), série, chapitres et scènes', d['chiffres'][0] == f'{mots} | mots sur 70 000' and d['chiffres'][1] == f'{jour} / 750 | mots aujourd’hui' and d['chiffres'][2].endswith('d’écriture d’affilée') and d['chiffres'][3] == '3 · 5 | chapitres · scènes, aucune terminée' and d['crayon'], d['chiffres'])
    verifie('cartes : prochaines actions, étape en cours, avancement ; une seule action principale', d['cartes'] == ['Prochaines actions', 'Étape 2 : premier jet', 'Avancement du manuscrit'] and d['pri'] == 1, d['cartes'])
    verifie('avancement : une barre par chapitre, avec ses mots', d['chapitres'] == ['1. Le gymnase | 277 mots', '2. La convocation | 212 mots', '3. Le premier tournoi | 115 mots'], d['chapitres'])
    await pg.screenshot(path=sortie('v2-e2-tableau-de-bord.png'), full_page=False)
    await pg.click('.chbars .r >> nth=1')
    await pg.wait_for_selector('#ed')
    verifie('clic sur un chapitre : sa première scène s’ouvre', await pg.evaluate("chOf(CUR)&&P.chapters.indexOf(findScene(CUR).c)") == 1)
    await pg.evaluate("go('projet')")
    await pg.wait_for_selector('#pjb details.acc')
    await pg.click('#pjb details.acc summary')
    verifie('statut des scènes : toujours là, replié', await pg.evaluate("$$('#pjb .povstrip i').length") == 5 and await pg.is_visible('#pjb .povstrip'))
    await pg.click('#allSt')
    await pg.wait_for_timeout(200)
    verifie('« Voir toutes les étapes » mène à l’onglet Étapes', await pg.evaluate("PJ") == 'etapes')

    # fil d'Ariane : jamais sur deux lignes, même avec un titre très long et une fenêtre étroite
    await pg.evaluate("P.title='Un titre de roman vraiment très long qui n’en finit plus de s’allonger';buildShell();openScene(allScenes()[0].s.id)")
    for largeur in (1440, 1180, 1000, 820):
        await pg.set_viewport_size({'width': largeur, 'height': 900})
        await pg.wait_for_timeout(250)
        o = await pg.evaluate("(()=>{const c=$('#crumbs'),t=$('.topbar');return{ligne:c.getBoundingClientRect().height<=30&&t.getBoundingClientRect().height<=57,large:t.scrollWidth<=t.clientWidth+1,page:c.querySelector('[aria-current]').getBoundingClientRect().width>20}})()")
        verifie(f'fil d’Ariane sur une ligne à {largeur} px, titre long', all(o.values()), o)
    await pg.set_viewport_size({'width': 1440, 'height': 900})
    await pg.evaluate("P.title='Au-dessus du filet';buildShell();PJ='apercu';go('projet')")
    await pg.wait_for_timeout(300)

    # menu réduit : icônes avec libellé au survol, logo vers « Mes livres »
    await pg.click('#miniB')
    await pg.wait_for_timeout(300)
    r = await pg.evaluate("({icones:$$('.nav .ni>svg').filter(e=>e.getClientRects().length).length,noms:$$('.nav .ni').every(b=>b.getAttribute('aria-label')&&b.dataset.tip),logo:!!$('#navLogo').getClientRects().length,titre:$('#ptitle').getClientRects().length})")
    verifie('menu réduit : icônes nommées, logo « Mes livres »', r['icones'] >= 12 and r['noms'] and r['logo'] and r['titre'] == 0, r)
    await pg.click('#navLogo')
    await pg.wait_for_selector('.welcome .mgrid')
    await pg.click('.mgrid [data-open]:has-text("Au-dessus du filet")')
    await pg.wait_for_function("!document.querySelector('.welcome')")
    await pg.click('#miniB')

    # téléphone
    tel = await (await b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2)).new_page()
    ecoute(tel, erreurs)
    await tel.goto(URL)
    await tel.wait_for_timeout(900)
    await tel.evaluate("kvSet('tourDone',1)")
    await tel.click('#wdemo')
    await tel.wait_for_selector('.kpis')
    o = await tel.evaluate("({page:document.documentElement.scrollWidth<=innerWidth+1,chiffres:$$('.kpis .kpi').length,colonnes:getComputedStyle($('.kpis')).gridTemplateColumns.split(' ').length,titre:$('#crumbs [aria-current]').textContent})")
    verifie('téléphone : tableau de bord sans débordement, chiffres sur 2 colonnes', o == {'page': True, 'chiffres': 4, 'colonnes': 2, 'titre': 'Tableau de bord'}, o)
    await tel.wait_for_timeout(1500)
    await tel.screenshot(path=sortie('v2-e2-tel-tableau-de-bord.png'))
    await tel.click('#tabbar [data-tb=plus]')      # téléphone : « Mes livres » est dans la feuille « Plus »
    await tel.wait_for_timeout(350)
    await tel.screenshot(path=sortie('v2-e2-tel-menu.png'))
    await tel.click('.feuille button:has-text("Mes livres")')
    await tel.wait_for_selector('.welcome .mgrid')
    o = await tel.evaluate("({page:$('.welcome').scrollWidth<=innerWidth+1,colonnes:getComputedStyle($('.mgrid')).gridTemplateColumns.split(' ').length})")
    verifie('téléphone : « Mes livres » sans débordement, livres sur 2 colonnes', o == {'page': True, 'colonnes': 2}, o)
    await tel.wait_for_timeout(500)
    verifie('téléphone : la feuille se referme en allant à « Mes livres »', not await tel.query_selector('.feuille-ov'))
    await tel.screenshot(path=sortie('v2-e2-tel-mes-livres.png'))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:4] or '')


lance(principal)
