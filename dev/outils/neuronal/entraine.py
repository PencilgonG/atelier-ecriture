"""Entraînement avec pause et reprise.   entraine.py S [--mots 2750e6] [--minutes 8] [--dossier S]
Pause : créer le fichier PAUSE dans le dossier (ou Ctrl+C). Reprise : relancer la même commande."""
import sys, os, time, math, glob, random, json, signal, numpy as np, torch, torch.nn.functional as F
from modele import *; from commun import ICI
A = sys.argv; opt = lambda n, d: type(d)(float(A[A.index('--' + n) + 1]) if not isinstance(d, str) else A[A.index('--' + n) + 1]) if '--' + n in A else d
T = A[1]; DOS = f"{ICI}/{opt('dossier', T)}"; os.makedirs(DOS, exist_ok=True); CIBLE = opt('mots', 2750e6); MIN = opt('minutes', 1e9); LOT = opt('lot', 256); LONG = 128; LR = opt('lr', 6e-4)
D = 'cuda'; torch.backends.cuda.matmul.allow_tf32 = True; z = np.load(ICI + '/tables.npz'); nv = len(z['freq'])
plus = lambda a: np.concatenate([a, np.zeros((1,) + a.shape[1:], a.dtype)])              # dernier numéro : mot inconnu
MORC = np.load(ICI + '/pieces.npy'); MORC = plus(MORC); MORC[-1, 0] = 1; tr = plus(z['traits']).astype(np.float32); tr[-1, 30] = 1
MORC = torch.tensor(MORC.astype(np.int32), device=D); TR = torch.tensor(tr, device=D); OF = torch.tensor(plus(z['of']), device=D); OL = torch.tensor(plus(z['ol']).astype(np.int64), device=D)
p = plus(z['op']); tot = p.sum(1); OC = torch.tensor(np.cumsum(p, 1) / np.maximum(tot, 1e-9)[:, None], device=D)
fr = np.append(z['freq'], 1).astype(np.float64); r = np.minimum(1, (2e-4 / (fr / fr.sum())) ** .5) * np.minimum(tot, 2.)      # un mot très courant est abîmé moins souvent
RISQUE = torch.tensor(r.astype(np.float32), device=D); ALT = torch.tensor(plus(z['A'] > 0), device=D); ALT[:, 0] = True
g = torch.Generator(device=D)
def abime(w, taux):
    """glisse des fautes : taux par séquence ; renvoie les mots écrits et la classe qui les corrige"""
    q = RISQUE[w] * (torch.rand(w.shape, device=D, generator=g) < taux[:, None] * 6 * RISQUE[w]); u = torch.rand(w.shape, device=D, generator=g) * .99999
    k = (u[..., None] > OC[w]).sum(-1).clamp(max=OF.shape[1] - 1); f = OF[w, k]; y = (q > 0) & (f > 0); return torch.where(y, f, w), torch.where(y, OL[w, k], 0)
m = Modele(**TAILLES[T]).to(D); opti = torch.optim.AdamW([{'params': [p for p in m.parameters() if p.ndim > 1], 'weight_decay': .01}, {'params': [p for p in m.parameters() if p.ndim < 2], 'weight_decay': 0}], lr=LR, betas=(.9, .98), fused=True)
E = {'mots': 0, 'pas': 0, 'duree': 0., 'tour': 0, 'fichier': 0, 'place': 0}; CK = DOS + '/reprise.pt'
if os.path.exists(CK):
    c = torch.load(CK, map_location=D, weights_only=False); m.load_state_dict(c['m']); opti.load_state_dict(c['o']); E = c['e']; g.set_state(c['g'].cpu()); print(f"reprise à {E['mots']/1e6:.0f} M mots, {E['duree']/3600:.2f} h déjà faites", flush=True)
else: g.manual_seed(1)
def garde():
    torch.save({'m': m.state_dict(), 'o': opti.state_dict(), 'e': E, 'g': g.get_state()}, CK + '.tmp'); os.replace(CK + '.tmp', CK)
