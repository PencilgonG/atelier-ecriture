"""Système de design v2 (dev/design/v2) : jetons recopiés à l'identique, trois thèmes, polices locales, texte jamais sous 13 px,
contraste 4,5:1, l'accent de décor jamais employé pour du texte, boutons-icônes nommés, pas de coupure de mots dans l'éditeur."""
import re
from commun import *

THEMES = [('light', 'clair'), ('dark', 'sombre'), ('sepia', 'sepia')]
VUES = ['projet', 'manuscrit', 'plan', 'notes', 'personnages', 'relations', 'univers', 'chronologie', 'structure', 'analyse', 'stats', 'export', 'reglages']
SANS_NOM = """()=>[...document.querySelectorAll('button,a[href],[role=button],summary')].filter(e=>e.getClientRects().length&&!e.closest('.hidden,[hidden],#print-root')
   &&!(e.getAttribute('aria-label')||'').trim()&&!(e.getAttribute('title')||'').trim()&&!e.textContent.trim()).map(e=>(e.id?'#'+e.id:'.'+e.className)+' '+e.outerHTML.slice(0,70)).slice(0,6)"""


def jetons():
    css = (RACINE / 'dev' / 'design' / 'v2' / 'jetons-design-v2.css').read_text(encoding='utf8')
    return {n: dict(re.findall(r'--([a-z0-9-]+):(#[0-9a-f]{6})', re.search(r'\[data-theme="%s"\]\s*\{([^}]*)\}' % n, css).group(1))) for _, n in THEMES}


