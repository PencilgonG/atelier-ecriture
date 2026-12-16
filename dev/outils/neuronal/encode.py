"""Corpus → suites de nombres (mot + majuscule). usage : encode.py [nombre de tranches, pour un essai]
Les textes des fichiers exclus.json (romans des tests, lot de travail, nouveau contrôle) sont retirés par empreintes."""
import sys, time, json, random, numpy as np; from multiprocessing import Pool; from commun import *
def prepare():
    global ID, INT; ID = {l.split('\t')[0]: i + 1 for i, l in enumerate(open(ICI + '/vocab.txt', encoding='utf8'))}; INT = set(np.load(ICI + '/interdit.npy').tolist())
def code(x):
    n, m = x; W = []; nb = ex = 0; U = len(ID) + 1
    for l in lignes(m):
        e = empreintes(l); nb += 1
        if sum(h in INT for h in e) >= 3: ex += 1; continue
        l = l.replace("'", '’')
        for w in MOT.findall(l):
            b = w.lower(); i = ID.get(b, U)
            W.append(i | ((1 if w[0] != b[0] else 0) + (1 if len(w) > 2 and w.isupper() else 0)) << 24)
        W.append(0)
    np.array(W, np.uint32).tofile(f'{ICI}/donnees/{n:04d}.bin'); return len(W), nb, ex
if __name__ == '__main__':
    os.makedirs(ICI + '/donnees', exist_ok=True); t = time.time(); S = set()
    for f in json.load(open(ICI + '/exclus.json')):
        for x in json.load(open(f, encoding='utf8')):
            for p in x['paragraphes']: S.update(empreintes(p))
    np.save(ICI + '/interdit.npy', np.array(sorted(S), np.int64))
    M = morceaux(CORPUS + '/ws.txt') + morceaux(CORPUS + '/wp.txt'); random.Random(1).shuffle(M); M = list(enumerate(M))[:int(sys.argv[1]) if len(sys.argv) > 1 else None]
    with Pool(9, prepare) as p: R = p.map(code, M, chunksize=1)
    print(f'{sum(r[0] for r in R)/1e6:.0f} M mots, {sum(r[1] for r in R)} paragraphes, {sum(r[2] for r in R)} retirés, {time.time()-t:.0f} s')