FIC = sorted(glob.glob(ICI + '/donnees/*.bin')); val = FIC[-1]; FIC = FIC[:-1] if len(FIC) > 1 else FIC
def lots():
    """blocs de 128 mots à la suite (paragraphes voisins compris), dans un ordre mélangé ; reprend où l'on s'était arrêté"""
    while True:
        O = FIC[:]; random.Random(E['tour']).shuffle(O)
        while E['fichier'] < len(O):
            x = np.fromfile(O[E['fichier']], np.uint32); d = (E['tour'] * 37) % LONG; n = (len(x) - d) // LONG; x = x[d:d + n * LONG].reshape(n, LONG); x = x[np.random.default_rng(E['tour'] * 10007 + E['fichier']).permutation(n)]
            while E['place'] + LOT <= n: b = x[E['place']:E['place'] + LOT]; E['place'] += LOT; yield torch.from_numpy(b.astype(np.int64)).pin_memory().to(D, non_blocking=True)
            E['fichier'] += 1; E['place'] = 0
        E['tour'] += 1; E['fichier'] = 0
POIDS = torch.ones(NC, device=D)
def perte(x, taux):
    w = x & 0xffffff; maj = x >> 24; v, y = abime(w, taux); s = m(MORC[v], TR[v], maj, v >= 0); s = s.masked_fill(~ALT[v], -1e4); ok = ALT[v].sum(-1) > 1
    return s, y, ok
fm = torch.compile(m) if False else m; stop = [False]; signal.signal(signal.SIGINT, lambda *a: stop.__setitem__(0, True)); PA = DOS + '/PAUSE'
if os.path.exists(PA): os.remove(PA)
t0 = tg = tj = time.time(); d0 = E['duree']; m0 = mj = E['mots']; som = torch.zeros(2, device=D); npj = 0; it = lots()
while E['mots'] < CIBLE:
    x = next(it); av = E['mots'] / CIBLE; lr = LR * min(1, E['pas'] / 1500) * (.02 + .98 * .5 * (1 + math.cos(math.pi * min(1, av))))
    for q in opti.param_groups: q['lr'] = lr
    # d'abord beaucoup de fautes, puis un dosage réaliste : la moitié des passages sans aucune faute
    fort = max(0, 1 - av / .7); tx = (torch.rand(len(x), device=D, generator=g) * .9 + .1) * (.12 * fort + .03); tx = tx * (torch.rand(len(x), device=D, generator=g) > .15 + .35 * (1 - fort))
    with torch.autocast('cuda', torch.bfloat16): s, y, ok = perte(x, tx)
    l = F.cross_entropy(s[ok].float(), y[ok]); opti.zero_grad(set_to_none=True); l.backward(); torch.nn.utils.clip_grad_norm_(m.parameters(), 1.); opti.step()
    E['mots'] += x.numel(); E['pas'] += 1; som += torch.stack([l.detach(), (y > 0).float().mean()]); npj += 1
    if E['pas'] % 100 == 0:
        t = time.time(); E['duree'] = d0 + t - t0
        if t - tj > 20:
            a = (som / npj).tolist(); v = (E['mots'] - mj) / (t - tj); print(f"{E['mots']/1e6:7.0f} M mots  perte {a[0]:.4f}  fautes {a[1]*100:.1f} %  {v/1e3:.0f} 000 mots/s  reste {(CIBLE-E['mots'])/v/3600:.1f} h  mémoire {torch.cuda.max_memory_allocated()/1e9:.1f} Go", flush=True); som.zero_(); npj = 0; tj = t; mj = E['mots']
        if t - tg > 600: garde(); tg = t
        if stop[0] or os.path.exists(PA) or (t - t0) / 60 > MIN: garde(); print('en pause, tout est enregistré', flush=True); break
else: garde(); print('terminé', flush=True)