async def principal(p, b):
    J = jetons()
    verifie('fichier de jetons : 3 thèmes, 38 couleurs chacun', all(len(v) == 38 for v in J.values()), {k: len(v) for k, v in J.items()})
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
    pg = await ctx.new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg)
    await pg.evaluate("document.fonts.ready")

    pb = {'contraste': [], 'petit': [], 'accent': [], 'nom': [], 'choix': []}
    for cle, nom in THEMES:
        await pg.evaluate(f"P.settings.theme='{cle}';applyTheme()")
        lus = await pg.evaluate("(k)=>{const s=getComputedStyle(document.documentElement);return Object.fromEntries(k.map(x=>[x,s.getPropertyValue('--'+x).trim()]))}", list(J[nom]))
        diff = {k: (v, lus[k]) for k, v in J[nom].items() if lus[k].lower() != v}
        verifie(f'thème {nom} : jetons identiques au fichier de design', not diff, diff)
        decor = J[nom]['accent-decor']
        # surlignages du correcteur dans le texte : fond du badge, souligné de 2 px de la couleur du texte du badge ; pointillé pour « À vérifier »
        await pg.evaluate("go('manuscrit')")
        await pg.wait_for_selector('#ed')
        hl = await pg.evaluate("""()=>Object.fromEntries(Object.entries(TYPES).map(([k,t])=>{const s=getComputedStyle(document.querySelector('#ed'),'::highlight('+t.hl+')');return[k,[t.b,s.backgroundColor,s.textDecorationColor,s.textDecorationStyle,s.textDecorationLine]]}))""")
        rgb = lambda h: 'rgb(%d, %d, %d)' % tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
        faux = {k: v for k, v in hl.items() if v[1] != rgb(J[nom]['b-%s-f' % v[0]]) or v[2] != rgb(J[nom]['b-%s-t' % v[0]]) or v[3] != ('dotted' if k == 'doute' else 'solid') or 'underline' not in v[4]}
        verifie(f'thème {nom} : les {len(hl)} surlignages du correcteur ont la teinte de leur badge', len(hl) == 14 and not faux, faux)
        for v in VUES:
            await pg.evaluate(f"go('{v}')")
            await pg.wait_for_timeout(350 if v != 'analyse' else 2500)
            sous = ['']
            if v == 'analyse':
                sous = await pg.evaluate("$$('#anav [data-t]').map(b=>b.dataset.t)")
            if v == 'projet':
                sous = await pg.evaluate("$$('#pjnav [data-t]').map(b=>b.dataset.t)")
            for t in sous:
                if t:
                    await pg.evaluate("t=>{const b=document.querySelector('#anav [data-t=\"'+t+'\"],#pjnav [data-t=\"'+t+'\"]');b&&b.click()}", t)
                    await pg.wait_for_timeout(500 if v == 'analyse' else 200)
                r = await pg.evaluate(TEXTE, decor)
                for k in ('contraste', 'petit', 'accent'):
                    pb[k] += [f'{nom}/{v}{"/" + t if t else ""} {x}' for x in r[k]]
                pb['choix'] += [f'{v} {x}' for x in await pg.evaluate("[...$$('.seg').filter(e=>e.getClientRects().length&&(e.children.length<2||e.children.length>4)).map(e=>'segmenté à '+e.children.length+' choix #'+e.id),...$$('.anav,.tabs').filter(e=>e.getClientRects().length&&e.children.length>6).map(e=>'onglets soulignés : '+e.children.length+' #'+e.id)]")] if cle == 'light' else []
                pb['nom'] += [f'{nom}/{v} {x}' for x in await pg.evaluate(SANS_NOM)] if cle == 'light' else []
            if cle == 'light' and v in ('projet', 'manuscrit', 'personnages', 'analyse', 'reglages', 'export'):
                await pg.evaluate("PJ='apercu';AN.tab='apercu';go('%s')" % v)
                await pg.wait_for_timeout(600)
                await pg.screenshot(path=sortie(f'v2-e1-{v}.png'))
            if v == 'manuscrit':
                await pg.screenshot(path=sortie(f'v2-e1-manuscrit-{nom}.png'))
                await pg.evaluate("msMode('reviser')")          # mode Réviser : classeur, fiche, remarques numérotées
                await pg.wait_for_function("RQL.length>0&&document.querySelectorAll('.rqm').length===RQL.length", timeout=20000)
                await pg.evaluate("rqVa(1)")
                await pg.wait_for_timeout(400)
                r = await pg.evaluate(TEXTE, decor)
                for k in ('contraste', 'petit', 'accent'):
                    pb[k] += [f'{nom}/manuscrit-réviser {x}' for x in r[k]]
                pb['nom'] += [f'{nom}/manuscrit-réviser {x}' for x in await pg.evaluate(SANS_NOM)] if cle == 'light' else []
                await pg.screenshot(path=sortie(f'v2-e3-reviser-{nom}.png'))
                await pg.evaluate("msMode('ecrire')")
        # fenêtres : objectifs, palette, pages légales, Studio
        await pg.evaluate("go('projet');objectifs()")
        await pg.wait_for_selector('.modal')
        r = await pg.evaluate(TEXTE, decor)
        await pg.keyboard.press('Escape')
        await pg.evaluate("LEGAL.ouvre('mentions')")
        await pg.wait_for_selector('.legal h1')
        r2 = await pg.evaluate(TEXTE, decor)
        await pg.evaluate("LEGAL.ferme()")
        await pg.evaluate("accueil()")
        await pg.wait_for_selector('.welcome .mgrid')
        r3 = await pg.evaluate(TEXTE, decor)
        if cle == 'dark':
            await pg.screenshot(path=sortie('v2-e2-mes-livres-sombre.png'))
        await pg.evaluate("$('.welcome').remove();go('projet')")
        for k in ('contraste', 'petit', 'accent'):
            pb[k] += [f'{nom}/fenêtres {x}' for x in r[k] + r2[k] + r3[k]]
    for k, titre in (('petit', 'aucun texte sous 13 px'), ('accent', 'l’accent de décor ne sert jamais pour du texte'), ('contraste', 'contraste du texte au moins 4,5:1'), ('nom', 'chaque bouton-icône a un nom (aria-label ou titre)'), ('choix', 'onglets soulignés : 6 au plus ; choix segmentés : 2 à 4')):
        verifie(f'{titre} (3 thèmes, {len(VUES)} vues, tous les onglets)', not pb[k], pb[k][:10])

    await pg.evaluate("P.settings.theme='light';applyTheme();go('manuscrit')")
    await pg.wait_for_selector('#ed')
    f = await pg.evaluate("""()=>{const c=(s,p)=>getComputedStyle(document.querySelector(s))[p];return{corps:c('body','fontFamily'),ed:c('#ed','fontFamily'),titre:c('.page .stitle','fontFamily'),cesure:c('#ed','hyphens'),
      taille:c('#ed','fontSize'),inter:parseFloat(c('#ed','lineHeight'))/parseFloat(c('#ed','fontSize')),dm:document.fonts.check('15px "DM Sans"'),lit:document.fonts.check('20px Literata'),
      locales:[...document.styleSheets].flatMap(s=>[...s.cssRules]).filter(r=>r.type===5).every(r=>/url\\("?fonts\\//.test(r.cssText))}}""")
    verifie('DM Sans pour l’outil, Literata pour le livre et les titres, polices locales', f['corps'].startswith('"DM Sans"') and f['ed'].startswith('Literata') and f['titre'].startswith('Literata') and f['dm'] and f['lit'] and f['locales'], f)
    verifie('manuscrit : 20 px, interligne 1,75, aucune coupure de mots', f['taille'] == '20px' and abs(f['inter'] - 1.75) < .01 and f['cesure'] in ('none', 'manual'), f)

    # composants : bouton principal, champ actif, choix segmenté, badge avec symbole
    await pg.evaluate("go('reglages')")
    await pg.wait_for_selector('#th')
    c = await pg.evaluate("""()=>{const cs=(e,p)=>getComputedStyle(e)[p],th=document.querySelector('#th'),on=th.querySelector('.on'),card=[...document.querySelectorAll('.card h3')].find(h=>h.textContent==='Apparence'),r=card.parentNode.querySelector('[data-s=fontSize]');
      return{apparence:!!card,themes:[...th.children].map(b=>b.textContent),segFond:cs(on,'backgroundColor'),segTexte:cs(on,'color'),min:r.min,max:r.max,carteOmbre:cs(card.parentNode,'boxShadow'),carteRayon:cs(card.parentNode,'borderRadius'),h3:cs(card,'fontFamily')}}""")
    verifie('Réglages › Apparence : choix du thème (clair, sépia, sombre), taille de 16 à 24 px', c['apparence'] and c['themes'][:3] == ['Clair', 'Sépia', 'Sombre'] and (c['min'], c['max']) == ('16', '24'), c)
    verifie('choix segmenté clair (plus d’interrupteur sombre), carte sans ombre, arrondi 14, titre en Literata', c['segFond'] == 'rgb(255, 255, 255)' and c['carteOmbre'] == 'none' and c['carteRayon'] == '14px' and c['h3'].startswith('Literata'), c)
    for cle, nom in THEMES:
        await pg.click(f'#th [data-t={cle}]')
        await pg.wait_for_timeout(150)
        fond = await pg.evaluate("getComputedStyle(document.body).backgroundColor")
        attendu = 'rgb(%d, %d, %d)' % tuple(int(J[nom]['fond'][i:i + 2], 16) for i in (1, 3, 5))
        verifie(f'le bouton de thème « {nom} » change bien le fond', fond == attendu, (fond, attendu))
    await pg.click('#th [data-t=light]')
    await pg.focus('#gen')
    await pg.wait_for_timeout(400)
    b2 = await pg.evaluate("""()=>{const cs=(e,p)=>getComputedStyle(e)[p],pri=document.createElement('button');pri.className='btn pri';pri.textContent='Principal';document.body.appendChild(pri);
      const o={pri:cs(pri,'backgroundColor'),priTexte:cs(pri,'color'),haut:cs(pri,'height'),champ:cs(document.querySelector('#gen'),'borderTopColor')};pri.remove();return o}""")
    verifie('bouton principal en « rose encre » #b8325a sur 40 px, champ actif bordé de prune', b2 == {'pri': 'rgb(184, 50, 90)', 'priTexte': 'rgb(255, 255, 255)', 'haut': '40px', 'champ': 'rgb(46, 26, 54)'}, b2)
    bd = await pg.evaluate("""()=>Object.keys(BADGES).map(k=>{const d=document.createElement('div');d.innerHTML=badge(k);document.body.appendChild(d);const e=d.firstChild,s=getComputedStyle(e),
      o=[k,e.querySelector('i').textContent.trim().length>0,s.color,s.backgroundColor,s.borderTopStyle];d.remove();return o})""")
    hexa = lambda h: 'rgb(%d, %d, %d)' % tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
    faux = [x for x in bd if not x[1] or x[2] != hexa(J['clair'][f'b-{x[0]}-t']) or x[3] != hexa(J['clair'][f'b-{x[0]}-f'])]
    verifie('11 badges de relecture : symbole + teinte du fichier de design ; « À vérifier » en pointillé', len(bd) == 11 and not faux and dict((x[0], x[4]) for x in bd)['verif'] == 'dashed', faux)
    t = await pg.evaluate("Object.values(TYPES).every(t=>BADGES[t.b]&&t.c==='var(--b-'+t.b+'-t)')")
    verifie('chaque type de remarque du correcteur est rangé dans une famille de badge', t)

    # téléphone
    tel = await (await b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2)).new_page()
    ecoute(tel, erreurs)
    await tel.goto(URL)
    await tel.wait_for_timeout(800)
    await ouvre_demo(tel)
    pt = {'contraste': [], 'petit': [], 'accent': []}
    for v in VUES:
        await tel.evaluate(f"PJ='apercu';go('{v}')")
        await tel.wait_for_timeout(350 if v != 'analyse' else 2500)
        r = await tel.evaluate(TEXTE, J['clair']['accent-decor'])
        for k in pt:
            pt[k] += [f'{v} {x}' for x in r[k]]
        if v in ('projet', 'manuscrit', 'reglages'):
            await tel.screenshot(path=sortie(f'v2-e1-tel-{v}.png'))
    verifie('téléphone : mêmes règles (13 px, contraste, accent)', not any(pt.values()), {k: v[:6] for k, v in pt.items() if v})
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:4] or '')


lance(principal)
