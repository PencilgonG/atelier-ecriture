"""Fichiers du modèle pour l'app : data/neurone-2.onnx (modèle moyen, 8 bits) et data/neurone-mots-1.gz (mots, morceaux, traits, formes voisines)."""
import numpy as np, gzip, shutil, os, sys; from commun import ICI
A = 'C:/Dev/atelier-ecriture/'; z = np.load(ICI + '/tables.npz'); TT = z['traits']; AA = z['A']; P = np.load(ICI + '/pieces.npy'); voc = [l.split('\t')[0] for l in open(ICI + '/vocab.txt', encoding='utf8')]
o = sorted(range(len(voc)), key=lambda i: voc[i]); rang = {i: k for k, i in enumerate(o)}; b36 = lambda n: np.base_repr(int(n), 36).lower(); L = []
for i in o:
    t = TT[i + 1]; tr = sum(1 << k for k in range(32) if t[k]); p = P[i + 1]; a = AA[i + 1]
    L.append('\t'.join([voc[i], ' '.join(b36(x) for x in p if x), b36(tr), ' '.join(f'{b36(c)}:{b36(rang[j - 1])}' for c, j in enumerate(a) if j)]).rstrip('\t'))
g = gzip.compress('\n'.join(L).encode('utf8'), 9, mtime=0); open(A + 'data/neurone-mots-1.gz', 'wb').write(g); b = open(ICI + '/M/modele-8.onnx', 'rb').read(); t = -(-len(b) // 3)
for i in range(3): open(A + f'data/neurone-2.onnx.part{i + 1}', 'wb').write(b[i * t:(i + 1) * t])  # moins de 20 Mo par fichier (hébergeur : 25 Mo au plus) ; neurone.js les rassemble
os.makedirs(A + 'vendor/ort', exist_ok=True)
for f in ('ort.wasm.min.js', 'ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs'): shutil.copy(f'{ICI}/web/package/dist/{f}', A + 'vendor/ort/' + f)
print(len(L), 'mots,', round(len(g) / 1e6, 2), 'Mo')
