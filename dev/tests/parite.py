"""Le banc et l'app exécutent le même code : mêmes textes, mêmes remarques, de l'éditeur à la liste de Relecture.
Vérifie aussi que le cache hors ligne contient exactement les fichiers publiés."""
import json, subprocess
from commun import *

DUMP = SORTIE / 'parite.json'
CHARGE = """D=>{flushEd();P.characters=[];P.world=[];P.settings.ignore='';P.chapters.forEach(c=>c.scenes=[]);P.chapters=P.chapters.slice(0,1);
  for(let i=0;i<D.length;i+=100)P.chapters[0].scenes.push(Object.assign(newScene('S'+i),{html:D.slice(i,i+100).map(x=>'<p>'+esc(x.t)+'</p>').join('')}));
  CUR=P.chapters[0].scenes[0].id;AN.scope='book';AN.tab='err';AN.cat='';touch();go('analyse')}"""
LIT = """()=>{const S=P.chapters[0].scenes,o={};S.forEach((s,k)=>{const ps=sceneParas(s);ps.forEach((t,p)=>o[k*100+p]={t,r:[]});
  AN.R.issues.filter(i=>i.u===s.id&&(/^(gram|spell|err|typo|doute)$/.test(i.t)||(i.t==='cli'&&/tournure fautive/.test(i.msg)))).forEach(i=>o[k*100+i.p].r.push([i.t,i.s,i.e,(i.fix||[])[0]||''].join('|')))});return o}"""


async def principal(p, b):
    # dans l'app, les textes sont chargés dans un seul livre : le banc doit les juger de la même façon (un mot écrit 3 fois dans le livre va dans « À vérifier »)
    subprocess.run(['node', str(ICI / 'correction' / 'dump.js'), str(DUMP)], check=True, stdout=subprocess.DEVNULL, env=dict(os.environ, LIVRE='1'))
    D = json.loads(DUMP.read_text(encoding='utf8'))
    pg = await (await b.new_context()).new_page()
    await pg.goto(URL)
    await pg.wait_for_timeout(2500)
    cache = await pg.evaluate("""async()=>{const n=(await caches.keys()).find(k=>k.startsWith('atelier-shell-')),c=await caches.open(n),o={};
      for(const f of ['index.html','gl-worker.js','regles.js','contexte.js','analyse.js'])o[f]=await(await c.match(f)).text();return o}""")
    for f, t in cache.items():
        verifie(f'cache hors ligne à jour : {f}', t == (RACINE / f).read_bytes().decode('utf8'))
    await ouvre_demo(pg, 'manuscrit')
    await pg.evaluate(CHARGE, D)
    await pg.wait_for_function("AN.gl===true&&AN.R", timeout=120000)
    await pg.wait_for_timeout(300)
    A = await pg.evaluate(LIT)
    verifie('tous les textes sont arrivés', len(A) == len(D), f'{len(A)} / {len(D)}')
    ecarts = [(d['t'], d['r'], sorted(A[str(k)]['r'])) for k, d in enumerate(D) if str(k) in A and sorted(A[str(k)]['r']) != d['r']]
    verifie('mêmes remarques dans le banc et dans l’app', not ecarts, f'{len(ecarts)} écart(s) sur {len(D)} textes')
    for t, banc, app in ecarts[:12]:
        print('     ', t[:130], '\n         banc :', [x for x in banc if x not in app], '\n         app  :', [x for x in app if x not in banc])
    vus = [x for d in D[-2:] for x in d['r']]
    verifie('« la santé général » signalé', sum('générale' in x for x in vus) == 2, vus)

lance(principal)
