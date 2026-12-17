"""Relecture guidée, point par point : la remarque, la phrase surlignée et le défilement vont toujours ensemble ; aucune bulle écrasée ou décalée."""
from commun import *

BASE = ['Les enfants joue dans la cour depuis le matin, sans se soucier de la pluie qui tombe sur les pavés.',
        'Face face à la mer, il voulait réparer ton tord avant que la nuit ne tombe sur le vieux port endormi.',
        'Tu est venu hier soir, et le silence pesant retomba aussitôt sur la maison de la vieille dame au chapeau.',
        'Son coeur battait doucement ; elle resta prêt de la porte, très pâle, à regarder la lumière du jardin qui baissait.',
        'Il esquissa un sourire et pri sa main. Toute la ville entière dormait sous la neige épaisse de janvier.',
        'Les lettres qu’il avait écrit dormaient là, au fond d’un tiroir que personne n’avait ouvert depuis longtemps.']
TEXTE = [t.replace('depuis', 'depuis', 1) + f' Page {k}.' for k in range(9) for t in BASE]
REMPLIT = "t=>{const e=$('#ed');e.innerHTML=t.map(x=>'<p>'+x+'</p>').join('');e.dispatchEvent(new Event('input',{bubbles:true}));flushEd();P.settings.hl='all';}"
ETAT = """()=>{const it=REV.list[REV.i],bl=edBlocks($('#ed'))[it.i.p],voulu=bl?bl.textContent.slice(it.i.s,it.i.e):'',h=CSS.highlights.get('hl-focus'),r=h&&[...h][0],b=$('#revbar').getBoundingClientRect(),q=r&&r.getBoundingClientRect(),s=$('#edscroll').getBoundingClientRect(),c=$('#edcol').getBoundingClientRect();
  return{i:REV.i,n:REV.list.length,voulu,vu:r?r.toString():'',memeP:!!(r&&bl&&bl.contains(r.startContainer)),msg:$('#revbar .msg b').textContent===explique(it.i),
    visible:!!q&&q.top>=s.top-1&&q.top<s.bottom-10,cache:!!q&&q.top<b.bottom&&q.bottom>b.top&&q.left<b.right&&q.right>b.left,barre:[Math.round(b.width),Math.round(b.height)],dedans:b.left>=c.left-1&&b.right<=c.right+1&&b.top>=c.top&&b.bottom<=c.bottom}}"""
BON = lambda e: e['voulu'] == e['vu'] and e['voulu'] and e['memeP'] and e['msg'] and e['visible'] and not e['cache'] and e['dedans'] and e['barre'][1] <= 190 and e['barre'][0] >= 300


async def principal(p, b):
    pg = await (await b.new_context(viewport={'width': 1280, 'height': 800})).new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg, 'manuscrit')
    await pg.evaluate(REMPLIT, TEXTE)
    # départ immédiat : le correcteur et le modèle finissent leur travail pendant la relecture
    await pg.evaluate('startReview("all")')
    await pg.wait_for_selector('#revbar', timeout=60000)
    await pg.wait_for_function("ISS.filter(h=>h.i.t==='gram').length>15", timeout=60000)
    e = await pg.evaluate(ETAT)
    verifie('plus de 40 remarques', e['n'] > 40, e['n'])
    verifie('la relecture commence au début', e['i'] == 0, e)
    faux, vus = [], []
    for k in range(48):
        e = await pg.evaluate(ETAT)
        vus.append(e['i'])
        if not BON(e):
            faux.append(e)
        if k % 7 == 3:                     # la liste est recalculée en arrière-plan, comme quand le modèle finit
            await pg.evaluate('scheduleHL(0)')
            await pg.wait_for_timeout(700)
            e2 = await pg.evaluate(ETAT)
            if not BON(e2) or e2['voulu'] != e['voulu']:
                faux.append(('recalcul', e, e2))
        await pg.click('#rvN')
        await pg.wait_for_timeout(60)
    verifie('remarque, surlignage et défilement vont ensemble (48 points)', not faux, (len(faux), faux[:2]) if faux else '')
    await pg.screenshot(path=sortie('relecture-guidee.png'))

    # le surlignage ne s'éteint pas tant que la remarque est affichée
    await pg.wait_for_timeout(2900)
    verifie('surlignage toujours là après 3 secondes', BON(await pg.evaluate(ETAT)))
    # un paragraphe ajouté plus haut pendant la relecture : la remarque en cours reste la même
    av = await pg.evaluate(ETAT)
    await pg.evaluate("()=>{const q=document.createElement('p');q.textContent='Les chiens aboie très fort dehors.';$('#ed').prepend(q);onEdInput()}")
    await pg.wait_for_function("n=>REV.list.length>n", arg=av['n'], timeout=20000)
    ap = await pg.evaluate(ETAT)
    verifie('texte modifié plus haut : même remarque, bon surlignage', ap['voulu'] == av['voulu'] and ap['vu'] == av['vu'] and ap['i'] > av['i'], (av, ap))

    # corriger depuis la barre : la faute disparaît, on passe à la suivante
    await pg.evaluate("()=>{REV.i=REV.list.findIndex(h=>h.i.t==='gram'&&h.i.fix&&h.i.fix.length);reviewRefresh(true)}")
    await pg.wait_for_selector('#rvF [data-fx]')
    av = await pg.evaluate("()=>({n:REV.list.length,p:REV.list[REV.i].i.p,s:REV.list[REV.i].i.s})")
    await pg.click('#rvF [data-fx]')
    await pg.wait_for_function("n=>REV.list.length<n", arg=av['n'], timeout=20000)
    ap = await pg.evaluate(ETAT)
    pl = await pg.evaluate("()=>({p:REV.list[REV.i].i.p,s:REV.list[REV.i].i.s})")
    verifie('après une correction : remarque suivante, bien surlignée', BON(ap) and (pl['p'], pl['s']) > (av['p'], av['s']), (av, pl, ap))
    # ignorer
    n = ap['n']
    await pg.click('#rvI')
    await pg.wait_for_timeout(900)
    ap = await pg.evaluate(ETAT)
    verifie('après « Ignorer » : remarque suivante, bien surlignée', BON(ap) and ap['n'] < n, ap)
    # fenêtre étroite
    await pg.set_viewport_size({'width': 900, 'height': 700})
    etroit = []
    for _ in range(8):
        await pg.click('#rvN')
        await pg.wait_for_timeout(60)
        e = await pg.evaluate(ETAT)
        if not BON(e):
            etroit.append(e)
    verifie('fenêtre étroite : barre entière, rien de caché', not etroit, etroit[:2])
    await pg.evaluate('stopReview()')
    await pg.set_viewport_size({'width': 1280, 'height': 800})

    # infobulle : après un mot tout à droite, un mot en début de ligne à gauche
    r = await pg.evaluate("""()=>{const h='<b>'+'Une explication assez longue pour tenir sur plusieurs lignes. '.repeat(3)+'</b>',m=(x,y)=>{showTip(x,y,h);const r=$('#tip').getBoundingClientRect();return[r.left,r.top,r.width,r.height].map(Math.round)};
      hideTip();const a=m(300,200);m(innerWidth-20,200);const b=m(300,200);m(innerWidth-5,innerHeight-5);const c=m(20,200);hideTip();return{a,b,c}}""")
    verifie('infobulle : même taille et même place, quel que soit le mot survolé avant', r['a'] == r['b'] and r['c'][2:] == r['a'][2:] and r['c'][0] == 32, r)
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:3] or '')

lance(principal)
