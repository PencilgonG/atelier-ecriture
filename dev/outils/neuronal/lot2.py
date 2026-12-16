"""Grand lot naturel : récit et dialogue, sans le contrôle, ni les romans des tests, ni le lot de travail."""
import json, re, random; from multiprocessing import Pool; import numpy as np; from commun import *
RECIT = re.compile(r"\b(?:il|elle|ils|elles|je)\s+(?:se |s[’']|lui |le |la |les |l[’']|y |en |ne |n[’'])*\w+(?:a|it|ut|èrent|irent|urent|ait|aient|ais)\b", re.I)
NOTE = re.compile(r"\[|\]|\||=|\d{3}|°|\b(?:p|t|éd|art|vol)\.\s|\w(?:mens|tens|fans|rens)\b|\bgrand’", re.I)
def prepare():
    global I; I = set(np.load(ICI + '/interdit.npy').tolist())
def lit(m):
    R = []
    for l in lignes(m):
        if not 120 < len(l) < 1300 or NOTE.search(l) or l[0].islower() or l[-1] not in '.!?…»': continue
        n = len(RECIT.findall(l)); dial = l[0] in '—–«' or '« ' in l
        if n < (1 if dial else 3): continue
        if hash(l) % 11 or any(h in I for h in empreintes(l)): continue
        R.append((dial, l))
    return R
if __name__ == '__main__':
    with Pool(9, prepare) as p: L = [x for r in p.imap_unordered(lit, morceaux(CORPUS + '/ws.txt')) for x in r]
    random.Random(5).shuffle(L); D = [l for d, l in L if d][:9000]; N = [l for d, l in L if not d][:7000]; print(len(L), len(D), len(N))
    json.dump([{'source': 'lot naturel', 'paragraphes': D + N}], open('../naturel.json', 'w', encoding='utf8'), ensure_ascii=False)
    json.dump(D + N, open('textes-naturel.json', 'w', encoding='utf8'), ensure_ascii=False)
