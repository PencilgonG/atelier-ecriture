"""Relecture v2 : colonne des 4 familles avec compteurs, vue d'ensemble (résumé, « Par où commencer », Corriger : fautes certaines / « À vérifier »,
variantes avec Harmoniser / Garder les deux, ligne verte, mesures sans norme). Tout ce qui est affiché vient du moteur ; aucun texte perdu."""
from commun import *

# un texte naturel avec : une faute sûre (accord), un doute du correcteur, deux graphies d'un même mot, un cliché
AJOUT = """(()=>{const S=allScenes();
  S[0].s.html+='<p>Les enfant sont partis avec la clef du gymnase.</p>';
  S[2].s.html+='<p>Elle chercha la clé dans son sac, puis une autre clé sous le banc.</p>';
  touch()})()"""
PRET = "AN.R&&AN.gl&&AN.coh&&AN.coh.key===AN.key&&!!document.querySelector('#abody .relh')"


async def principal(p, b):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
    pg = await ctx.new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(900)
    await ouvre_demo(pg)
    await pg.evaluate(AJOUT)
    await pg.evaluate("go('analyse')")
    await pg.wait_for_function(PRET, timeout=60000)
    await pg.wait_for_timeout(600)

    # ce que le moteur a réellement trouvé (rien d'autre ne doit apparaître)
    m = await pg.evaluate("""()=>{const c=anCompte();return{fautes:c.fautes.length,doutes:c.doutes.length,variantes:c.variantes.length,typo:c.typo.length,rep:c.rep.length,style:c.style.length,voc:c.voc.length,phr:c.phr.length,mots:AN.R.words,
      moteur:{fautes:AN.R.issues.filter(i=>['spell','gram','err'].includes(i.t)&&!i.minor&&catOf(i)!=='variante').length,doutes:AN.R.issues.filter(i=>i.t==='doute'&&!i.minor).length,graphies:AN.coh.graphies.length}}}""")
    verifie('les compteurs viennent du moteur', m['fautes'] == m['moteur']['fautes'] >= 1 and m['doutes'] == m['moteur']['doutes'] and m['variantes'] == m['moteur']['graphies'] == 1, m)

    # colonne des familles
    n = await pg.evaluate("""()=>({familles:$$('#anav .rnh').map(b=>b.innerText.replace(/\\n+/g,' ')),pages:$$('#anav .rns').map(b=>b.textContent.trim()),haut:$('#anav .rn0').textContent,bas:$('#anav .rn0.bas').textContent,
      actif:$$('#anav [aria-current=page]').map(b=>b.textContent),plus6:!document.querySelector('#view .anav')})""")
    sugg = m['rep'] + m['style'] + m['voc'] + m['phr']
    verifie('colonne : A Corriger, B Alléger, C Rythmer, D Harmoniser, avec leurs compteurs', n['familles'] == [f"A Corriger {m['fautes']}", f"B Alléger {m['rep'] + m['style'] + m['voc']}", 'C Rythmer ' + (str(m['phr']) if m['phr'] else '✓'), 'D Harmoniser ✓'] and n['haut'] == 'Vue d’ensemble' and n['bas'] == 'Chapitre par chapitre' and n['actif'] == ['Vue d’ensemble'] and n['plus6'], n)
    verifie('pages de chaque famille, avec leur nombre', n['pages'] == [f"Fautes certaines · {m['fautes']}", f"À vérifier · {m['doutes']}", 'Variantes d’orthographe · 1', f"Typographie · {m['typo']}", f"Répétitions · {m['rep']}", f"Style · {m['style']}", f"Vocabulaire · {m['voc']}",
                                                                 f"Phrases et rythme · {m['phr']}", 'Dialogues', 'Cohérence · 0', 'Voix des personnages', 'Personnages et sens'], n['pages'])

    # vue d'ensemble
    v = await pg.evaluate("""()=>({titre:$('.relh h2').textContent,resume:$('.relh p').textContent,tuiles:$$('.relt>div').map(d=>d.innerText.replace(/\\n+/g,' ')),cartes:$$('#abody .relch h3').map(h=>h.textContent),
      debut:$$('#debut .rli').map(r=>[r.querySelector('.bdg').innerText.replace(/\\n/g,''),r.querySelector('mark').textContent,[...r.querySelectorAll('.rla button')].map(b=>b.textContent).join('/')]),
      colonnes:$$('.rel2>div').map(d=>d.querySelector('.bdg .l').textContent),vert:$('.relok')?$('.relok').innerText.replace(/\\n+/g,' '):'',mesures:$('.relm').innerText.replace(/\\n+/g,' '),kpis:$$('#abody>.kpis .kpi>span').map(s=>s.textContent),
      pri:$$('#view .btn.pri').map(b=>b.textContent),entete:$('#anQ').textContent,indice:!!$('#anDet')&&!$('#anDet').open})""")
    verifie('résumé : points à regarder, fautes certaines, à vérifier, suggestions', v['titre'] == '3 points à regarder en priorité' and v['tuiles'] == [f"{m['fautes']} faute certaine" + ('s' if m['fautes'] > 1 else ''), f"{m['doutes']} à vérifier", f'{sugg} suggestions'] and v['resume'].startswith(f"{m['fautes']} faute") and 'Ton texte gagnerait surtout à' in v['resume'], v)
    verifie('« Par où commencer » : la faute sûre d’abord, puis les familles les plus chargées ; Voir / Ignorer', len(v['debut']) == 3 and v['debut'][0][1] == 'enfant' and v['debut'][0][0].startswith('✕') and all(x[2] == 'Voir/Ignorer' for x in v['debut']), v['debut'])
    verifie('section Corriger : fautes certaines d’un côté, « À vérifier » de l’autre', v['cartes'] == ['Par où commencer', 'Corriger'] and v['colonnes'] == [f"Fautes certaines · {m['fautes']}", f"À vérifier · {m['doutes']}"], v['colonnes'])
    verifie('une seule ligne verte pour ce qui va bien', v['vert'].startswith('Rien à signaler ici : ') and 'noms qui varient' in v['vert'] and v['vert'].endswith('Détail') and await pg.evaluate("$$('.relok').length") == 1, v['vert'])
    verifie('mesures « calculées par l’app, sans norme de comparaison », sans jugement', v['mesures'] == 'Mesures du texte · calculées par l’app, sans norme de comparaison' and v['kpis'] == ['mots par phrase en moyenne', 'de dialogue', 'richesse lexicale', 'lisibilité'] and v['indice'], v['kpis'])
    verifie('une seule action principale : « Relancer la relecture » ; la relecture phrase par phrase reste là', v['pri'] == ['Relancer la relecture'] and await pg.is_visible('#rlGo') and v['entete'].startswith('Tout est calculé sur ton ordinateur. Dernière relecture : ') and f"{m['mots']} mots".replace(' ', ' ') in v['entete'].replace('\u202f', ' '), v['entete'])
    await pg.screenshot(path=sortie('v2-e4-relecture.png'))
    h = await pg.evaluate("$('#view .view').scrollHeight")
    await pg.set_viewport_size({'width': 1440, 'height': min(2400, h + 70)})
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=sortie('v2-e4-relecture-entiere.png'))
    await pg.set_viewport_size({'width': 1440, 'height': 900})

    # un doute : pointillé, jamais rouge, jamais compté comme faute
    avant = await pg.evaluate("allScenes().map(x=>x.s.html).join('|')")
    await pg.evaluate("""(()=>{const i=AN.R.issues.find(x=>['gram','err'].includes(x.t)&&!x.minor);const d=Object.assign({},i,{t:'doute',msg:'Accord possible des deux façons : vérifie.',doute:true});AN.R.issues.push(d);anBody()})()""")
    await pg.wait_for_timeout(300)
    d = await pg.evaluate("""()=>{const r=$('#corriger .rli.doute'),k=getComputedStyle(r.querySelector('mark')),b=r.querySelector('.bdg'),s=getComputedStyle(b),nav=$('#anav .rns:nth-of-type(3)');
      return{badge:b.innerText.replace(/\\n/g,''),bordure:s.borderTopStyle,trait:k.borderBottomStyle,couleur:k.borderBottomColor,rouge:getComputedStyle(document.documentElement).getPropertyValue('--b-ortho-t').trim(),boutons:[...r.querySelectorAll('.rla button')].map(x=>x.textContent),
        tuiles:$$('.relt>div b').map(x=>x.textContent),fautes:anCompte().fautes.length}}""")
    verifie('« À vérifier » : badge « ? » en pointillé, souligné en pointillé, jamais rouge', d['badge'] == '?À vérifier' and d['bordure'] == 'dashed' and d['trait'] == 'dotted' and d['couleur'] != 'rgb(138, 31, 31)' and d['boutons'] == ['Voir', 'C’est voulu'], d)
    verifie('… et jamais compté comme une faute', d['fautes'] == m['fautes'] and d['tuiles'][:2] == [str(m['fautes']), '1'], d['tuiles'])
    await pg.click('#corriger .rli.doute [data-ln]')
    await pg.wait_for_timeout(300)
    verifie('« C’est voulu » : le doute disparaît, le texte ne change pas', not await pg.query_selector('#corriger .rli.doute') and await pg.evaluate("allScenes().map(x=>x.s.html).join('|')") == avant)

    # variante : Garder les deux, puis Harmoniser
    r = await pg.evaluate("""()=>{const l=$$('#corriger .rli').find(x=>x.querySelector('mark').textContent==='clef');return{badge:l.querySelector('.bdg').innerText.replace(/\\n/g,''),boutons:[...l.querySelectorAll('.rla button')].map(b=>b.textContent),texte:l.querySelector('.rlx').textContent}}""")
    verifie('variante d’orthographe : badge Æ, « Harmoniser / Garder les deux »', r['badge'] == 'ÆOrthographe ancienne ou variante' and r['boutons'] == ['Harmoniser', 'Garder les deux'] and '« clef » (1 fois) ou « clé » (2 fois)' in r['texte'], r)
    await pg.click('#anav [data-ta="coh#graphies"]')
    await pg.wait_for_selector('#graphies .rli')
    verifie('la page des variantes a son adresse et son entrée active', await pg.evaluate("location.hash") == '#/analyse/coh' and await pg.evaluate("$('#anav [aria-current=page]').textContent.startsWith('Variantes')"))
    await pg.click('#graphies .rli [data-lv]')
    await pg.wait_for_function(PRET + "&&AN.tab==='coh'" if False else "AN.R&&AN.coh&&AN.coh.key===AN.key&&!document.querySelector('#graphies .rli')", timeout=60000)
    h2 = await pg.evaluate("({t:allScenes().map(x=>sceneText(x.s)).join(' '),versions:allScenes()[0].s.snapshots.length,mots:totalWords()})")
    verifie('« Harmoniser » : « clef » devient « clé » partout, une version d’avant est gardée', 'clef' not in h2['t'] and h2['t'].count('clé') == 3 and 'avec la clé du gymnase' in h2['t'] and h2['versions'] >= 1, h2)
    verifie('aucun mot perdu', h2['mots'] == m['mots'], h2['mots'])

    # « Voir » mène au passage ; « Ignorer » retire la remarque sans toucher au texte
    await pg.click('#anav [data-t=apercu]')
    await pg.wait_for_selector('#debut .rli')
    mot = await pg.evaluate("$('#debut .rli mark').textContent")
    await pg.click('#debut .rli [data-lv]')
    await pg.wait_for_selector('#ed')
    await pg.wait_for_timeout(700)
    verifie('« Voir » : le passage est sélectionné dans le manuscrit', await pg.evaluate("getSelection().toString()") == mot, mot)
    await pg.evaluate("go('analyse')")
    await pg.wait_for_selector('#debut .rli')
    await pg.wait_for_timeout(500)
    t0 = await pg.evaluate("allScenes().map(x=>x.s.html).join('|')")
    nb = await pg.evaluate("anCompte().fautes.length")
    await pg.click('#debut .rli [data-ln]')
    await pg.wait_for_timeout(400)
    verifie('« Ignorer » : une faute de moins dans la colonne, le texte intact', await pg.evaluate("anCompte().fautes.length") == nb - 1 and await pg.evaluate("allScenes().map(x=>x.s.html).join('|')") == t0 and await pg.evaluate("$('#anav .rns').textContent") == f'Fautes certaines · {nb - 1}')

    # les pages détaillées existent toujours, une par entrée
    pages = {}
    for t in ('err', 'typo', 'rep', 'style', 'voc', 'phr', 'dlg', 'coh', 'voix', 'pers', 'evo'):
        await pg.click(f'#anav [data-t={t}]')
        await pg.wait_for_timeout(350)
        pages[t] = await pg.evaluate("AN.tab+':'+($('#abody .card,#abody .kpis')?1:0)+':'+$$('#anav [aria-current=page]').length")
    verifie('chaque page de la colonne s’ouvre, une seule entrée active', all(v == f'{k}:1:1' for k, v in pages.items()), pages)
    await pg.click('#anav [data-t=apercu]')
    await pg.click('#anDet summary')
    verifie('indice de style et mesures complètes : repliés, toujours là', 'Indice de style' in await pg.inner_text('#anDet') and 'Points relevés par catégorie' in await pg.inner_text('#anDet'))

    # livre sans rien à signaler dans « Corriger »
    await pg.evaluate("(async()=>{const p=newProject('Propre','');p.chapters=[{id:'c1',title:'Un',scenes:[Object.assign(newScene('Scène'),{html:'<p>Le vent tomba avant la nuit. Marie rangea les filets et ferma la porte du hangar.</p>'})]}];migrate(p);await projPut(p);await openProject(p.id);go('analyse')})()")
    await pg.wait_for_function(PRET, timeout=60000)
    z = await pg.evaluate("({titre:$('.relh h2').textContent,resume:$('.relh p').textContent,pastille:$('#anav .rnh .fc').textContent,debut:!!$('#debut'),faux:$$('#abody .rli').length})")
    verifie('texte propre : « Aucune faute certaine », aucune remarque inventée', z['titre'] == 'Rien à regarder en priorité' and z['resume'].startswith('Aucune faute certaine') and z['pastille'] == '✓' and not z['debut'] and z['faux'] == 0, z)
    await pg.screenshot(path=sortie('v2-e4-relecture-propre.png'))

    # fenêtre étroite et téléphone
    await pg.set_viewport_size({'width': 900, 'height': 800})
    await pg.wait_for_timeout(300)
    verifie('fenêtre étroite : la colonne passe au-dessus, rien ne déborde', await pg.evaluate("$('#view .view').scrollWidth<=$('#view .view').clientWidth+1&&$('#anav').getBoundingClientRect().bottom<=$('#abody').getBoundingClientRect().top+1"))
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:4] or '')


lance(principal)
