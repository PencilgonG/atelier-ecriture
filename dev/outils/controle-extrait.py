"""Nouveau lot de contrôle : passages suivis de romans relus de Wikisource (espace « Page »), choisis par tirage au sort.
usage : archive.xml.bz2 sortie.json etiquettes.txt travail.json nombre      N'AFFICHE QUE DES NOMBRES : ni texte, ni titre.
Les livres choisis sont listés dans sortie-livres.json : à retirer en entier de l'apprentissage du modèle neuronal."""
import bz2, re, sys, html, time, json, hashlib
src, out, etiq, trav, NB = sys.argv[1:6]; NB = int(NB)
INTERDIT = re.compile(r"Meaulnes|gentleman|Lupin|Germinal|Aiguille creuse|Raquin|Bovary|Bel[- ]Ami|Chambre jaune|Ch[ée]ri\b|Claudine|Colette|Bl[ée] en herbe|Dictionnaire|Revue|Journal|Encyclop|Histoire d|Correspondance|Lettre|Discours|Essai|Trait[ée]|M[ée]moires|Th[ée][âa]tre|Po[ée]sies?|Po[èe]mes|Annales|Bulletin|Cours|Manuel|Biblioth|Voyage|[OŒ]uvres", re.I)
VIEUX = re.compile(r"&|\b(?:très-|long-tems|tems|enfans|sentimens|momens|parens|foible|connoi|poëte|siége|collége|(?:av|ét|fais|pouv|dev|voul|ser|aur|all|sav|ven|ten|dis|sembl|parl)oi(?:t|ent|s)\b)")
RECIT = re.compile(r"\b(?:il|elle|ils|elles|je)\s+(?:se |s[’']|lui |le |la |les |l[’']|y |en |ne |n[’'])*\w+(?:a|it|ut|èrent|irent|urent|ait|aient|ais)\b", re.I)
MOT = re.compile(r"\d+|[^\W\d_]+[’']?|[^\w\s]|_"); cle = lambda s: hashlib.md5(('controle-2' + s).encode()).hexdigest()
CONNUS = {l.split('\t')[0] for l in open(etiq, encoding='utf8') if l.rstrip('\n').split('\t')[1]}
def empreintes(p): w = re.findall(r'[a-zà-ÿœ]+', p.lower()); return {' '.join(w[i:i+6]) for i in range(len(w) - 5)}
VU = {e for x in json.load(open(trav, encoding='utf8')) for p in x['paragraphes'] for e in empreintes(p)}
def net(t):
    t = html.unescape(t); t = re.sub(r'<noinclude>.*?</noinclude>', '', t, flags=re.S); t = re.sub(r'<ref[^>/]*/>', '', t); t = re.sub(r'<ref.*?</ref>', '', t, flags=re.S); t = re.sub(r'<!--.*?-->', '', t, flags=re.S)
    t = re.sub(r"\{\{tiret2\|[^{}|]*\|([^{}|]*)\}\}", r'', t); t = re.sub(r"\{\{tiret\|[^{}|]*\|([^{}|]*)\}\}", r'\1', t); t = re.sub(r"\{\{corr\|[^{}|]*\|([^{}|]*)\}\}", r'\1', t, flags=re.I)
    t = re.sub(r"\{\{(?:sc|petitcaps|lettrine|di|lang\|\w+)\|([^{}|]*)(?:\|[^{}]*)?\}\}", r'\1', t, flags=re.I); t = re.sub(r'\{\{(?:nbsp|—|tiret cadratin|nop|sép\w*|astérisme|---|\*\*\*)[^{}]*\}\}', ' ', t)
    for _ in range(4): t = re.sub(r'\{\{[^{}]*\}\}', ' ¤ ', t)          # ¤ : mot perdu, paragraphe écarté
    t = re.sub(r'\[\[(?:Fichier|File|Image):[^\]]*\]\]', ' ', t, flags=re.I); t = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]', r'\1', t)
    t = re.sub(r'<br ?/?>', '\n\n', t); t = re.sub(r'<[^>]+>', '', t); t = re.sub(r"'{2,}", '', t); t = re.sub(r'^[=*#:;|!].*$', '¤', t, flags=re.M)
    return t.replace("'", '’').replace('\u00a0', ' ').replace('\u202f', ' ').rstrip()
t0 = time.time(); B = {}; n = 0
with open(src, 'rb') as brut:
    buf = []; ok = dans = False; titre = ''
    for l in bz2.BZ2File(brut):
        if b'<title>' in l: titre = l.decode('utf8', 'ignore').split('>')[1].split('<')[0]
        if b'<page>' in l: buf = []; ok = dans = False
        elif b'<ns>104</ns>' in l:
            x = re.match(r'Page ?:(.*)/(\d+)$', titre); ok = bool(x) and 30 <= int(x[2]) <= 75 and int(cle(x[1])[:4], 16) % 4 == 0 and not INTERDIT.search(x[1])
        elif ok and (b'<text ' in l or dans):
            dans = True; buf.append(l)
            if b'</text>' in l:
                dans = ok = False; t = b''.join(buf).decode('utf8', 'ignore'); t = t[t.find('>') + 1:t.rfind('</text>')]; n += 1
                if re.search(r'pagequality level=(?:"|&quot;)[34]', t): B.setdefault(x[1], {})[int(x[2])] = net(t)
C = []
for b, P in B.items():
    k = sorted(P); S = []; run = []
    for i in k:                                                      # plus longue suite de pages sans trou
        run = run + [i] if run and i == run[-1] + 1 else [i]
        if len(run) > len(S): S = run[:]
    if len(S) < 18: continue
    t = ''
    for i in S: p = P[i]; t += ('' if not t else ' ' if p and not re.search(r'[.!?…»:]\s*$', t) and not re.match(r'\s*\n|\s*[—«]', p) else '\n\n') + p
    L = [re.sub(r'\s+', ' ', p).strip() for p in re.split(r'\n\s*\n', t)][1:-1]; L = [p for p in L if len(p) > 40 and not re.search(r'[{}\[\]|<>=¤]|https?:', p)]; s = ' '.join(L)
    if len(s) < 15000 or VIEUX.search(s) or len(RECIT.findall(s)) < len(s) / 300 or sum(p[0] in '—–-«' for p in L) < len(L) * .12: continue
    w = [x for x in MOT.findall(s) if x[0].islower() and len(x) > 1]
    if sum(x not in CONNUS for x in w) > .006 * len(w): continue
    C.append((cle('x' + b), b, [p for p in L if len(empreintes(p) & VU) < 3]))
C.sort(); R = []
for _, b, L in C[:NB]:
    k = 0; G = []
    for p in L:
        if k > 16000: break
        G.append(p); k += len(p)
    R.append({'source': b, 'paragraphes': G})
json.dump(R, open(out, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=0); json.dump([x['source'] for x in R], open(out.replace('.json', '-livres.json'), 'w', encoding='utf8'), ensure_ascii=False)
print(f"{n} pages relues, {len(B)} livres tirés, {len(C)} romans convenables, {len(R)} gardés, {sum(len(x['paragraphes']) for x in R)} paragraphes, {sum(len(MOT.findall(p)) for x in R for p in x['paragraphes'])} mots, {time.time()-t0:.0f} s")
