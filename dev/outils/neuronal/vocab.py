import sys, time; from collections import Counter; from multiprocessing import Pool; from commun import *
def compte(m):
    c = Counter(); n = 0
    for l in lignes(m):
        n += 1
        for w in MOT.findall(l): c[w.lower().replace("'", '’')] += 1
    return c, n
if __name__ == '__main__':
    t = time.time(); M = morceaux(CORPUS + '/ws.txt') + morceaux(CORPUS + '/wp.txt'); C = Counter(); n = 0
    with Pool(9) as p:
        for c, k in p.imap_unordered(compte, M): C.update(c); n += k
    tot = sum(C.values()); L = [(w, k) for w, k in C.most_common() if k >= 5]
    with open(ICI + '/vocab.txt', 'w', encoding='utf8', newline='\n') as f: f.writelines(f'{w}\t{k}\n' for w, k in L)
    print(f'{n} paragraphes, {tot/1e6:.0f} M mots, {len(C)} formes, {len(L)} gardées ({sum(k for _, k in L)/tot*100:.2f} %), {time.time()-t:.0f} s')
