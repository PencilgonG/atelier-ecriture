"""Manuscrit v2 : mode « Écrire » (page centrée, 6 outils + Plus, classeur et fiche repliables, concentration) et mode « Réviser »
(classeur, fiche de scène, remarques numérotées, ‹ ›, F8 / Maj+F8) ; rail d'icônes nommées ; aucune coupure de mots ; aucun texte perdu."""
import re
from commun import *

TEXTE_SCENE = "curS().html"


async def principal(p, b):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
    pg = await ctx.new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(900)
    await ouvre_demo(pg, 'manuscrit')
    await pg.wait_for_selector('#ed')
    await pg.wait_for_timeout(1500)
    await pg.evaluate('flushEd()')            # même écriture du texte avant et après (espaces insécables)
    avant = await pg.evaluate(TEXTE_SCENE)
    mots = await pg.evaluate("totalWords()")

    # ---------- mode Écrire ----------
    e = await pg.evaluate("""()=>{const v=q=>!!document.querySelector(q)&&document.querySelector(q).getClientRects().length>0,ed=$('#ed').getBoundingClientRect(),col=$('#edcol').getBoundingClientRect(),t=$('#edtools').getBoundingClientRect();
      return{mode:MS.mode,seg:$('#msSeg .on').textContent,classeur:v('.binder'),fiche:v('.insp'),centre:Math.abs((ed.left+ed.right)/2-(col.left+col.right)/2)<8,barreCentree:Math.abs((t.left+t.right)/2-(col.left+col.right)/2)<8,
        outils:$$('#edtools button').map(x=>x.getAttribute('aria-label')||x.textContent.trim()),cesure:getComputedStyle($('#ed')).hyphens,surlignes:[...CSS.highlights.keys()].filter(k=>!/spell|gram|doute/.test(k)).length,reperes:$$('.rqm').length}}""")
    verifie('Écrire : page centrée, classeur et fiche repliés', e['mode'] == 'ecrire' and e['seg'] == 'Écrire' and not e['classeur'] and not e['fiche'] and e['centre'] and e['barreCentree'], e)
    verifie('barre de 6 outils + Plus', [x.split(' · ')[0] for x in e['outils']] == ['Gras', 'Italique', 'Tiret de dialogue', 'Guillemets français', 'Commenter le passage sélectionné', 'Annuler', 'Plus d’outils'], e['outils'])
    verifie('pas de coupure des mots dans l’éditeur ; aucun surlignage de style ni repère en écrivant', e['cesure'] in ('none', 'manual') and e['surlignes'] == 0 and e['reperes'] == 0, e)
    fil = await pg.evaluate("({fil:$('#crumbs').innerText.replace(/\\n/g,' '),h:$('#crumbs').getBoundingClientRect().height,barre:$('.topbar').scrollWidth<=$('.topbar').clientWidth+1,cache:['#pal','#spr','#qn','#bkp'].every(q=>!$(q).getClientRects().length)})")
    verifie('barre du haut : Classeur, fil sur une ligne, Écrire / Réviser, état, concentration, Fiche de scène', fil['fil'] == 'Au-dessus du filet › Le gymnase › Le créneau volé' and fil['h'] <= 30 and fil['barre'] and fil['cache'] and all([await pg.is_visible(q) for q in ('#tgB', '#msSeg', '#savestate', '#focusBtn', '#tgI')]), fil)
    await pg.screenshot(path=sortie('v2-e3-ecrire.png'))

    # Plus : tout ce qui était dans l'ancienne barre s'y retrouve
    await pg.click('#plusB')
    plus = await pg.evaluate("$$('.menu button').map(b=>b.textContent.split(' · ')[0])")
    attendu = ['Rétablir', 'Centrer le paragraphe', 'Citation, lettre, message', 'Séparateur de scène (* * *)', 'Insérer une image', 'Note de bas de page', 'Synonymes du mot sous le curseur', 'Enregistrer une version', 'Versions de la scène',
               'Rechercher et remplacer', 'Corriger la typographie', 'Écouter la scène à voix haute', 'Relecture guidée, point par point', 'Surlignage dans le texte…', 'Sprint d’écriture', 'Note rapide']
    verifie('menu Plus : aucun outil supprimé', plus == attendu, plus)
    await pg.screenshot(path=sortie('v2-e3-plus.png'))
    await pg.keyboard.press('Escape')
    await pg.mouse.click(700, 500)

    # tiret de dialogue et guillemets, à l'endroit du curseur
    await pg.evaluate("(()=>{const ed=$('#ed'),p=document.createElement('p');p.innerHTML='<br>';ed.appendChild(p);const r=document.createRange();r.setStart(p,0);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);ed.focus()})()")
    await pg.click('#tirB')
    await pg.keyboard.type('Tu viens ? demanda-t-elle. ')
    await pg.click('#guiB')
    await pg.keyboard.type('Jamais')
    await pg.wait_for_timeout(300)
    der = await pg.evaluate("$('#ed').lastElementChild.textContent")
    verifie('tiret de dialogue et guillemets français insérés au curseur', re.match(r'^—[\u00a0 ]Tu viens', der) and re.search(r'«[\u00a0 ]Jamais[\u00a0 ]»', der), repr(der))
    await pg.evaluate("$('#ed').lastElementChild.remove();onEdInput();flushEd()")
    await pg.wait_for_timeout(300)
    verifie('le texte de la scène est intact', await pg.evaluate(TEXTE_SCENE) == avant)

    # classeur et fiche : repliables, et retenus
    await pg.click('#tgB')
    await pg.click('#tgI')
    await pg.wait_for_timeout(200)
    verifie('Classeur et Fiche de scène s’ouvrent d’un clic', await pg.is_visible('.binder #tree') and await pg.is_visible('.insp #ipane') and await pg.evaluate("$('#tgB').getAttribute('aria-pressed')==='true'&&$$('#itabs button').map(b=>b.textContent.replace(/\\s+/g,' ').trim()).join('|').startsWith('Scène|Remarques')"))
    await pg.click('#tgI')
    await pg.reload()
    await pg.wait_for_selector('#ed')
    verifie('après rechargement : même mode, mêmes panneaux', await pg.evaluate("MS.mode") == 'ecrire' and await pg.is_visible('.binder #tree') and not await pg.is_visible('.insp'))
    await pg.click('#tgB')

    # pied : scène suivante / précédente
    await pg.click('#scN')
    await pg.wait_for_timeout(400)
    s2 = await pg.evaluate("allScenes().findIndex(x=>x.s.id===CUR)")
    await pg.click('#scP')
    await pg.wait_for_timeout(400)
    verifie('pied de page : scène suivante puis précédente', s2 == 1 and await pg.evaluate("allScenes().findIndex(x=>x.s.id===CUR)") == 0 and not await pg.is_visible('#scP'))

    # rail d'icônes : nom au survol et au focus clavier, aria-label, menu de la famille
    r = await pg.evaluate("$$('#navr .rb').map(b=>[b.getAttribute('aria-label'),b.dataset.tip,!!b.querySelector('svg'),b.textContent.trim()])")
    verifie('rail : 6 icônes, chacune avec aria-label et libellé', len(r) == 6 and all(x[0] and x[0] == x[1] and x[2] and not x[3] for x in r) and r[2][0].startswith('Construire : personnages') and await pg.evaluate("$('#navLogo').getAttribute('aria-label')") == 'Mes livres', r)
    await pg.hover('#navr [data-grp=Construire]')
    await pg.wait_for_timeout(250)
    tip = await pg.evaluate("({t:$('#tip').textContent,v:!$('#tip').classList.contains('hidden'),droite:$('#tip').getBoundingClientRect().left>=$('#navr').getBoundingClientRect().right-12})")
    verifie('libellé au survol, à droite de l’icône', tip['v'] and tip['t'].startswith('Construire : personnages') and tip['droite'], tip)
    await pg.screenshot(path=sortie('v2-e3-rail.png'), clip={'x': 0, 'y': 0, 'width': 720, 'height': 380})
    await pg.mouse.move(700, 500)
    await pg.evaluate("$('#navLogo').focus()")
    for _ in range(8):
        await pg.keyboard.press('Tab')
        if await pg.evaluate("document.activeElement.dataset.grp==='Construire'"):
            break
    tip = await pg.evaluate("({t:$('#tip').textContent,v:!$('#tip').classList.contains('hidden'),focus:document.activeElement.dataset.grp})")
    verifie('libellé au focus clavier', tip['focus'] == 'Construire' and tip['v'] and tip['t'].startswith('Construire : personnages'), tip)
    await pg.keyboard.press('Enter')
    await pg.wait_for_selector('.menu')
    verifie('la famille ouvre le menu de ses pages', await pg.evaluate("$$('.menu button').map(b=>b.textContent)") == ['Personnages', 'Relations', 'Univers', 'Chronologie', 'Structure et intrigue'])
    await pg.click('.menu button:has-text("Univers")')
    await pg.wait_for_timeout(300)
    verifie('… et y mène ; hors du manuscrit le menu complet revient', await pg.evaluate("VIEW") == 'univers' and await pg.is_visible('#navl') and not await pg.is_visible('#navr') and await pg.is_visible('#pal'))
    await pg.click('.nav [data-v=manuscrit]:visible')
    await pg.wait_for_selector('#ed')

    # ---------- mode Réviser ----------
    await pg.click('#msSeg [data-m=reviser]')
    await pg.wait_for_function("RQL.length>0&&document.querySelectorAll('.rqm').length===RQL.length", timeout=20000)
    v = await pg.evaluate("""()=>({mode:MS.mode,classeur:!!$('.binder').getClientRects().length,fiche:!!$('.insp').getClientRects().length,onglets:$$('#itabs button').map(b=>b.textContent.replace(/\\s+/g,' ').trim()),n:RQL.length,
      liste:$$('.rqi').length,numeros:$$('.rqi .rqn').map(x=>+x.textContent),reperes:$$('.rqm').map(x=>+x.textContent),entete:$('#crumb').textContent,titre:$('#rqT').textContent,outils:!$('#edtools').getClientRects().length,
      badges:$$('.rqi .bdg').every(x=>x.querySelector('i').textContent.trim()&&x.querySelector('.l').textContent.trim()),versions:!!$('#versB'),surlignes:[...CSS.highlights.keys()].length})""")
    n = v['n']
    verifie('Réviser : classeur, fiche de scène, onglets Scène · Remarques · Commentaires, bouton Versions', v['mode'] == 'reviser' and v['classeur'] and v['fiche'] and v['onglets'] == ['Scène', f'Remarques · {n}', 'Commentaires · 1'] and v['versions'] and v['outils'], v)
    verifie('remarques numérotées : même nombre dans la liste, dans le texte et dans l’en-tête', n > 3 and v['liste'] == n and v['numeros'] == list(range(1, n + 1)) and v['reperes'] == list(range(1, n + 1)) and v['entete'].endswith(f'· {n} remarques') and v['titre'] == f'{n} remarques' and v['badges'] and v['surlignes'] >= 3, v)
    ordre = await pg.evaluate("RQL.every((h,k)=>!k||RQL[k-1].i.p<h.i.p||RQL[k-1].i.p===h.i.p&&RQL[k-1].i.s<=h.i.s)")
    verifie('… dans l’ordre du texte', ordre)

    await pg.keyboard.press('F8')
    await pg.wait_for_timeout(500)
    f1 = await pg.evaluate("({t:$('#rqT').textContent,on:$$('.rqi.on .rqn').map(x=>x.textContent),rep:$$('.rqm.on').map(x=>x.textContent),sel:getSelection().toString(),mot:RQL[0].mot,act:!!$('.rqi.on [data-rqv]')&&!!$('.rqi.on [data-rqi]')})")
    verifie('F8 : première remarque, montrée dans la liste et dans le texte', f1['t'] == f'Remarque 1 sur {n}' and f1['on'] == ['1'] and f1['rep'] == ['1'] and f1['sel'] == f1['mot'] and f1['act'], f1)
    await pg.keyboard.press('F8')
    await pg.keyboard.press('F8')
    await pg.wait_for_timeout(500)
    verifie('F8 encore : remarque 3', await pg.inner_text('#rqT') == f'Remarque 3 sur {n}')
    await pg.keyboard.press('Shift+F8')
    await pg.wait_for_timeout(400)
    verifie('Maj+F8 : remarque précédente', await pg.inner_text('#rqT') == f'Remarque 2 sur {n}')
    await pg.click('#rqN')
    await pg.wait_for_timeout(300)
    await pg.click('#rqP')
    await pg.click('#rqP')
    await pg.wait_for_timeout(400)
    verifie('boutons ‹ et › : même chose', await pg.inner_text('#rqT') == f'Remarque 1 sur {n}')
    await pg.keyboard.press('Shift+F8')
    await pg.wait_for_timeout(400)
    verifie('Maj+F8 sur la première : on passe à la dernière', await pg.inner_text('#rqT') == f'Remarque {n} sur {n}')
    await pg.screenshot(path=sortie('v2-e3-reviser.png'))

    # clic sur un repère, « Voir dans le texte », « Ignorer »
    await pg.click('.rqm >> nth=3')
    await pg.wait_for_timeout(500)
    verifie('clic sur un repère du texte : la remarque 4 s’ouvre dans la fiche', await pg.inner_text('#rqT') == f'Remarque 4 sur {n}' and await pg.evaluate("$('.rqi.on .rqn').textContent") == '4')
    await pg.click('.rqi.on [data-rqv]')
    await pg.wait_for_timeout(500)
    vis = await pg.evaluate("(()=>{const r=RQL[3].r.getBoundingClientRect(),s=$('#edscroll').getBoundingClientRect();return r.top>s.top&&r.bottom<s.bottom&&getSelection().toString()===RQL[3].mot})()")
    verifie('« Voir dans le texte » : le passage est à l’écran et sélectionné', vis)
    cle = await pg.evaluate("RQL[3].key")
    await pg.click('.rqi.on [data-rqi]')
    await pg.wait_for_function(f"RQL.length==={n - 1}&&document.querySelectorAll('.rqm').length==={n - 1}", timeout=15000)
    verifie('« Ignorer » : une remarque de moins, le texte ne change pas', await pg.evaluate(f"curS().ign.includes({cle!r})") and await pg.evaluate(TEXTE_SCENE) == avant and await pg.evaluate("$('#crumb').textContent.endsWith('· %d remarques')" % (n - 1)))

    # une faute certaine, corrigée depuis la fiche
    await pg.evaluate("(()=>{const ed=$('#ed'),p=document.createElement('p');p.textContent='Les enfant sont partis hier.';ed.appendChild(p);onEdInput()})()")
    await pg.wait_for_function("RQL.some(h=>h.mot==='enfant'&&(h.i.fix||[]).length)", timeout=30000)
    k = await pg.evaluate("RQL.findIndex(h=>h.mot==='enfant')")
    await pg.evaluate(f"rqVa({k})")
    await pg.wait_for_selector('#rqF [data-fx]', timeout=15000)
    prop = await pg.inner_text('#rqF [data-fx] >> nth=0')
    await pg.click('#rqF [data-fx] >> nth=0')
    await pg.wait_for_function("$('#ed').lastElementChild.textContent.includes('enfants')", timeout=15000)
    verifie('correction proposée dans la fiche et appliquée d’un clic', prop == 'enfants' and await pg.evaluate("$('#ed').lastElementChild.textContent") == 'Les enfants sont partis hier.', prop)
    await pg.evaluate("$('#ed').lastElementChild.remove();onEdInput();flushEd()")
    await pg.wait_for_timeout(500)

    # les anciens outils de l'onglet Relecture sont repliés sous les remarques ; Versions ; commentaires
    await pg.click('#rqOut summary')
    await pg.wait_for_selector('#rvGo')
    o = await pg.inner_text('#rqOutB')
    verifie('mesures et outils de la scène : repliés, complets', all(x in o for x in ('Indice de style', 'Relecture guidée', 'Écouter', 'Typographie', 'mots par phrase', 'Tout surligner', 'Les cinq sens', 'analyse complète')), o[:80])
    await pg.click('#versB')
    await pg.wait_for_timeout(200)
    verifie('bouton Versions : les versions de la scène', await pg.evaluate("ITAB") == 'versions' and 'Versions' in await pg.inner_text('#itabs'))
    await pg.click('#itabs [data-t=comments]')
    await pg.wait_for_timeout(200)
    verifie('onglet Commentaires', await pg.evaluate("$$('#ipane .cmt').length") == 1)

    # concentration, puis retour en mode Écrire : rien n'a bougé dans le texte
    await pg.click('#focusBtn')
    await pg.wait_for_timeout(400)
    verifie('mode concentration : il ne reste que la page', await pg.evaluate("document.body.classList.contains('focus')&&['.nav','.topbar','.binder','.insp','#edtools'].every(q=>!$(q).getClientRects().length)&&!$('.rqm')"))
    await pg.keyboard.press('Escape')
    await pg.wait_for_timeout(300)
    await pg.click('#msSeg [data-m=ecrire]')
    await pg.wait_for_timeout(600)
    fin = await pg.evaluate("({mode:MS.mode,reperes:$$('.rqm').length,surlignes:[...CSS.highlights.keys()].filter(k=>!/spell|gram|doute/.test(k)).length,entete:$('#crumb').textContent})")
    verifie('retour à Écrire : plus de repères ni de surlignage de style', fin['mode'] == 'ecrire' and fin['reperes'] == 0 and fin['surlignes'] == 0 and 'remarque' not in fin['entete'], fin)
    await pg.keyboard.press('F8')
    await pg.wait_for_function("MS.mode==='reviser'&&!!document.querySelector('.rqi.on')", timeout=15000)
    verifie('F8 depuis Écrire : passe en Réviser, à la première remarque', await pg.inner_text('#rqT') == f'Remarque 1 sur {n - 1}')
    await pg.click('#msSeg [data-m=ecrire]')
    await pg.evaluate("curS().ign=[];flushEd();saveNow()")
    await pg.wait_for_timeout(500)
    verifie('aucun texte perdu : scène et nombre de mots identiques', await pg.evaluate(TEXTE_SCENE) == avant and await pg.evaluate("totalWords()") == mots, await pg.evaluate("totalWords()"))

    # téléphone : la page n'est pas écrasée par le rail
    tel = await (await b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2, service_workers='block')).new_page()
    ecoute(tel, erreurs)
    await tel.goto(URL)
    await tel.wait_for_timeout(900)
    await tel.evaluate("kvSet('tourDone',1)")
    await tel.click('#wdemo')
    await tel.wait_for_selector('.kpis')
    await tel.evaluate("go('manuscrit')")
    await tel.wait_for_selector('#ed')
    await tel.wait_for_timeout(800)
    o = await tel.evaluate("({page:document.documentElement.scrollWidth<=innerWidth+1,large:$('#ed').getBoundingClientRect().width>300,ecrire:$('#ms').classList.contains('mode-ecrire')})")
    verifie('téléphone : page pleine largeur, toujours en mode Écrire', o == {'page': True, 'large': True, 'ecrire': True}, o)
    await tel.screenshot(path=sortie('v2-e3-tel-ecrire.png'))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:4] or '')


lance(principal)
