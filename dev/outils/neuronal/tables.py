"""Tables du modèle : morceaux de mots, traits grammaticaux, formes voisines (classe → forme) et fautes possibles."""
import re, sys, time, json, numpy as np; from collections import defaultdict, Counter; from commun import *
t0 = time.time(); voc = []; freq = []
for l in open(ICI + '/vocab.txt', encoding='utf8'):
    w, k = l.rstrip('\n').split('\t'); voc.append(w); freq.append(int(k))
MOR = {}
for l in open(ICI + '/morph.txt', encoding='utf8'):
    w, m = l.rstrip('\n').split('\t'); MOR[w] = [x for x in m.split(' ') if x]
ident = {w: i + 1 for i, w in enumerate(voc)}                       # 0 = bourrage / bord
NC = 19
HOMO = [l.split() for l in """a à as|ou où|et est es|ces ses|son sont|on ont|ce se|la là|leur leurs|peu peut peux|voir voire|c’ s’|sa ça|mes mais met mets|quand quant|près prêt prêts|notre nôtre|votre vôtre|du dû|des dès|sur sûr|tout tous toute toutes|été était étaient|fut fût|eut eût|même mêmes|quel quelle quels quelles|cet cette|foi fois foie|sans sent|fait fais faite faits|dit dis|vers vert|quelque quelques|aucun aucune|ma m’|ni nie|cour cours court|mur mûr|cru crû|tache tâche|plutôt|peur peurs|crois croit croît|mis mit|pris prit|vis vit|finis finit|dans""".split('|')]
HOMO = [f for f in HOMO if len(f) > 1]
T = re.compile(r':(Ip|Iq|Is|If|K|Sp|Sq)\b'); alt = defaultdict(dict)                          # alt[mot][classe] = forme
flex = defaultdict(lambda: defaultdict(set)); traits = np.zeros((len(voc) + 1, 32), np.uint8)
NT = ['N', 'A', 'Q', 'Y', 'P', 'W', 'G', 'M']; TP = ['Ip', 'Iq', 'Is', 'If', 'K', 'Sp', 'Sq']; PR = ['1s', '2s', '3s', '1p', '2p', '3p']
for w, M in MOR.items():
    i = ident[w]; x = traits[i]
    for m in M:
        lem, tg = m[1:].split('/', 1); gram = ':G' in tg
        for k, n in enumerate(NT):
            if re.search(':' + n + r'\b' if n != 'M' else ':M[P12]', tg): x[k] = 1
        g = re.search(r':([mfe])(?=:|/|$)', tg); n = re.search(r':([spi])(?=[:;/*#!]|$)', tg)
        if g: x[8 + 'mfe'.index(g[1])] = 1
        if n: x[11 + 'spi'.index(n[1])] = 1
        for t in T.findall(tg):
            x[14 + TP.index(t)] = 1
        fin = T.search(tg)
        if fin:
            for p in PR:
                if re.search(':' + p, tg): x[21 + PR.index(p)] = 1
        if ':V' in tg: x[27] = 1
        if ':V0e' in tg: x[28] = 1
        if ':V0a' in tg: x[29] = 1
        if gram: continue
        if fin:
            for t in T.findall(tg):
                for p in ('1s', '2s', '3s', '3p', '2p'):
                    if re.search(':' + p, tg): flex[('V', lem, t)][p].add(w)
        if ':V' in tg and ':Y' in tg: flex[('V', lem, 'x')]['Y'].add(w)
        if ':Q' in tg or ':A' in tg:
            o = 'Q' if ':Q' in tg else 'A'
            for gg in ('mf' if not g or g[1] == 'e' else g[1]):
                for nn in ('sp' if not n or n[1] == 'i' else n[1]): flex[(o, lem, '')][gg + nn].add(w)
    if not M: x[30] = 1
seul = lambda s, w: sorted(s, key=lambda v: (-freq[ident[v] - 1], v))[0] if s else None
GN = {'ms': 3, 'mp': 4, 'fs': 5, 'fp': 6}
for (o, lem, t), F in flex.items():
    if o in 'AQ':
        for gn, S in F.items():
            for w in S:
                for k, c in GN.items():
                    v = seul(F.get(k, ()), w)
                    if v and v != w and w not in F[k]: alt[w].setdefault(c, v)
    elif t != 'x':
        for p, S in F.items():
            for w in S:
                for q, c in (('3s', 1), ('3p', 2), ('1s', 17), ('2s', 18)):
                    if w not in F.get(q, ()):
                        v = seul(F.get(q, ()), w)
                        if v and v != w: alt[w].setdefault(c, v)
        u = {'K': 'If', 'If': 'K'}.get(t)
        if u:
            for p, S in F.items():
                for w in S:
                    v = seul(flex.get(('V', lem, u), {}).get(p, ()), w)
                    if v and v != w: alt[w].setdefault(15 if u == 'K' else 16, v)
