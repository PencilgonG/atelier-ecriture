"""Téléphone v2 : onglets en bas (Écrire, Construire, Relire, Plus), feuille du classeur qui monte du bas, barre d'outils au-dessus du clavier
(et son repli « en haut »), écran « Relire » honnête, titre au centre ; rien ne déborde ; aucun texte perdu."""
from commun import *

L, H = 390, 800


async def principal(p, b):
    ctx = await b.new_context(viewport={'width': L, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=2, service_workers='block')
    pg = await ctx.new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(900)
    await pg.evaluate("kvSet('tourDone',1)")
    await pg.tap('#wdemo')
    await pg.wait_for_selector('.kpis')
    mots = await pg.evaluate("totalWords()")

    # onglets en bas
    t = await pg.evaluate("""()=>{const b=$('#tabbar'),r=b.getBoundingClientRect();return{onglets:$$('#tabbar button').map(x=>x.textContent),bas:Math.abs(r.bottom-innerHeight)<2,actif:$$('#tabbar [aria-current=page]').map(x=>x.textContent),
      menu:!!$('.nav').getClientRects().length,pastille:$$('#tabbar [data-tb=relire] *').some(e=>e.tagName!=='svg'&&e.tagName!=='path'&&e.tagName!=='SPAN'),titre:$('#ttl').innerText.replace(/\\n/g,' | '),page:document.documentElement.scrollWidth<=innerWidth+1}}""")
    verifie('quatre onglets en bas : Écrire, Construire, Relire, Plus ; plus de menu latéral', t['onglets'] == ['Écrire', 'Construire', 'Relire', 'Plus'] and t['bas'] and not t['menu'] and t['page'], t)
    verifie('tableau de bord : onglet « Plus » actif, titre au centre', t['actif'] == ['Plus'] and t['titre'] == 'Tableau de bord | Au-dessus du filet', t)
    verifie('aucune pastille sur l’icône Relire', not t['pastille'])

    # Écrire : la page, la ligne des mots, la barre d'outils en bas
    await pg.tap('#tabbar [data-tb=ecrire]')
    await pg.wait_for_selector('#ed')
    await pg.wait_for_timeout(800)
    e = await pg.evaluate("""()=>{const o=$('#edtools').getBoundingClientRect(),f=$('#edfoot').getBoundingClientRect(),tb=$('#tabbar').getBoundingClientRect(),ed=$('#edscroll').getBoundingClientRect();
      return{actif:$$('#tabbar [aria-current=page]').map(x=>x.textContent),titre:$('#ttl').innerText.replace(/\\n/g,' | '),outils:$$('#edtools button').filter(x=>x.getClientRects().length).map(x=>(x.getAttribute('aria-label')||'').split(' · ')[0]),
        ordre:ed.bottom<=f.top+1&&f.bottom<=o.top+1&&o.bottom<=tb.top+1,pied:$('#edfoot').innerText.replace(/\\s+/g,' ').trim(),mode:$('#ms').className,caches:['#msSeg','#tgB','#tgI','#crumbs','.binder','.insp'].every(q=>!$(q)||!$(q).getClientRects().length),page:document.documentElement.scrollWidth<=innerWidth+1}}""")
    verifie('Écrire : titre de la scène, chapitre et rang, onglet actif', e['actif'] == ['Écrire'] and e['titre'] == 'Le créneau volé | Chap. 1 · scène 1 sur 2', e)
    verifie('page, puis ligne des mots, puis barre de 6 outils + Plus, puis onglets', e['ordre'] and e['outils'] == ['Gras', 'Italique', 'Tiret de dialogue', 'Guillemets français', 'Commenter le passage sélectionné', 'Annuler', 'Plus d’outils'] and e['pied'] == '159 mots · scène 0 / 500 aujourd’hui' and e['caches'] and e['page'] and 'mode-ecrire' in e['mode'], e)
    await pg.screenshot(path=sortie('v2-e5-ecrire.png'))

    # clavier ouvert : la hauteur visible diminue ; la barre reste juste au-dessus du clavier, les onglets s'effacent
    await pg.tap('#ed p')
    await pg.set_viewport_size({'width': L, 'height': 470})
    await pg.wait_for_timeout(500)
    c = await pg.evaluate("""()=>{const o=$('#edtools').getBoundingClientRect();return{classe:document.documentElement.classList.contains('clavier'),vvh:getComputedStyle(document.documentElement).getPropertyValue('--vvh').trim(),barreEnBas:Math.abs(o.bottom-innerHeight)<2&&o.top>innerHeight-70,
      onglets:!!$('#tabbar').getClientRects().length,texte:$('#edscroll').getBoundingClientRect().height>200,haut:$('.topbar').getBoundingClientRect().top===0}}""")
    verifie('clavier ouvert : barre d’outils collée au-dessus du clavier, onglets masqués, texte visible', c == {'classe': True, 'vvh': '470px', 'barreEnBas': True, 'onglets': False, 'texte': True, 'haut': True}, c)
    await pg.screenshot(path=sortie('v2-e5-clavier.png'))
    await pg.keyboard.type(' Encore.')
    await pg.tap('[data-cmd=bold]')
    await pg.keyboard.type('Fort')
    await pg.wait_for_timeout(300)
    verifie('on écrit et on met en gras depuis cette barre', await pg.evaluate("$('#ed').innerHTML.includes('<b>Fort</b>')||$('#ed').innerHTML.includes('<strong>Fort</strong>')||/font-weight/.test($('#ed').innerHTML)"))
    await pg.evaluate("document.execCommand('undo');document.execCommand('undo');document.execCommand('undo')")
    await pg.set_viewport_size({'width': L, 'height': H})
    await pg.wait_for_timeout(400)
    verifie('clavier fermé : les onglets reviennent', await pg.is_visible('#tabbar') and not await pg.evaluate("document.documentElement.classList.contains('clavier')"))
    await pg.evaluate("(()=>{const s=curS(),ed=$('#ed');const m=ed.innerHTML.match(/ Encore\\.|Fort/);if(m){ed.innerHTML=ed.innerHTML.replace(/ Encore\\./,'').replace(/<(b|strong)>Fort<\\/(b|strong)>/,'').replace(/Fort/,'');onEdInput()}flushEd()})()")

    # repli : barre en haut de la page
    await pg.evaluate("P.settings.barreHaut=true;applyEdStyle()")
    await pg.wait_for_timeout(200)
    r = await pg.evaluate("(()=>{const o=$('#edtools').getBoundingClientRect(),t=$('.topbar').getBoundingClientRect(),ed=$('#edscroll').getBoundingClientRect();return o.top>=t.bottom-1&&o.bottom<=ed.top+1})()")
    verifie('réglage de repli : la barre d’outils passe en haut de la page', r)
    await pg.evaluate("P.settings.barreHaut=false;applyEdStyle()")

    # feuille du classeur
    await pg.tap('#navB')
    await pg.wait_for_selector('.feuille #tree')
    await pg.wait_for_timeout(400)
    f = await pg.evaluate("""()=>{const s=$('.feuille').getBoundingClientRect(),tb=$('#tabbar').getBoundingClientRect();return{titre:$('.feuille h2').textContent,sous:$('.feuille .fh .small').textContent.replace(/\\u202f/g,' '),pills:$$('#fSeg button').map(b=>b.textContent+(b.classList.contains('on')?'*':'')),
      scenes:$$('.feuille [data-sc]').length,chapitres:$$('.feuille [data-ch]').length,bas:Math.abs(s.bottom-tb.top)<2,monte:s.top>40&&s.top<innerHeight*.3,arrondi:getComputedStyle($('.feuille')).borderTopLeftRadius,onglets:!!$('#tabbar').getClientRects().length,
      legende:$('.flegende')?$('.flegende').textContent:'',plus:$('#fSc').textContent.trim(),choisie:$('.feuille .trow.sel .nm').textContent}}""")
    verifie('☰ ouvre la feuille du classeur, qui monte du bas au-dessus des onglets', f['titre'] == 'Au-dessus du filet' and f['sous'] == f'{mots} mots · 3 chapitres · 5 scènes' and f['pills'] == ['Classeur*', 'Fiche de scène', 'Notes'] and f['scenes'] == 5 and f['chapitres'] == 3 and f['bas'] and f['monte'] and f['arrondi'] == '20px' and f['onglets'] and f['plus'] == 'Scène', f)
    verifie('scène en cours repérée, légende des points de vue', f['choisie'].startswith('Le créneau') and 'Point de vue de Inès' in f['legende'] and 'de Noah' in f['legende'], f['legende'])
    await pg.screenshot(path=sortie('v2-e5-classeur.png'))
    await pg.tap('#fSeg [data-k=fiche]')
    await pg.wait_for_selector('.feuille #ipane')
    verifie('Fiche de scène dans la feuille : résumé, statut, point de vue', await pg.is_visible('.feuille #ipane textarea') and 'Statut' in await pg.inner_text('.feuille #ipane'))
    await pg.screenshot(path=sortie('v2-e5-fiche.png'))
    await pg.tap('#fSeg [data-k=notes]')
    await pg.wait_for_selector('.feuille #sn')
    await pg.fill('.feuille #sn', 'Vérifier l’heure du créneau.')
    await pg.wait_for_timeout(300)
    verifie('Notes de la scène dans la feuille : enregistrées', await pg.evaluate("curS().notes") == 'Vérifier l’heure du créneau.')
    await pg.tap('#fSeg [data-k=classeur]')
    await pg.wait_for_selector('.feuille #tree')
    await pg.tap('.feuille [data-sc] >> nth=1')
    await pg.wait_for_timeout(500)
    verifie('toucher une scène : elle s’ouvre et la feuille se referme ; les panneaux sont revenus à leur place', not await pg.query_selector('.feuille-ov') and await pg.evaluate("$('#ttl b').textContent") == 'Deux équipes, un terrain' and await pg.evaluate("!!$('.binder #tree')&&!!$('.insp #ipane')&&!!$('.insp #itabs')"))
    await pg.tap('#navB')
    await pg.wait_for_selector('.feuille #tree')
    await pg.tap('.fpoignee')
    await pg.wait_for_timeout(200)
    verifie('la poignée referme la feuille', not await pg.query_selector('.feuille-ov') and await pg.evaluate("!!$('.binder #tree')"))
    await pg.tap('#navB')
    await pg.tap('#fSc')
    await pg.wait_for_timeout(500)
    verifie('« + Scène » ajoute une scène au chapitre en cours', await pg.evaluate("allScenes().length") == 6 and await pg.evaluate("chOf(CUR).scenes.length") == 3)
    await pg.evaluate("(()=>{const c=chOf(CUR);c.scenes=c.scenes.filter(s=>s.id!==CUR);CUR=c.scenes[0].id;touch();rerender()})()")

    # Construire, Plus
    await pg.tap('#tabbar [data-tb=construire]')
    await pg.wait_for_selector('.feuille .flist')
    verifie('Construire : personnages, relations, univers, chronologie, structure', await pg.evaluate("$$('.flist button').map(b=>b.textContent)") == ['Personnages', 'Relations', 'Univers', 'Chronologie', 'Structure et intrigue'])
    await pg.tap('.flist button:has-text("Personnages")')
    await pg.wait_for_timeout(400)
    verifie('… on y va, l’onglet Construire devient actif', await pg.evaluate("VIEW") == 'personnages' and await pg.evaluate("$('#tabbar [aria-current=page]').textContent") == 'Construire' and await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    await pg.tap('#tabbar [data-tb=plus]')
    await pg.wait_for_selector('.feuille .flist')
    plus = await pg.evaluate("$$('.flist button').map(b=>b.textContent)")
    verifie('Plus : tout le reste (rien n’a disparu)', plus == ['Tableau de bord', 'Tableau de liège', 'Notes et idées', 'Progression', 'Export et import', 'Couverture', 'Réglages', 'Chercher dans le livre', 'Mes livres'], plus)
    await pg.screenshot(path=sortie('v2-e5-plus.png'))
    await pg.tap('.flist button:has-text("Réglages")')
    await pg.wait_for_timeout(400)
    verifie('Réglages : le repli de la barre d’outils y est proposé', await pg.evaluate("VIEW") == 'reglages' and await pg.query_selector('[data-s=barreHaut]') is not None)

    # Relire
    await pg.tap('#tabbar [data-tb=relire]')
    await pg.wait_for_selector('.telrel')
    r = await pg.evaluate("({titre:$('.telrel h2').textContent,texte:$('.telrel').innerText,pri:$$('#view .btn.pri').map(b=>b.textContent),actif:$('#tabbar [aria-current=page]').textContent,page:document.documentElement.scrollWidth<=innerWidth+1})")
    verifie('Relire : « Relecture complète sur ordinateur », une seule action principale', r['titre'] == 'Relecture complète sur ordinateur' and 'ne tourne en entier que sur ton ordinateur' in r['texte'] and 'Ouvre « Au-dessus du filet » sur ton ordinateur' in r['texte'] and r['pri'] == ['Revenir à l’écriture'] and r['actif'] == 'Relire' and r['page'], r)
    await pg.screenshot(path=sortie('v2-e5-relire.png'))
    await pg.tap('#telRel')
    await pg.wait_for_selector('#anav', timeout=20000)
    await pg.wait_for_timeout(1500)
    verifie('la relecture simplifiée reste accessible sur le téléphone, sans débordement', await pg.evaluate("VIEW==='analyse'&&!!$('#abody')&&$('#view .view').scrollWidth<=innerWidth+1"))
    await pg.evaluate("AN.tel=false;go('analyse')")
    await pg.wait_for_selector('.telrel')
    await pg.tap('#telEc')
    await pg.wait_for_selector('#ed')
    verifie('« Revenir à l’écriture » rouvre le manuscrit', await pg.evaluate("VIEW") == 'manuscrit')

    # toutes les vues tiennent dans l'écran, avec les onglets
    larges = []
    for v in ['projet', 'manuscrit', 'plan', 'notes', 'personnages', 'relations', 'univers', 'chronologie', 'structure', 'stats', 'export', 'reglages']:
        await pg.evaluate(f"go('{v}')")
        await pg.wait_for_timeout(300)
        if not await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1&&$('#tabbar').getBoundingClientRect().bottom<=innerHeight+1&&$('.main').getBoundingClientRect().height<=innerHeight+1"):
            larges.append(v)
    verifie('aucune vue ne déborde de l’écran', not larges, larges)
    await pg.evaluate("flushEd();saveNow()")
    await pg.wait_for_timeout(400)
    verifie('aucun mot perdu', await pg.evaluate("totalWords()") == mots, await pg.evaluate("totalWords()"))

    # ordinateur : ni onglets ni feuille
    pc = await (await b.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')).new_page()
    ecoute(pc, erreurs)
    await pc.goto(URL)
    await pc.wait_for_timeout(900)
    await ouvre_demo(pc)
    verifie('sur ordinateur : pas d’onglets en bas, menu à gauche', not await pc.is_visible('#tabbar') and await pc.is_visible('.nav') and not await pc.is_visible('#ttl'))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:4] or '')


lance(principal)
