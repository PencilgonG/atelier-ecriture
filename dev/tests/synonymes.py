"""Synonymes : classement par nature de mot, par un vrai clic droit dans le manuscrit."""
from commun import *

# mot cliqué -> (nature attendue en tête, synonyme attendu dans ce groupe, mot qui n'a rien à y faire)
CAS = {
    'chaude':    ('adjectif', 'ardent', None),
    'grandes':   ('adjectif', 'vaste', 'seigneur'),
    'rouges':    ('adjectif', 'écarlate', None),
    'noire':     ('adjectif', 'sombre', 'gâteau'),
    'belle':     ('adjectif', 'charmante', None),
    'porte':     ('nom', 'barrière', 'native'),
    'portes':    ('nom', 'barrière', 'native'),
    'maisons':   ('nom', 'bâtiment', None),
    'sourires':  ('nom', 'rire', 'glousser'),
    'parlait':   ('verbe', 'bavarder', 'langue'),
    'rendues':   ('verbe', 'restituer', None),
    'doucement': ('adverbe', 'légèrement', None),
    'avant':     ('adverbe', 'auparavant', 'façade'),
}


async def clic_droit(pg, mot):
    """Place le mot dans l'éditeur, fait un clic droit dessus et renvoie les groupes du menu."""
    await pg.keyboard.press('Escape')
    await pg.mouse.click(5, 5)  # ferme le menu précédent
    pos = await pg.evaluate("""mot=>{const e=$('#ed');e.innerHTML='<p>Un '+mot+' ici.</p>';const t=e.firstChild.firstChild;
      const r=document.createRange();r.setStart(t,4);r.setEnd(t,5);const b=r.getBoundingClientRect();
      return[b.left+b.width/2,b.top+b.height/2]}""", mot)
    await pg.mouse.click(*pos, button='right')
    await pg.wait_for_selector('.menu', timeout=15000)
    # groupes séparés par un trait ; la première ligne de chaque groupe est son titre
    return await pg.evaluate("""()=>{const g=[[]];for(const n of $('.menu').children){
      if(n.tagName==='HR')g.push([]);else g[g.length-1].push(n.textContent)}return g}""")


async def principal(p, b):
    pg = await (await b.new_context(viewport={'width': 1440, 'height': 900})).new_page()
    erreurs = []
    ecoute(pg, erreurs)
    await pg.goto(URL)
    await pg.wait_for_timeout(800)
    await sans_sw(pg)
    await ouvre_demo(pg, 'manuscrit')
    await pg.evaluate("P.settings.hl='none';runHL()")  # un mot surligné ouvrirait le menu de correction

    for mot, (nature, present, absent) in CAS.items():
        g = (await clic_droit(pg, mot))[0]
        ok = g[0].split(' ·')[0] == nature and present in g[1:] and absent not in g
        verifie(f'{mot} → {nature}', ok, g[0] + ' | ' + ', '.join(g[1:5]))
    g = await clic_droit(pg, 'maisons')
    verifie('maisons garde ses deux sens', any('famille' in x for x in g[1:]))

    await clic_droit(pg, 'chaude')
    await pg.screenshot(path=sortie('synonymes.png'))
    await pg.click('.menu button:text-is("ardent")')
    await pg.wait_for_timeout(300)
    verifie('le synonyme choisi remplace le mot', 'Un ardent ici.' in await pg.inner_text('#ed'))

    n = await pg.evaluate("""async()=>{GL.morph=()=>Promise.resolve([]);$('#ed').innerHTML='<p>porte</p>';
      const r=document.createRange();r.selectNodeContents($('#ed').firstChild);
      await synonymsMenu(50,50,r);return $$('.menu button').length}""")
    verifie('menu disponible même sans réponse de Grammalecte', n > 3, n)
    verifie('aucune erreur JavaScript', not erreurs, erreurs[:5] or '')

lance(principal)