# -er / -é / -ait / -ez (verbes du premier groupe)
for (o, lem, t), F in list(flex.items()):
    if t == 'x' and lem.endswith('er') and 'Y' in F:
        G = {7: lem, 8: seul(flex.get(('Q', lem, ''), {}).get('ms', ()), ''), 9: seul(flex.get(('V', lem, 'Iq'), {}).get('3s', ()), ''), 10: seul(flex.get(('V', lem, 'Ip'), {}).get('2p', ()), '')}
        if lem not in ident: continue
        Q = {w for S in flex.get(('Q', lem, ''), {}).values() for w in S}
        for w in set(v for v in G.values() if v) | Q:
            for c, v in G.items():
                if v and v != w and not (c == 8 and w in Q): alt[w].setdefault(c, v)
# verbes en -ir, -re, -oir : infinitif, participe et passé simple (« rougir / rougi / rougit / rougirent »)
for (o, lem, t), F in list(flex.items()):
    if t == 'x' and re.search('(?:ir|re)$', lem) and 'Y' in F and lem in ident and lem not in ('être', 'avoir'):
        I = flex.get(('V', lem, 'Is'), {}); pp_ = seul(flex.get(('Q', lem, ''), {}).get('ms', ()), ''); s3 = seul(I.get('3s', ()), ''); p3 = seul(I.get('3p', ()), '')
        for w, c, v in [(x, 7, lem) for x in (pp_, s3, p3)] + [(lem, 8, pp_), (lem, 1, s3), (lem, 2, p3), (s3, 8, pp_), (pp_, 1, s3)]:
            if w and v and w != v and w in ident and not (c == 8 and w in {x for S in flex.get(('Q', lem, ''), {}).values() for x in S}): alt[w].setdefault(c, v)
for f in HOMO:
    for w in f:
        if w in ident:
            for k, v in enumerate(f):
                if v != w and v in ident: alt[w][11 + k] = v
A = np.zeros((len(voc) + 1, NC), np.int32)
for w, D in alt.items():
    for c, v in D.items(): A[ident[w], c] = ident[v]
# fautes possibles : mot juste w → mot écrit v, étiquette = classe qui ramène v à w
K = 10; of = np.zeros((len(voc) + 1, K), np.int32); ol = np.zeros((len(voc) + 1, K), np.int8); op = np.zeros((len(voc) + 1, K), np.float32)
POIDS = {**{c: 1. for c in range(NC)}, 1: 1.3, 2: 1.3, 3: 1., 4: .8, 5: .5, 6: .5, 7: 1.5, 8: 1.5, 9: .7, 10: .7, 15: .3, 16: .5, 17: .35, 18: .25}
sans = 0
for w, D in alt.items():
    i = ident[w]; L = []
    for c, v in D.items():
        j = ident[v]; r = [k for k in range(NC) if A[j, k] == i]
        if not r: sans += 1; continue
        n = traits[i, 0] and c in (3, 4, 5, 6)                     # nom : « voisine » n'est pas fautif
        L.append((POIDS[c] * (.15 if n else 1) * (2. if traits[i, 2] and c in (3, 4, 5, 6, 8) else 1), j, r[-1] if c >= 11 else r[0]))
    L.sort(reverse=True)
    for k, (p, j, r) in enumerate(L[:K]): of[i, k] = j; ol[i, k] = r; op[i, k] = p
np.savez(ICI + '/tables.npz', A=A, of=of, ol=ol, op=op, traits=traits, freq=np.array([0] + freq, np.int64))
fr = np.array([0] + freq); tot = fr.sum(); c = (op > 0).any(1)
print(f'{len(alt)} mots à formes voisines, {sans} sans retour, {fr[c].sum()/tot*100:.0f} % des mots du texte peuvent porter une faute, {time.time()-t0:.0f} s')
for w in ('belles', 'mangé', 'allait', 'voisine', 'pris', 'est', 'vertes'): print(w, {k: voc[j - 1] for k, j in enumerate(A[ident[w]]) if j}, [(voc[j - 1], int(l)) for j, l in zip(of[ident[w]], ol[ident[w]]) if j])
