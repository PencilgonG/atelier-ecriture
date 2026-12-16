"""Le modèle seul, sur le lot de travail (jamais le contrôle) : fautes vues selon le taux de fausses alertes."""
import sys, json, numpy as np, torch, re; from collections import defaultdict; from modele import *; from commun import *
d, T = sys.argv[1:3]; z = np.load(ICI + '/tables.npz'); plus = lambda a: np.concatenate([a, np.zeros((1,) + a.shape[1:], a.dtype)]); MORC = plus(np.load(ICI + '/pieces.npy')); MORC[-1, 0] = 1; TR = plus(z['traits']).astype(np.float32); TR[-1, 30] = 1; A = plus(z['A'])
voc = [l.split('\t')[0] for l in open(ICI + '/vocab.txt', encoding='utf8')]; ID = {w: i + 1 for i, w in enumerate(voc)}; U = len(ID) + 1
c = torch.load(f'{ICI}/{d}/reprise.pt', map_location='cuda', weights_only=False); m = Modele(**TAILLES[T]).cuda(); m.load_state_dict(c['m']); m.eval(); print(f"appris sur {c['e']['mots']/1e6:.0f} M mots")
def lit(S):
    R = []; J = [[(x.group(), x.start()) for x in MOT.finditer(s.replace("'", '’'))][:160] for s in S]; o = sorted(range(len(S)), key=lambda i: len(J[i])); R = [None] * len(S)
    for a in range(0, len(o), 128):
        b = o[a:a + 128]; L = max(1, max(len(J[i]) for i in b)); w = np.zeros((len(b), L), np.int64); mj = w.copy(); pl = np.zeros((len(b), L), bool)
        for r, i in enumerate(b):
            for k, (x, _) in enumerate(J[i]): w[r, k] = ID.get(x.lower(), U); mj[r, k] = (x[0] != x[0].lower()) + (len(x) > 2 and x.isupper()); pl[r, k] = True
            if not J[i]: pl[r, 0] = True
        with torch.no_grad(), torch.autocast('cuda', torch.bfloat16): s = m(torch.tensor(MORC[w].astype(np.int64)).cuda(), torch.tensor(TR[w]).cuda(), torch.tensor(mj).cuda(), torch.tensor(pl).cuda())
        ok = A[w] > 0; ok[..., 0] = True; s = s.float().masked_fill(~torch.tensor(ok).cuda(), -1e4).log_softmax(-1).cpu().numpy()
        for r, i in enumerate(b):
            R[i] = []
            for k, (x, p) in enumerate(J[i]):
                t = s[r, k]; q = int(t[1:].argmax()) + 1
                if ok[r, k, 1:].any(): R[i].append((float(t[q] - t[0]), p, p + len(x), voc[A[w[r, k], q] - 1]))
    return R
J = json.load(open(ICI + '/cas.json', encoding='utf8')); P = J['propres']; nph = sum(max(1, len(re.findall(r'[.!?…](?:\s|$)', p))) for p in P); F = sorted((x[0] for l in lit(P) for x in l), reverse=True)
C = J['cas']; R = lit([c['s'] for c in C]); cat = lambda n: 'sujet-verbe' if 'verbe' in n else 'avoir + que' if 'que »' in n else 'participe' if 'participe' in n else 'adjectif' if 'adjectif' in n else '-er / -é' if 'infinitif' in n else 'temps' if 'cond' in n else 'homophones'
G = defaultdict(list)
for c, l in zip(C, R):
    x = [y for y in l if y[1] < c['f'] and c['d'] < y[2]]; G[cat(c['n'])].append(max(x)[0::3] + (c['w'],) if x else (-99, '', ''))
print('fausses alertes pour 1000 phrases :'.ljust(38), '   '.join(f'{q:>5}' for q in (1, 2, 5, 10)))
for n, l in G.items():
    v = []
    for q in (1, 2, 5, 10): s = F[int(nph * q / 1000)]; b = [x for x in l if x[0] > s]; v.append(f"{len(b)/len(l)*100:4.0f} %")
    just = [x for x in l if x[0] > 0]; print(f'  {n:14}{len(l):6}'.ljust(38), '  '.join(v), f'   bonne correction {sum(x[1].replace(chr(8217), chr(39)) == x[2].lower().replace(chr(8217), chr(39)) for x in just)/max(1, len(just))*100:.0f} %')
if len(sys.argv) > 3:
    H = sorted(((x[0], i, x) for i, l in enumerate(lit(P)) for x in l), reverse=True)[:int(sys.argv[3])]
    for v, i, x in H[::max(1, len(H) // 28)]: print(f'{v:5.1f}', P[i][max(0, x[1] - 70):x[1]] + '[' + P[i][x[1]:x[2]] + '→' + x[3] + ']' + P[i][x[2]:x[2] + 30])
    for n, l in G.items(): print(n, 'marge médiane', round(float(np.median([x[0] for x in l])), 1), '; marge > 0 :', f'{sum(x[0]>0 for x in l)/len(l)*100:.0f} % ; > -2 : {sum(x[0]>-2 for x in l)/len(l)*100:.0f} %')
    print('textes propres, marge > 0 :', sum(x > 0 for x in F) / nph * 1000, '> -2 :', sum(x > -2 for x in F) / nph * 1000, 'pour 1000 phrases')
