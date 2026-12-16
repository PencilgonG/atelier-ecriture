"""Outils partagés : découpage (identique à celui du navigateur), lecture du corpus, exclusions."""
import re, os, json
ICI = os.path.dirname(os.path.abspath(__file__)); CORPUS = os.path.dirname(ICI)
MOT = re.compile(r"\d+|[^\W\d_]+[’']?|[^\w\s]|_")
VIEUX = re.compile(r"&|\b(?:très-|long-tems|tems|enfans|sentimens|momens|parens|foible|connoi|(?:av|ét|fais|pouv|dev|voul|ser|aur|all|sav|ven|ten|dis|sembl|parl)oi(?:t|ent|s)\b)")
def temoin(l):
    """même tri que contexte-apprend.js (unités UTF-16) : ces lignes ne sont jamais apprises"""
    h = 7; b = l.encode('utf-16-le'); n = len(b) // 2
    for i in range(0, n, 3):
        c = b[2*i] | b[2*i+1] << 8; h = ((h ^ c) * 16777619) & 0xffffffff
    return (h >> 3) % 30 == 0
def morceaux(fichier, taille=1 << 24):
    n = os.path.getsize(fichier); return [(fichier, a, min(n, a + taille)) for a in range(0, n, taille)]
def lignes(m):
    f, a, b = m
    with open(f, 'rb') as d:
        if a: d.seek(a - 1); d.readline()
        while d.tell() < b:
            l = d.readline()
            if not l: break
            l = l.decode('utf8', 'ignore').rstrip('\n')
            if 30 < len(l) < 6000 and not VIEUX.search(l) and not temoin(l): yield l
def empreintes(p):
    w = re.findall(r'[a-zà-ÿœ]+', p.lower()); return [hash(' '.join(w[i:i+6])) for i in range(0, len(w) - 5, 1)]
