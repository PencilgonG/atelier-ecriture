"""Avis du modèle sur chaque mot à formes voisines. propose.py dossier S textes.json avis.json    (aucun texte affiché)"""
import sys, json, numpy as np, torch; from modele import *; from commun import *
d, T, fi, fo = sys.argv[1:5]; LONG = 160; dev = sys.argv[5] if len(sys.argv) > 5 else 'cuda'
z = np.load(ICI + '/tables.npz'); plus = lambda a: np.concatenate([a, np.zeros((1,) + a.shape[1:], a.dtype)]); MORC = plus(np.load(ICI + '/pieces.npy')); MORC[-1, 0] = 1; TR = plus(z['traits']).astype(np.float32); TR[-1, 30] = 1; A = plus(z['A'])
voc = [l.split('\t')[0] for l in open(ICI + '/vocab.txt', encoding='utf8')]; ID = {w: i + 1 for i, w in enumerate(voc)}; U = len(ID) + 1
c = torch.load(f'{ICI}/{d}/reprise.pt', map_location=dev, weights_only=False); m = Modele(**TAILLES[T]).to(dev); m.load_state_dict(c['m']); m.eval(); print(f"appris sur {c['e']['mots']/1e6:.0f} M mots")
S = json.load(open(fi, encoding='utf8')); M = [(i, a) for i, s in enumerate(S) for a in [None]]; J = [[(x.group(), x.start()) for x in MOT.finditer(s.replace("'", '’'))] for s in S]
# longs paragraphes : fenêtres de 160 mots qui se recouvrent, on garde le milieu
W = []
for i, j in enumerate(J):
    if len(j) <= LONG: W.append((i, 0, len(j), 0, len(j)))
    else:
        a = 0
        while True:
            b = min(len(j), a + LONG); W.append((i, a, b, a if a == 0 else a + 30, b if b == len(j) else b - 30))
            if b == len(j): break
            a += LONG - 60
W.sort(key=lambda w: w[2] - w[1]); R = [[] for _ in S]
for k in range(0, len(W), 64):
    B = W[k:k + 64]; L = max(1, max(w[2] - w[1] for w in B)); w = np.zeros((len(B), L), np.int64); mj = w.copy(); pl = np.zeros((len(B), L), bool); pl[:, 0] = True
    for r, (i, a, b, _, _) in enumerate(B):
        for q, (x, _) in enumerate(J[i][a:b]): w[r, q] = ID.get(x.lower(), U); mj[r, q] = (x[0] != x[0].lower()) + (len(x) > 2 and x.isupper()); pl[r, q] = True
    with torch.no_grad(), torch.autocast(dev, torch.bfloat16): s = m(torch.tensor(MORC[w].astype(np.int64)).to(dev), torch.tensor(TR[w]).to(dev), torch.tensor(mj).to(dev), torch.tensor(pl).to(dev))
    s = s.float().cpu().numpy(); ok = A[w] > 0
    for r, (i, a, b, g, h) in enumerate(B):
        for q in range(g - a, h - a):
            C = np.nonzero(ok[r, q])[0]
            if len(C):
                C = sorted(C, key=lambda c: -s[r, q, c]); x, p = J[i][a + q]; vu = {}; 
                for c in C: vu.setdefault(voc[A[w[r, q], c] - 1], round(float(s[r, q, c] - s[r, q, 0]), 2))
                R[i].append([p, p + len(x), list(vu.items())[:4]])
json.dump(dict(zip(S, [sorted(r) for r in R])), open(fo, 'w', encoding='utf8'), ensure_ascii=False); print(len(S), 'textes lus')
