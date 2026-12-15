"""Mode hors ligne : l'app se recharge et garde dictionnaire et correcteur sans connexion."""
from commun import *


async def principal(p, b):
    ctx = await b.new_context()
    pg = await ctx.new_page()
    await pg.goto(URL)
    await pg.wait_for_timeout(3000)
    await pg.evaluate("fetch('data/synonymes.json').then(r=>r.ok)")
    await pg.evaluate("GL.morph(['chat'])")  # fait charger Grammalecte
    await pg.wait_for_timeout(1500)
    await ctx.set_offline(True)
    await pg.reload()
    await pg.wait_for_timeout(1500)
    verifie('l’app s’ouvre hors ligne', await pg.evaluate("!!document.querySelector('.welcome,#app .nav')"))
    caches = await pg.evaluate("caches.keys()")
    verifie('un seul cache de l’app', sum(c.startswith('atelier-shell-') for c in caches) == 1, caches)
    verifie('synonymes disponibles', await pg.evaluate("fetch('data/synonymes.json').then(r=>r.ok,()=>false)"))
    tags = await pg.evaluate("GL.morph(['chat'])")
    verifie('Grammalecte disponible', bool(tags and tags[0]), tags)
    r = await pg.evaluate("GL.check(['Il valait mieux reporter la sortie ou affronté la tempête.'])")
    verifie('modèle de contexte disponible', any(g['rule'].startswith('c_') and g['sug'] == ['affronter'] for g in r[0]['g']), r[0]['g'])

lance(principal)
